import { deviceId, deviceSecret } from '@/src/config/device';
import { supabase } from '@/src/lib/supabase';
import { normalizeUid } from '@/src/utils/format';

import type { InvalidVoteInput, Repository } from './repository';
import type {
  Candidate,
  Election,
  ElectionStatus,
  InvalidVote,
  Result,
  Stats,
  Voter,
  Vote,
} from './types';

type VoterRow = {
  uid: string;
  nim: string;
  nama: string;
  kelas: string;
  sudah_vote: boolean;
  voted_at: string | null;
};

type CandidateRow = {
  id: string;
  nama: string;
  nomor_urut: number;
  visi: string;
  foto_url: string | null;
};

type ElectionRow = {
  id: string;
  nama: string;
  status: ElectionStatus;
  dibuka_pada: string | null;
  ditutup_pada: string | null;
  disahkan_pada: string | null;
  disahkan_oleh: string | null;
};

type VoteRow = {
  id: string;
  election_id: string;
  voter_uid: string;
  candidate_id: string;
  created_at: string;
};

type InvalidVoteRow = {
  id: string;
  election_id: string;
  voter_uid: string;
  issued_at: string;
  expired_at: string;
  created_at: string;
};

type ResultsPayload = {
  totalSuara?: number;
  totalBallot?: number;
  suaraTidakSah?: number;
  persentaseTidakSah?: number;
  totalPemilih?: number;
  sudahVote?: number;
  belumVote?: number;
  partisipasi?: number;
  hasil?: Array<{
    id: string;
    nama: string;
    nomorUrut: number;
    visi?: string | null;
    fotoUrl?: string | null;
    suara?: number;
    persentase?: number;
    peringkat?: number;
  }>;
};

const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) {
    try {
      listener();
    } catch {
      // Listener yang gagal tidak boleh menghentikan notifikasi lain.
    }
  }
}

function errorMessage(error: { message: string } | null, fallback: string): string {
  const message = error?.message?.trim();
  if (!message) return fallback;
  if (message.includes('voters_nim_key')) return 'NIM sudah terdaftar.';
  if (message.includes('voters_pkey')) return 'UID kartu sudah terdaftar.';
  if (message.includes('candidates_nomor_urut_key')) return 'Nomor urut sudah dipakai kandidat lain.';
  if (message.includes('duplicate key')) return 'Data sudah terdaftar.';
  if (message.includes('row-level security')) return 'Akses ditolak. Masuk sebagai petugas terlebih dahulu.';
  return message;
}

function fail(error: { message: string } | null, fallback: string): never {
  throw new Error(errorMessage(error, fallback));
}

async function hasSession(): Promise<boolean> {
  const { data } = await supabase.auth.getSession();
  return Boolean(data.session);
}

function deviceHeaders(): Record<string, string> {
  return { 'x-device-id': deviceId, 'x-device-secret': deviceSecret };
}

async function functionErrorMessage(error: unknown, fallback: string): Promise<string> {
  const context = (error as { context?: { json?: () => Promise<unknown> } }).context;
  if (context?.json) {
    try {
      const body = (await context.json()) as { message?: string };
      if (body?.message) return body.message;
    } catch {
      // Body error tidak selalu bisa dibaca; pakai fallback.
    }
  }
  return error instanceof Error && error.message ? error.message : fallback;
}

function mapVoter(row: VoterRow, candidateId: string | null): Voter {
  return {
    uid: row.uid,
    nim: row.nim,
    nama: row.nama,
    kelas: row.kelas,
    sudahVote: row.sudah_vote,
    votedAt: row.voted_at,
    candidateId,
  };
}

function mapCandidate(row: CandidateRow): Candidate {
  return {
    id: row.id,
    nama: row.nama,
    nomorUrut: row.nomor_urut,
    visi: row.visi,
    fotoUrl: row.foto_url,
  };
}

function mapElection(row: ElectionRow): Election {
  return {
    id: row.id,
    nama: row.nama,
    status: row.status,
    dibukaPada: row.dibuka_pada,
    ditutupPada: row.ditutup_pada,
    disahkanPada: row.disahkan_pada,
    disahkanOleh: row.disahkan_oleh,
  };
}

