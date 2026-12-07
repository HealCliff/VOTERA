-- Melengkapi backend Votely:
-- 1. Realtime untuk daftar pemilih dan voting terbaru di dashboard admin.
-- 2. RPC impor massal pemilih (NIM + UID kartu) untuk pendaftaran skala kampus.
--
-- Aman dijalankan ulang (idempotent).

-- ============================================================================
-- 1. REALTIME ADMIN
-- ============================================================================
-- RLS tetap berlaku: anon tidak punya grant ke votes/voters, jadi hanya
-- admin terautentikasi yang menerima payload. Tidak ada identitas yang bocor
-- ke kiosk/pemilih.

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'votes'
  ) then
    alter publication supabase_realtime add table public.votes;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'voters'
  ) then
    alter publication supabase_realtime add table public.voters;
  end if;
end $$;

-- ============================================================================
-- 2. IMPOR MASSAL PEMILIH
-- ============================================================================
-- p_rows: [{"uid":"A1B2C3D4","nim":"2210510001","nama":"Alya","kelas":"TI-3A"}, ...]
-- Hanya menambah baris baru. UID/NIM yang sudah ada dilewati dan dilaporkan,
-- sehingga satu baris bermasalah tidak membatalkan seluruh impor.

create or replace function public.import_voters(p_rows jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row jsonb;
  v_index int := 0;
  v_inserted int := 0;
  v_skipped int := 0;
  v_errors jsonb := '[]'::jsonb;
  v_uid text;
  v_nim text;
  v_nama text;
  v_kelas text;
  v_actor uuid := (select auth.uid());
begin
  if not private.is_admin() then
    raise exception 'Akses ditolak. Hanya petugas terautentikasi.'
      using errcode = '42501';
  end if;

  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    raise exception 'Data impor harus berupa array JSON.';
  end if;

  if jsonb_array_length(p_rows) > 5000 then
    raise exception 'Maksimal 5000 baris per impor. Pecah menjadi beberapa berkas.';
  end if;

  for v_row in select * from jsonb_array_elements(p_rows)
  loop
    v_index := v_index + 1;
    begin
      v_uid := upper(regexp_replace(coalesce(v_row->>'uid', ''), '[\s-]', '', 'g'));
      v_nim := btrim(coalesce(v_row->>'nim', ''));
      v_nama := btrim(coalesce(v_row->>'nama', ''));
      v_kelas := btrim(coalesce(v_row->>'kelas', ''));

      if v_uid = '' or v_nim = '' or v_nama = '' or v_kelas = '' then
        raise exception 'UID, NIM, nama, dan kelas wajib diisi.';
      end if;

      insert into public.voters (uid, nim, nama, kelas)
      values (v_uid, v_nim, v_nama, v_kelas);

      v_inserted := v_inserted + 1;
    exception
      when unique_violation then
        v_skipped := v_skipped + 1;
        v_errors := v_errors || jsonb_build_object(
          'row', v_index,
          'uid', v_uid,
          'nim', v_nim,
          'message', 'UID atau NIM sudah terdaftar.'
        );
      when check_violation then
        v_skipped := v_skipped + 1;
        v_errors := v_errors || jsonb_build_object(
          'row', v_index,
          'uid', v_uid,
          'nim', v_nim,
          'message', 'Format UID (hex) atau NIM (6-16 angka) tidak valid.'
        );
      when others then
        v_skipped := v_skipped + 1;
        v_errors := v_errors || jsonb_build_object(
          'row', v_index,
          'uid', v_uid,
          'nim', v_nim,
          'message', sqlerrm
        );
    end;
  end loop;

  insert into public.admin_audit (actor_id, aksi, target, detail)
  values (
    v_actor,
    'import_voters',
    null,
    jsonb_build_object(
      'total', v_index,
      'inserted', v_inserted,
      'skipped', v_skipped
    )
  );

  return jsonb_build_object(
    'ok', true,
    'total', v_index,
    'inserted', v_inserted,
    'skipped', v_skipped,
    'errors', v_errors
  );
end;
$$;

revoke all on function public.import_voters(jsonb) from public, anon;
grant execute on function public.import_voters(jsonb) to authenticated, service_role;
