-- Votely Phase 2 Database Schema, RLS, RPCs, Realtime, and Storage
-- Follows Postgres best practices & 2026 explicit GRANT requirements.

create schema if not exists private;

-- ============================================================================
-- 1. TABLES
-- ============================================================================

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  nama text not null,
  role text not null check (role in ('admin', 'panitia')),
  aktif boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.voters (
  uid text primary key,
  nim text not null unique,
  nama text not null,
  kelas text not null,
  sudah_vote boolean not null default false,
  voted_at timestamptz,
  aktif boolean not null default true,
  created_at timestamptz not null default now(),
  constraint voters_uid_uppercase_hex check (uid ~ '^[0-9A-F]{4,32}$'),
  constraint voters_nim_digits check (nim ~ '^[0-9]{6,16}$')
);

create table if not exists public.candidates (
  id uuid primary key default gen_random_uuid(),
  nama text not null,
  nomor_urut int not null unique check (nomor_urut >= 1),
  visi text not null,
  foto_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.elections (
  id uuid primary key default gen_random_uuid(),
  nama text not null,
  status text not null default 'open' check (status in ('draft', 'open', 'closed', 'certified')),
  dibuka_pada timestamptz,
  ditutup_pada timestamptz,
  disahkan_pada timestamptz,
  disahkan_oleh text,
  created_at timestamptz not null default now()
);

create table if not exists public.votes (
  id uuid primary key default gen_random_uuid(),
  election_id uuid not null references public.elections(id) on delete cascade,
  voter_uid text not null references public.voters(uid) on delete restrict,
  candidate_id uuid not null references public.candidates(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint votes_one_per_voter_per_election unique (election_id, voter_uid)
);

create table if not exists public.kiosk_devices (
  id text primary key,
  label text not null,
  secret_hash text not null,
  aktif boolean not null default true,
  last_seen_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.scan_events (
  id bigint generated always as identity primary key,
  uid text not null,
  device_id text not null references public.kiosk_devices(id) on delete cascade,
  nonce text not null,
  status text not null check (status in ('accepted', 'rejected')),
  reason text,
  received_at timestamptz not null default now(),
  constraint scan_events_unique_device_nonce unique (device_id, nonce)
);

create table if not exists public.vote_tokens (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  voter_uid text not null references public.voters(uid) on delete cascade,
  election_id uuid not null references public.elections(id) on delete cascade,
  device_id text not null references public.kiosk_devices(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz
);

create table if not exists public.invalid_votes (
  id uuid primary key default gen_random_uuid(),
  election_id uuid not null references public.elections(id) on delete cascade,
  voter_uid text not null references public.voters(uid) on delete restrict,
  token_id uuid references public.vote_tokens(id) on delete set null,
  issued_at timestamptz not null,
  expired_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint invalid_votes_one_per_voter_per_election unique (election_id, voter_uid)
);

create table if not exists public.admin_audit (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles(user_id) on delete set null,
  aksi text not null,
  target text,
  detail jsonb,
  created_at timestamptz not null default now()
);

-- Aggregate-only snapshot table safe for anon Realtime notifications (zero PII)
create table if not exists public.election_stats_snapshot (
  election_id uuid primary key references public.elections(id) on delete cascade,
  total_suara int not null default 0,
  suara_tidak_sah int not null default 0,
  total_ballot int not null default 0,
  total_pemilih int not null default 0,
  sudah_vote int not null default 0,
  belum_vote int not null default 0,
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- 2. INDEXES (FK & hot query paths)
-- ============================================================================

create index if not exists votes_election_id_idx on public.votes (election_id);
create index if not exists votes_candidate_id_idx on public.votes (candidate_id);
create index if not exists votes_voter_uid_idx on public.votes (voter_uid);
create index if not exists votes_created_at_idx on public.votes (created_at desc);

create index if not exists invalid_votes_election_id_idx on public.invalid_votes (election_id);
create index if not exists invalid_votes_voter_uid_idx on public.invalid_votes (voter_uid);
create index if not exists invalid_votes_token_id_idx on public.invalid_votes (token_id);

create index if not exists scan_events_device_received_idx on public.scan_events (device_id, received_at desc);

create index if not exists vote_tokens_device_expires_idx on public.vote_tokens (device_id, expires_at desc);
create index if not exists vote_tokens_voter_uid_idx on public.vote_tokens (voter_uid);
create index if not exists vote_tokens_election_id_idx on public.vote_tokens (election_id);

create index if not exists admin_audit_actor_created_idx on public.admin_audit (actor_id, created_at desc);

-- ============================================================================
-- 3. PRIVATE HELPER FUNCTIONS & TRIGGERS
-- ============================================================================

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where user_id = (select auth.uid())
      and role in ('admin', 'panitia')
      and aktif = true
  );
$$;

grant usage on schema private to authenticated, service_role;
revoke all on function private.is_admin() from public, anon;
grant execute on function private.is_admin() to authenticated, service_role;

create or replace function private.refresh_stats_snapshot()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_election_id uuid;
  v_total_suara int;
  v_suara_tidak_sah int;
  v_total_pemilih int;
  v_sudah_vote int;
begin
  select id into v_election_id
  from public.elections
  order by created_at asc
  limit 1;

  if v_election_id is null then
    return;
  end if;

  select count(*)::int into v_total_suara
  from public.votes
  where election_id = v_election_id;

  select count(*)::int into v_suara_tidak_sah
  from public.invalid_votes
  where election_id = v_election_id;

  select count(*)::int, count(*) filter (where sudah_vote)::int
  into v_total_pemilih, v_sudah_vote
  from public.voters
  where aktif = true;

  insert into public.election_stats_snapshot (
    election_id,
    total_suara,
    suara_tidak_sah,
    total_ballot,
    total_pemilih,
    sudah_vote,
    belum_vote,
    updated_at
  )
  values (
    v_election_id,
    v_total_suara,
    v_suara_tidak_sah,
    v_total_suara + v_suara_tidak_sah,
    v_total_pemilih,
    v_sudah_vote,
    greatest(v_total_pemilih - v_sudah_vote, 0),
    now()
  )
  on conflict (election_id) do update set
    total_suara = excluded.total_suara,
    suara_tidak_sah = excluded.suara_tidak_sah,
    total_ballot = excluded.total_ballot,
    total_pemilih = excluded.total_pemilih,
    sudah_vote = excluded.sudah_vote,
    belum_vote = excluded.belum_vote,
    updated_at = excluded.updated_at;
end;
$$;

revoke all on function private.refresh_stats_snapshot() from public, anon, authenticated;
grant execute on function private.refresh_stats_snapshot() to service_role;

create or replace function private.trg_refresh_stats_snapshot()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.refresh_stats_snapshot();
  return null;
end;
$$;

revoke all on function private.trg_refresh_stats_snapshot() from public, anon, authenticated;

drop trigger if exists votes_refresh_snapshot on public.votes;
create trigger votes_refresh_snapshot
  after insert or update or delete on public.votes
  for each statement execute function private.trg_refresh_stats_snapshot();

drop trigger if exists invalid_votes_refresh_snapshot on public.invalid_votes;
create trigger invalid_votes_refresh_snapshot
  after insert or update or delete on public.invalid_votes
  for each statement execute function private.trg_refresh_stats_snapshot();

drop trigger if exists voters_refresh_snapshot on public.voters;
create trigger voters_refresh_snapshot
  after insert or update or delete on public.voters
  for each statement execute function private.trg_refresh_stats_snapshot();

drop trigger if exists elections_refresh_snapshot on public.elections;
create trigger elections_refresh_snapshot
  after insert or update or delete on public.elections
  for each statement execute function private.trg_refresh_stats_snapshot();

-- Prevent mutating voters or candidates once election results are certified
create or replace function private.guard_certified_mutation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_certified boolean;
begin
  if current_setting('app.bypass_certified_lock', true) = 'on' then
    return coalesce(new, old);
  end if;

  select exists (
    select 1 from public.elections where status = 'certified'
  ) into v_certified;

  if v_certified then
    raise exception 'Hasil sudah disahkan. Data pemilih dan kandidat tidak bisa diubah.'
      using errcode = '42501';
  end if;

  if tg_table_name = 'voters' then
    if tg_op = 'DELETE' and old.sudah_vote then
      raise exception 'Pemilih sudah memilih. Data tidak bisa dihapus.';
    end if;
    if tg_op = 'UPDATE' and old.sudah_vote and new.uid <> old.uid then
      raise exception 'UID tidak bisa diubah karena pemilih sudah memilih.';
    end if;
  end if;

  if tg_table_name = 'candidates' and tg_op = 'DELETE' then
    if exists (select 1 from public.votes where candidate_id = old.id) then
      raise exception 'Kandidat sudah punya suara. Data tidak bisa dihapus.';
    end if;
  end if;

  return coalesce(new, old);
end;
$$;

revoke all on function private.guard_certified_mutation() from public, anon, authenticated;

drop trigger if exists voters_guard_mutation on public.voters;
create trigger voters_guard_mutation
  before insert or update or delete on public.voters
  for each row execute function private.guard_certified_mutation();

drop trigger if exists candidates_guard_mutation on public.candidates;
create trigger candidates_guard_mutation
  before insert or update or delete on public.candidates
  for each row execute function private.guard_certified_mutation();

-- ============================================================================
-- 4. EXPLICIT GRANTS & ROW LEVEL SECURITY
-- ============================================================================

revoke all on all tables in schema public from public, anon, authenticated;

-- Publicly readable tables (no PII)
grant select on public.candidates to anon, authenticated;
grant insert, update, delete on public.candidates to authenticated;

grant select on public.elections to anon, authenticated;
grant update on public.elections to authenticated;

grant select on public.election_stats_snapshot to anon, authenticated;

-- Admin-only tables (never exposed to anon)
grant select, insert, update, delete on public.voters to authenticated;
grant select on public.votes to authenticated;
grant select on public.invalid_votes to authenticated;
grant select on public.kiosk_devices to authenticated;
grant select on public.scan_events to authenticated;
grant select on public.vote_tokens to authenticated;
grant select on public.admin_audit to authenticated;
grant select on public.profiles to authenticated;

-- Full service_role access for Edge Functions
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

-- Enable RLS on every public table
alter table public.profiles enable row level security;
alter table public.voters enable row level security;
alter table public.candidates enable row level security;
alter table public.elections enable row level security;
alter table public.votes enable row level security;
alter table public.kiosk_devices enable row level security;
alter table public.scan_events enable row level security;
alter table public.vote_tokens enable row level security;
alter table public.invalid_votes enable row level security;
alter table public.admin_audit enable row level security;
alter table public.election_stats_snapshot enable row level security;

-- profiles: user can read only their own profile
drop policy if exists "profiles_select_self" on public.profiles;
create policy "profiles_select_self"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = user_id);

-- candidates: public read, admin write
drop policy if exists "candidates_select_public" on public.candidates;
create policy "candidates_select_public"
  on public.candidates for select to anon, authenticated
  using (true);

drop policy if exists "candidates_insert_admin" on public.candidates;
create policy "candidates_insert_admin"
  on public.candidates for insert to authenticated
  with check ((select private.is_admin()));

drop policy if exists "candidates_update_admin" on public.candidates;
create policy "candidates_update_admin"
  on public.candidates for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "candidates_delete_admin" on public.candidates;
create policy "candidates_delete_admin"
  on public.candidates for delete to authenticated
  using ((select private.is_admin()));

-- elections: public read, admin update
drop policy if exists "elections_select_public" on public.elections;
create policy "elections_select_public"
  on public.elections for select to anon, authenticated
  using (true);

drop policy if exists "elections_update_admin" on public.elections;
create policy "elections_update_admin"
  on public.elections for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- election_stats_snapshot: aggregate read only for public
drop policy if exists "stats_snapshot_select_public" on public.election_stats_snapshot;
create policy "stats_snapshot_select_public"
  on public.election_stats_snapshot for select to anon, authenticated
  using (true);

-- voters: admin only
drop policy if exists "voters_select_admin" on public.voters;
create policy "voters_select_admin"
  on public.voters for select to authenticated
  using ((select private.is_admin()));

drop policy if exists "voters_insert_admin" on public.voters;
create policy "voters_insert_admin"
  on public.voters for insert to authenticated
  with check ((select private.is_admin()));

drop policy if exists "voters_update_admin" on public.voters;
create policy "voters_update_admin"
  on public.voters for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "voters_delete_admin" on public.voters;
create policy "voters_delete_admin"
  on public.voters for delete to authenticated
  using ((select private.is_admin()));

-- votes, invalid_votes, kiosk_devices, scan_events, vote_tokens, admin_audit: admin select only
drop policy if exists "votes_select_admin" on public.votes;
create policy "votes_select_admin"
  on public.votes for select to authenticated
  using ((select private.is_admin()));

drop policy if exists "invalid_votes_select_admin" on public.invalid_votes;
create policy "invalid_votes_select_admin"
  on public.invalid_votes for select to authenticated
  using ((select private.is_admin()));

drop policy if exists "kiosk_devices_select_admin" on public.kiosk_devices;
create policy "kiosk_devices_select_admin"
  on public.kiosk_devices for select to authenticated
  using ((select private.is_admin()));

drop policy if exists "scan_events_select_admin" on public.scan_events;
create policy "scan_events_select_admin"
  on public.scan_events for select to authenticated
  using ((select private.is_admin()));

drop policy if exists "vote_tokens_select_admin" on public.vote_tokens;
create policy "vote_tokens_select_admin"
  on public.vote_tokens for select to authenticated
  using ((select private.is_admin()));

drop policy if exists "admin_audit_select_admin" on public.admin_audit;
create policy "admin_audit_select_admin"
  on public.admin_audit for select to authenticated
  using ((select private.is_admin()));

-- ============================================================================
-- 5. RPC FUNCTIONS (Atomic Transactions & Safe Aggregations)
-- ============================================================================

-- Atomic cast_vote (service_role only, invoked via cast-vote Edge Function)
create or replace function public.cast_vote(
  p_token_hash text,
  p_device_id text,
  p_candidate_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token public.vote_tokens%rowtype;
  v_election public.elections%rowtype;
  v_candidate public.candidates%rowtype;
  v_now timestamptz := now();
begin
  select *
  into v_token
  from public.vote_tokens
  where token_hash = p_token_hash
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'message', 'Token vote tidak valid.');
  end if;

  if v_token.device_id <> p_device_id then
    return jsonb_build_object('ok', false, 'message', 'Token tidak cocok dengan perangkat ini.');
  end if;

  if v_token.used_at is not null then
    return jsonb_build_object('ok', false, 'message', 'Vote sudah diproses.');
  end if;

  if v_token.expires_at <= v_now then
    return jsonb_build_object('ok', false, 'message', 'Token vote kedaluwarsa.');
  end if;

  select *
  into v_election
  from public.elections
  where id = v_token.election_id;

  if not found or v_election.status <> 'open' then
    return jsonb_build_object(
      'ok', false,
      'message',
      case
        when v_election.status = 'draft' then 'Pemilihan belum dibuka.'
        when v_election.status = 'certified' then 'Pemilihan telah selesai dan hasil disahkan.'
        else 'Pemilihan sedang ditutup.'
      end
    );
  end if;

  select *
  into v_candidate
  from public.candidates
  where id = p_candidate_id;

  if not found then
    return jsonb_build_object('ok', false, 'message', 'Kandidat tidak ditemukan.');
  end if;

  -- Serialize per (election_id, voter_uid) across votes and invalid_votes
  perform pg_advisory_xact_lock(hashtext(v_token.election_id::text || ':' || v_token.voter_uid));

  if exists (
    select 1
    from public.invalid_votes
    where election_id = v_token.election_id
      and voter_uid = v_token.voter_uid
  ) then
    return jsonb_build_object('ok', false, 'message', 'Hak suara kartu ini sudah hangus.');
  end if;

  update public.vote_tokens
  set used_at = v_now
  where id = v_token.id;

  begin
    insert into public.votes (election_id, voter_uid, candidate_id, created_at)
    values (v_token.election_id, v_token.voter_uid, p_candidate_id, v_now);
  exception
    when unique_violation then
      return jsonb_build_object('ok', false, 'message', 'Anda sudah voting.');
  end;

  update public.voters
  set sudah_vote = true,
      voted_at = v_now
  where uid = v_token.voter_uid;

  return jsonb_build_object(
    'ok', true,
    'nomor_urut', v_candidate.nomor_urut,
    'waktu', v_now
  );
end;
$$;

revoke all on function public.cast_vote(text, text, uuid) from public, anon, authenticated;
grant execute on function public.cast_vote(text, text, uuid) to service_role;

-- Atomic expire_vote_token (service_role only, invoked via expire-vote Edge Function)
create or replace function public.expire_vote_token(
  p_token_hash text,
  p_device_id text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token public.vote_tokens%rowtype;
  v_election public.elections%rowtype;
  v_now timestamptz := now();
begin
  select *
  into v_token
  from public.vote_tokens
  where token_hash = p_token_hash
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'message', 'Token tidak ditemukan.');
  end if;

  if v_token.device_id <> p_device_id then
    return jsonb_build_object('ok', false, 'message', 'Token tidak cocok dengan perangkat ini.');
  end if;

  if v_token.used_at is not null then
    return jsonb_build_object('ok', true);
  end if;

  if v_token.expires_at > v_now then
    return jsonb_build_object('ok', false, 'message', 'Token belum kedaluwarsa.');
  end if;

  select *
  into v_election
  from public.elections
  where id = v_token.election_id;

  if not found or v_election.status <> 'open' then
    update public.vote_tokens set used_at = v_now where id = v_token.id;
    return jsonb_build_object('ok', true);
  end if;

  perform pg_advisory_xact_lock(hashtext(v_token.election_id::text || ':' || v_token.voter_uid));

  update public.vote_tokens
  set used_at = v_now
  where id = v_token.id;

  if exists (
    select 1
    from public.votes
    where election_id = v_token.election_id
      and voter_uid = v_token.voter_uid
  ) or exists (
    select 1
    from public.invalid_votes
    where election_id = v_token.election_id
      and voter_uid = v_token.voter_uid
  ) then
    return jsonb_build_object('ok', true);
  end if;

  insert into public.invalid_votes (
    election_id,
    voter_uid,
    token_id,
    issued_at,
    expired_at,
    created_at
  )
  values (
    v_token.election_id,
    v_token.voter_uid,
    v_token.id,
    v_token.created_at,
    v_token.expires_at,
    v_token.expires_at
  );

  update public.voters
  set sudah_vote = true,
      voted_at = v_token.expires_at
  where uid = v_token.voter_uid;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.expire_vote_token(text, text) from public, anon, authenticated;
grant execute on function public.expire_vote_token(text, text) to service_role;

-- Public aggregate results (zero voter PII)
create or replace function public.get_results()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_election public.elections%rowtype;
  v_total_suara int := 0;
  v_suara_tidak_sah int := 0;
  v_total_ballot int := 0;
  v_total_pemilih int := 0;
  v_sudah_vote int := 0;
  v_belum_vote int := 0;
  v_partisipasi int := 0;
  v_persentase_tidak_sah int := 0;
  v_hasil jsonb := '[]'::jsonb;
begin
  select *
  into v_election
  from public.elections
  order by created_at asc
  limit 1;

  if not found then
    return jsonb_build_object(
      'election', null,
      'totalSuara', 0,
      'totalBallot', 0,
      'suaraTidakSah', 0,
      'persentaseTidakSah', 0,
      'totalPemilih', 0,
      'sudahVote', 0,
      'belumVote', 0,
      'partisipasi', 0,
      'hasil', '[]'::jsonb
    );
  end if;

  select count(*)::int into v_total_suara
  from public.votes
  where election_id = v_election.id;

  select count(*)::int into v_suara_tidak_sah
  from public.invalid_votes
  where election_id = v_election.id;

  v_total_ballot := v_total_suara + v_suara_tidak_sah;

  select
    count(*)::int,
    count(*) filter (where sudah_vote)::int
  into v_total_pemilih, v_sudah_vote
  from public.voters
  where aktif = true;

  v_belum_vote := greatest(v_total_pemilih - v_sudah_vote, 0);
  v_partisipasi := case
    when v_total_pemilih > 0 then round((v_sudah_vote::numeric / v_total_pemilih::numeric) * 100)::int
    else 0
  end;
  v_persentase_tidak_sah := case
    when v_total_ballot > 0 then round((v_suara_tidak_sah::numeric / v_total_ballot::numeric) * 100)::int
    else 0
  end;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', c.id,
        'nama', c.nama,
        'nomorUrut', c.nomor_urut,
        'visi', c.visi,
        'fotoUrl', c.foto_url,
        'suara', c.suara,
        'persentase', case
          when v_total_ballot > 0 then round((c.suara::numeric / v_total_ballot::numeric) * 100)::int
          else 0
        end,
        'peringkat', c.peringkat
      )
      order by c.suara desc, c.nomor_urut asc
    ),
    '[]'::jsonb
  )
  into v_hasil
  from (
    select
      cand.id,
      cand.nama,
      cand.nomor_urut,
      cand.visi,
      cand.foto_url,
      count(v.id)::int as suara,
      row_number() over (order by count(v.id) desc, cand.nomor_urut asc)::int as peringkat
    from public.candidates cand
    left join public.votes v
      on v.candidate_id = cand.id
     and v.election_id = v_election.id
    group by cand.id, cand.nama, cand.nomor_urut, cand.visi, cand.foto_url
  ) c;

  return jsonb_build_object(
    'election', jsonb_build_object(
      'id', v_election.id,
      'nama', v_election.nama,
      'status', v_election.status,
      'dibukaPada', v_election.dibuka_pada,
      'ditutupPada', v_election.ditutup_pada,
      'disahkanPada', v_election.disahkan_pada,
      'disahkanOleh', v_election.disahkan_oleh
    ),
    'totalSuara', v_total_suara,
    'totalBallot', v_total_ballot,
    'suaraTidakSah', v_suara_tidak_sah,
    'persentaseTidakSah', v_persentase_tidak_sah,
    'totalPemilih', v_total_pemilih,
    'sudahVote', v_sudah_vote,
    'belumVote', v_belum_vote,
    'partisipasi', v_partisipasi,
    'hasil', v_hasil
  );