function mapStats(raw: unknown): Stats {
  const payload = (raw ?? {}) as ResultsPayload;
  const hasil = (payload.hasil ?? []).map((candidate) => ({
    id: candidate.id,
    nama: candidate.nama,
    nomorUrut: candidate.nomorUrut,
    visi: candidate.visi ?? '',
    fotoUrl: candidate.fotoUrl ?? null,
    suara: candidate.suara ?? 0,
    persentase: candidate.persentase ?? 0,
    peringkat: candidate.peringkat ?? 0,
  }));

  return {
    totalSuara: payload.totalSuara ?? 0,
    totalBallot: payload.totalBallot ?? 0,
    suaraTidakSah: payload.suaraTidakSah ?? 0,
    persentaseTidakSah: payload.persentaseTidakSah ?? 0,
    totalPemilih: payload.totalPemilih ?? 0,
    sudahVote: payload.sudahVote ?? 0,
    belumVote: payload.belumVote ?? 0,
    partisipasi: payload.partisipasi ?? 0,
    hasil,
    teratas: hasil.length > 0 && hasil[0].suara > 0 ? hasil[0] : null,
  };
}

function parseDataUri(uri: string): {
  bytes: Uint8Array;
  contentType: string;
  extension: string;
} {
  const match = /^data:([^;,]+);base64,(.+)$/.exec(uri);
  if (!match) throw new Error('Format foto kandidat tidak dikenali.');
  const contentType = match[1];
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  const extension = contentType.includes('png')
    ? 'png'
    : contentType.includes('webp')
      ? 'webp'
      : 'jpg';
  return { bytes, contentType, extension };
}

function storagePathFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const marker = '/candidate-photos/';
  const index = url.indexOf(marker);
  return index >= 0 ? url.slice(index + marker.length) : null;
}