end;
$$;

revoke all on function public.get_results() from public;
grant execute on function public.get_results() to anon, authenticated, service_role;

-- Admin-only voter detail with candidate choice
create or replace function public.admin_results_detail()
returns table (
  uid text,
  nim text,
  nama text,
  kelas text,
  sudah_vote boolean,
  voted_at timestamptz,
  candidate_id uuid
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Akses ditolak. Hanya petugas terautentikasi.'
      using errcode = '42501';
  end if;

  return query
  select
    vr.uid,
    vr.nim,
    vr.nama,
    vr.kelas,
    vr.sudah_vote,
    vr.voted_at,
    v.candidate_id
  from public.voters vr
  left join public.votes v
    on v.voter_uid = vr.uid
   and v.election_id = (
     select e.id from public.elections e order by e.created_at asc limit 1
   )
  order by vr.created_at asc;
end;
$$;

revoke all on function public.admin_results_detail() from public, anon;
grant execute on function public.admin_results_detail() to authenticated, service_role;

-- Admin-only election lifecycle transition with audit log
create or replace function public.set_election_status(
  p_status text,
  p_oleh text default null
)
returns public.elections
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_election public.elections%rowtype;
  v_profile public.profiles%rowtype;
  v_now timestamptz := now();
  v_allowed boolean := false;
  v_oleh text;
begin
  if not private.is_admin() then
    raise exception 'Akses ditolak. Hanya petugas terautentikasi.'
      using errcode = '42501';
  end if;

  select * into v_profile
  from public.profiles
  where user_id = (select auth.uid());

  select * into v_election
  from public.elections
  order by created_at asc
  limit 1
  for update;

  if not found then
    raise exception 'Data pemilihan tidak ditemukan.';
  end if;

  if v_election.status = p_status then
    return v_election;
  end if;

  v_allowed := case
    when v_election.status = 'draft' and p_status = 'open' then true
    when v_election.status = 'open' and p_status = 'closed' then true
    when v_election.status = 'closed' and p_status in ('open', 'certified') then true
    else false
  end;

  if not v_allowed then
    raise exception 'Transisi status pemilihan dari % ke % tidak diizinkan.', v_election.status, p_status;
  end if;

  if p_status = 'open' then
    update public.elections
    set status = 'open',
        dibuka_pada = v_now,
        ditutup_pada = null,
        disahkan_pada = null,
        disahkan_oleh = null
    where id = v_election.id
    returning * into v_election;
  elsif p_status = 'closed' then
    update public.elections
    set status = 'closed',
        ditutup_pada = v_now
    where id = v_election.id
    returning * into v_election;
  elsif p_status = 'certified' then
    v_oleh := coalesce(nullif(trim(p_oleh), ''), v_profile.nama);
    if v_oleh is null or length(v_oleh) = 0 then
      raise exception 'Nama petugas pengesahan wajib ada.';
    end if;
    update public.elections
    set status = 'certified',
        disahkan_pada = v_now,
        disahkan_oleh = v_oleh
    where id = v_election.id
    returning * into v_election;
  end if;

  insert into public.admin_audit (actor_id, aksi, target, detail)
  values (
    v_profile.user_id,
    'set_election_status',
    v_election.id::text,
    jsonb_build_object('status', p_status, 'oleh', v_election.disahkan_oleh)
  );

  return v_election;
end;
$$;

revoke all on function public.set_election_status(text, text) from public, anon;
grant execute on function public.set_election_status(text, text) to authenticated, service_role;

-- ============================================================================
-- 6. REALTIME PUBLICATION
-- ============================================================================

-- Note: votes and voters are intentionally NOT added to supabase_realtime so anon
-- cannot observe voter identity or vote rows. Kiosk subscribes to aggregate snapshot.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'candidates'
  ) then
    alter publication supabase_realtime add table public.candidates;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'elections'
  ) then
    alter publication supabase_realtime add table public.elections;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'election_stats_snapshot'
  ) then
    alter publication supabase_realtime add table public.election_stats_snapshot;
  end if;
end $$;

-- ============================================================================
-- 7. STORAGE BUCKET FOR CANDIDATE PHOTOS
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'candidate-photos',
  'candidate-photos',
  true,
  358400,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "candidate_photos_public_read" on storage.objects;
create policy "candidate_photos_public_read"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'candidate-photos');

drop policy if exists "candidate_photos_admin_insert" on storage.objects;
create policy "candidate_photos_admin_insert"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'candidate-photos' and (select private.is_admin()));

drop policy if exists "candidate_photos_admin_update" on storage.objects;
create policy "candidate_photos_admin_update"
  on storage.objects for update to authenticated
  using (bucket_id = 'candidate-photos' and (select private.is_admin()))
  with check (bucket_id = 'candidate-photos' and (select private.is_admin()));

drop policy if exists "candidate_photos_admin_delete" on storage.objects;
create policy "candidate_photos_admin_delete"
  on storage.objects for delete to authenticated
  using (bucket_id = 'candidate-photos' and (select private.is_admin()));