async function uploadCandidatePhoto(source: string | null | undefined): Promise<string | null> {
  if (!source) return null;
  if (!source.startsWith('data:')) return source;

  const { bytes, contentType, extension } = parseDataUri(source);
  const path = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${extension}`;
  const { error } = await supabase.storage.from('candidate-photos').upload(path, bytes, {
    contentType,
    upsert: false,
  });
  if (error) {
    throw new Error(`Foto kandidat gagal diunggah: ${error.message}`);
  }
  const { data } = supabase.storage.from('candidate-photos').getPublicUrl(path);
  return data.publicUrl;
}

async function removeCandidatePhoto(url: string | null | undefined): Promise<void> {
  const path = storagePathFromUrl(url);
  if (!path) return;
  await supabase.storage.from('candidate-photos').remove([path]);
}

export const supabaseRepository: Repository = {
  async getVoters() {
    if (!(await hasSession())) return [];

    const [votersResult, votesResult] = await Promise.all([
      supabase
        .from('voters')
        .select('uid,nim,nama,kelas,sudah_vote,voted_at')
        .eq('aktif', true)
        .order('created_at', { ascending: true }),
      supabase.from('votes').select('voter_uid,candidate_id'),
    ]);

    if (votersResult.error) fail(votersResult.error, 'Daftar pemilih gagal dimuat.');
    if (votesResult.error) fail(votesResult.error, 'Data pilihan pemilih gagal dimuat.');

    const choiceByUid = new Map(
      ((votesResult.data ?? []) as Array<{ voter_uid: string; candidate_id: string }>).map(
        (vote) => [vote.voter_uid, vote.candidate_id],
      ),
    );

    return ((votersResult.data ?? []) as VoterRow[]).map((row) =>
      mapVoter(row, choiceByUid.get(row.uid) ?? null),
    );
  },

  async getVoter(uid: string) {
    if (!(await hasSession())) return null;
    const { data, error } = await supabase
      .from('voters')
      .select('uid,nim,nama,kelas,sudah_vote,voted_at')
      .eq('uid', normalizeUid(uid))
      .maybeSingle();
    if (error) fail(error, 'Pemilih gagal dimuat.');
    return data ? mapVoter(data as VoterRow, null) : null;
  },

  async getVoterByNim(nim: string) {
    if (!(await hasSession())) return null;
    const needle = nim.trim();
    if (!needle) return null;
    const { data, error } = await supabase
      .from('voters')
      .select('uid,nim,nama,kelas,sudah_vote,voted_at')
      .eq('nim', needle)
      .maybeSingle();
    if (error) fail(error, 'Pemilih gagal dimuat.');
    return data ? mapVoter(data as VoterRow, null) : null;
  },

  async addVoter(input) {
    const { error } = await supabase.from('voters').insert({
      uid: normalizeUid(input.uid),
      nim: input.nim.trim(),
      nama: input.nama.trim(),
      kelas: input.kelas.trim(),
    });
    if (error) fail(error, 'Pemilih gagal ditambahkan.');
    notify();
  },

  async updateVoter(uid: string, input) {
    const { error } = await supabase
      .from('voters')
      .update({
        uid: normalizeUid(input.uid),
        nim: input.nim.trim(),
        nama: input.nama.trim(),
        kelas: input.kelas.trim(),
      })
      .eq('uid', normalizeUid(uid));
    if (error) fail(error, 'Pemilih gagal diperbarui.');
    notify();
  },

  async deleteVoter(uid: string) {
    const { error } = await supabase
      .from('voters')
      .delete()
      .eq('uid', normalizeUid(uid));
    if (error) fail(error, 'Pemilih gagal dihapus.');
    notify();
  },

  async getCandidates() {
    const { data, error } = await supabase
      .from('candidates')
      .select('id,nama,nomor_urut,visi,foto_url')
      .order('nomor_urut', { ascending: true });
    if (error) fail(error, 'Daftar kandidat gagal dimuat.');
    return ((data ?? []) as CandidateRow[]).map(mapCandidate);
  },

  async addCandidate(input) {
    const fotoUrl = await uploadCandidatePhoto(input.fotoUrl);
    const { error } = await supabase.from('candidates').insert({
      nama: input.nama.trim(),
      nomor_urut: Number(input.nomorUrut),
      visi: input.visi.trim(),
      foto_url: fotoUrl,
    });
    if (error) {
      await removeCandidatePhoto(fotoUrl);
      fail(error, 'Kandidat gagal ditambahkan.');
    }
    notify();
  },

  async updateCandidate(id: string, input) {
    const { data: current } = await supabase
      .from('candidates')
      .select('foto_url')
      .eq('id', id)
      .maybeSingle();

    const previousPhoto = (current as { foto_url?: string | null } | null)?.foto_url;
    const fotoUrl = await uploadCandidatePhoto(input.fotoUrl);
    const { error } = await supabase
      .from('candidates')
      .update({
        nama: input.nama.trim(),
        nomor_urut: Number(input.nomorUrut),
        visi: input.visi.trim(),
        foto_url: fotoUrl,
      })
      .eq('id', id);
    if (error) {
      if (fotoUrl !== previousPhoto) await removeCandidatePhoto(fotoUrl);
      fail(error, 'Kandidat gagal diperbarui.');
    }

    if (previousPhoto && previousPhoto !== fotoUrl) {
      await removeCandidatePhoto(previousPhoto);
    }
    notify();
  },

  async deleteCandidate(id: string) {
    const { data: current } = await supabase
      .from('candidates')
      .select('foto_url')
      .eq('id', id)
      .maybeSingle();

    const { error } = await supabase.from('candidates').delete().eq('id', id);
    if (error) fail(error, 'Kandidat gagal dihapus.');

    await removeCandidatePhoto((current as { foto_url?: string | null } | null)?.foto_url);
    notify();
  },

  async getElection() {
    const { data, error } = await supabase
      .from('elections')
      .select('id,nama,status,dibuka_pada,ditutup_pada,disahkan_pada,disahkan_oleh')
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();
    if (error) fail(error, 'Data pemilihan gagal dimuat.');
    if (!data) throw new Error('Data pemilihan belum tersedia di server.');
    return mapElection(data as ElectionRow);
  },

  async setElectionStatus(status: ElectionStatus, oleh?: string) {
    const { error } = await supabase.rpc('set_election_status', {
      p_status: status,
      p_oleh: oleh ?? null,
    });
    if (error) fail(error, 'Status pemilihan gagal diubah.');
    notify();
  },

  async castVote(_uid: string, candidateId: string, serverToken?: string): Promise<Result> {
    if (!serverToken) {
      return { ok: false, message: 'Token vote server tidak ditemukan. Tap kartu ulang.' };
    }

    const { data, error } = await supabase.functions.invoke('cast-vote', {
      body: { token: serverToken, candidate_id: candidateId },
      headers: deviceHeaders(),
    });

    if (error) {
      return { ok: false, message: await functionErrorMessage(error, 'Vote gagal dikirim.') };
    }

    const payload = (data ?? {}) as { status?: string; message?: string };
    if (payload.status !== 'accepted') {
      return { ok: false, message: payload.message ?? 'Vote ditolak.' };
    }

    notify();
    return { ok: true };
  },

  async getVotes() {
    if (!(await hasSession())) return [];
    const { data, error } = await supabase
      .from('votes')
      .select('id,election_id,voter_uid,candidate_id,created_at')
      .order('created_at', { ascending: false });
    if (error) fail(error, 'Data suara gagal dimuat.');
    return ((data ?? []) as VoteRow[]).map<Vote>((row) => ({
      id: row.id,
      electionId: row.election_id,
      voterUid: row.voter_uid,
      candidateId: row.candidate_id,
      createdAt: row.created_at,
    }));
  },

  async getInvalidVotes() {
    if (!(await hasSession())) return [];
    const { data, error } = await supabase
      .from('invalid_votes')
      .select('id,election_id,voter_uid,issued_at,expired_at,created_at')
      .order('created_at', { ascending: false });
    if (error) fail(error, 'Data suara tidak sah gagal dimuat.');
    return ((data ?? []) as InvalidVoteRow[]).map<InvalidVote>((row) => ({
      id: row.id,
      electionId: row.election_id,
      voterUid: row.voter_uid,
      issuedAt: row.issued_at,
      expiredAt: row.expired_at,
      createdAt: row.created_at,
    }));
  },

  async recordInvalidVote(input: InvalidVoteInput) {
    if (!input.serverToken) return;

    const { error } = await supabase.functions.invoke('expire-vote', {
      body: { token: input.serverToken },
      headers: deviceHeaders(),
    });

    if (error) {
      throw new Error(await functionErrorMessage(error, 'Suara tidak sah gagal dicatat.'));
    }
    notify();
  },

  async getStats() {
    const { data, error } = await supabase.rpc('get_results');
    if (error) fail(error, 'Statistik pemilihan gagal dimuat.');
    return mapStats(data);
  },

  subscribe(listener: () => void) {
    listeners.add(listener);
    let closed = false;
    let adminChannel: ReturnType<typeof supabase.channel> | null = null;

    // Channel publik: aman untuk anon karena hanya tabel agregat/kandidat/pemilihan.
    const publicChannel = supabase
      .channel(`votera-public-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'election_stats_snapshot' },
        () => listener(),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'candidates' },
        () => listener(),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'elections' },
        () => listener(),
      )
      .subscribe();

    // votes/voters hanya dikirim ke admin terautentikasi (RLS + grant).
    void supabase.auth.getSession().then(({ data }) => {
      if (closed || !data.session) return;
      adminChannel = supabase
        .channel(`votera-admin-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'votes' },
          () => listener(),
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'voters' },
          () => listener(),
        )
        .subscribe();
    });

    return () => {
      closed = true;
      listeners.delete(listener);
      void supabase.removeChannel(publicChannel);
      if (adminChannel) void supabase.removeChannel(adminChannel);
    };
  },

  async resetDemo() {
    throw new Error('Reset demo tidak tersedia di mode Supabase. Gunakan SQL atau dashboard admin.');
  },

  async simulateTap() {
    throw new Error('Simulasi tap tidak tersedia di mode Supabase.');
  },
};
