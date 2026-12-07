import AsyncStorage from '@react-native-async-storage/async-storage';

import { createSeedDatabase, type SeedDatabase } from './mockData';
import type { CandidateInput, InvalidVoteInput, Repository, VoterInput } from './repository';
import type {
  Candidate,
  Election,
  ElectionStatus,
  InvalidVote,
  Result,
  Voter,
  Vote,
} from './types';
import { MAX_CANDIDATE_PHOTO_CHARS } from './limits';
import { electionStatusLabel } from '@/src/utils/election';
import { normalizeUid } from '@/src/utils/format';

const STORAGE_KEY = 'votely.db.v1';

type Database = SeedDatabase;

let cache: Database | null = null;
let writeChain: Promise<unknown> = Promise.resolve();
const listeners = new Set<() => void>();

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function isDatabase(value: unknown): value is Database {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<Database>;
  return (
    Array.isArray(candidate.voters) &&
    Array.isArray(candidate.candidates) &&
    Array.isArray(candidate.votes) &&
    normalizeElection(candidate.election) !== null
  );
}

function normalizeElection(raw: unknown): Election | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Partial<Election> & { aktif?: unknown };
  if (typeof value.id !== 'string' || typeof value.nama !== 'string') return null;

  const status: ElectionStatus =
    value.status === 'draft' ||
    value.status === 'open' ||
    value.status === 'closed' ||
    value.status === 'certified'
      ? value.status
      : value.aktif === false
        ? 'closed'
        : 'open';

  return {
    id: value.id,
    nama: value.nama,
    status,
    dibukaPada: typeof value.dibukaPada === 'string' ? value.dibukaPada : null,
    ditutupPada:
      status === 'open'
        ? null
        : typeof value.ditutupPada === 'string'
          ? value.ditutupPada
          : null,
    disahkanPada: typeof value.disahkanPada === 'string' ? value.disahkanPada : null,
    disahkanOleh: typeof value.disahkanOleh === 'string' ? value.disahkanOleh : null,
  };
}

async function read(): Promise<Database> {
  if (cache) return cache;

  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (raw) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (isDatabase(parsed)) {
        parsed.election = normalizeElection(parsed.election) ?? createSeedDatabase().election;
        if (!Array.isArray((parsed as { invalidVotes?: unknown }).invalidVotes)) {
          (parsed as Database).invalidVotes = [];
        }
        cache = parsed;
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(cache));
        return cache;
      }
    } catch {
      // Data rusak diganti seed baru di bawah.
    }
  }

  cache = createSeedDatabase();
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(cache));
  return cache;
}

function notify(): void {
  for (const listener of listeners) {
    try {
      listener();
    } catch {
      // Listener yang gagal tidak boleh menghentikan notifikasi lain.
    }
  }
}

async function save(): Promise<void> {
  if (!cache) return;
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(cache));
  notify();
}

function serialized<T>(task: () => Promise<T>): Promise<T> {
  const next = writeChain.then(task, task);
  writeChain = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function assertElectionWritable(db: Database): void {
  if (db.election.status === 'certified') {
    throw new Error('Hasil sudah disahkan. Data pemilih dan kandidat tidak bisa diubah.');
  }
}

function normalizeVoterInput(input: VoterInput) {
  return {
    uid: normalizeUid(input.uid),
    nim: input.nim.trim(),
    nama: input.nama.trim(),
    kelas: input.kelas.trim(),
  };
}

function assertVoterInput(
  db: Database,
  input: ReturnType<typeof normalizeVoterInput>,
  skipUid?: string,
): void {
  if (!input.nama) throw new Error('Nama pemilih wajib diisi.');
  if (!/^\d{6,16}$/.test(input.nim)) throw new Error('NIM harus 6-16 angka.');
  if (!input.kelas) throw new Error('Kelas wajib diisi.');
  if (!input.uid) throw new Error('UID kartu wajib diisi.');
  if (db.voters.some((voter) => voter.uid === input.uid && voter.uid !== skipUid)) {
    throw new Error('UID kartu sudah terdaftar.');
  }
  if (db.voters.some((voter) => voter.nim === input.nim && voter.uid !== skipUid)) {
    throw new Error('NIM sudah terdaftar.');
  }
}

function normalizeCandidateInput(input: CandidateInput) {
  return {
    nama: input.nama.trim(),
    visi: input.visi.trim(),
    nomorUrut: Number(input.nomorUrut),
    fotoUrl: input.fotoUrl?.trim() || null,
  };
}

function assertCandidateInput(
  db: Database,
  input: ReturnType<typeof normalizeCandidateInput>,
  skipId?: string,
): void {
  if (!input.nama) throw new Error('Nama kandidat wajib diisi.');
  if (!input.visi) throw new Error('Visi singkat wajib diisi.');
  if (!Number.isInteger(input.nomorUrut) || input.nomorUrut < 1) {
    throw new Error('Nomor urut harus bilangan bulat minimal 1.');
  }
  if (input.fotoUrl) {
    if (input.fotoUrl.length > MAX_CANDIDATE_PHOTO_CHARS) {
      throw new Error('Foto kandidat terlalu besar. Pilih gambar lain.');
    }
    if (!input.fotoUrl.startsWith('data:image/') && !/^https?:\/\//.test(input.fotoUrl)) {
      throw new Error('Format foto kandidat tidak dikenali.');
    }
  }
  if (
    db.candidates.some(
      (candidate) => candidate.nomorUrut === input.nomorUrut && candidate.id !== skipId,
    )
  ) {
    throw new Error('Nomor urut sudah dipakai kandidat lain.');
  }
}

export const mockRepository: Repository = {
  async getVoters() {
    const db = await read();
    return clone(db.voters);
  },

  async getVoter(uid: string) {
    const db = await read();
    const found = db.voters.find((voter) => voter.uid === normalizeUid(uid));
    return found ? clone(found) : null;
  },

  async getVoterByNim(nim: string) {
    const db = await read();
    const needle = nim.trim();
    if (!needle) return null;
    const found = db.voters.find((voter) => voter.nim === needle);
    return found ? clone(found) : null;
  },

  async addVoter(input) {
    await serialized(async () => {
      const db = await read();
      assertElectionWritable(db);
      const next = normalizeVoterInput(input);
      assertVoterInput(db, next);

      const voter: Voter = {
        ...next,
        sudahVote: false,
        votedAt: null,
        candidateId: null,
      };
      db.voters.push(voter);
      await save();
    });
  },

  async updateVoter(uid: string, input) {
    await serialized(async () => {
      const db = await read();
      assertElectionWritable(db);
      const currentUid = normalizeUid(uid);
      const voter = db.voters.find((item) => item.uid === currentUid);
      if (!voter) throw new Error('Pemilih tidak ditemukan.');

      const next = normalizeVoterInput(input);
      assertVoterInput(db, next, currentUid);
      if (voter.sudahVote && next.uid !== currentUid) {
        throw new Error('UID tidak bisa diubah karena pemilih sudah memilih.');
      }

      voter.uid = next.uid;
      voter.nim = next.nim;
      voter.nama = next.nama;
      voter.kelas = next.kelas;
      await save();
    });
  },

  async deleteVoter(uid: string) {
    await serialized(async () => {
      const db = await read();
      assertElectionWritable(db);
      const currentUid = normalizeUid(uid);
      const index = db.voters.findIndex((voter) => voter.uid === currentUid);
      if (index < 0) throw new Error('Pemilih tidak ditemukan.');
      if (db.voters[index].sudahVote) {
        throw new Error('Pemilih sudah memilih. Data tidak bisa dihapus.');
      }
      db.voters.splice(index, 1);
      await save();
    });
  },

  async getCandidates() {
    const db = await read();
    return clone(db.candidates).sort((a, b) => a.nomorUrut - b.nomorUrut);
  },

  async addCandidate(input) {
    await serialized(async () => {
      const db = await read();
      assertElectionWritable(db);
      const next = normalizeCandidateInput(input);
      assertCandidateInput(db, next);

      const candidate: Candidate = {
        id: makeId('cand'),
        ...next,
      };
      db.candidates.push(candidate);
      await save();
    });
  },

  async updateCandidate(id: string, input) {
    await serialized(async () => {
      const db = await read();
      assertElectionWritable(db);
      const candidate = db.candidates.find((item) => item.id === id);
      if (!candidate) throw new Error('Kandidat tidak ditemukan.');

      const next = normalizeCandidateInput(input);
      assertCandidateInput(db, next, id);

      candidate.nama = next.nama;
      candidate.nomorUrut = next.nomorUrut;
      candidate.visi = next.visi;
      candidate.fotoUrl = next.fotoUrl;
      await save();
    });
  },

  async deleteCandidate(id: string) {
    await serialized(async () => {
      const db = await read();
      assertElectionWritable(db);
      const index = db.candidates.findIndex((candidate) => candidate.id === id);
      if (index < 0) throw new Error('Kandidat tidak ditemukan.');
      if (db.votes.some((vote) => vote.candidateId === id)) {
        throw new Error('Kandidat sudah punya suara. Data tidak bisa dihapus.');
      }
      db.candidates.splice(index, 1);
      await save();
    });
  },

  async getElection() {
    const db = await read();
    return clone(db.election);
  },

  async setElectionStatus(status: ElectionStatus, oleh?: string) {
    await serialized(async () => {
      const db = await read();
      if (db.election.status === status) return;

      const allowed: Record<ElectionStatus, ElectionStatus[]> = {
        draft: ['open'],
        open: ['closed'],
        closed: ['open', 'certified'],
        certified: [],
      };
      if (!allowed[db.election.status].includes(status)) {
        throw new Error(
          `Status pemilihan tidak bisa diubah dari ${electionStatusLabel[db.election.status]} ke ${electionStatusLabel[status]}.`,
        );
      }

      const now = new Date().toISOString();
      const next: Election = { ...db.election, status };

      if (status === 'open') {
        next.dibukaPada = now;
        next.ditutupPada = null;
        next.disahkanPada = null;
        next.disahkanOleh = null;
      }
      if (status === 'closed') {
        next.ditutupPada = now;
      }
      if (status === 'certified') {
        const nama = oleh?.trim();
        if (!nama) throw new Error('Nama petugas pengesahan wajib ada.');
        next.disahkanPada = now;
        next.disahkanOleh = nama;
      }

      db.election = next;
      await save();
    });
  },

  async castVote(uid: string, candidateId: string): Promise<Result> {
    return serialized(async () => {
      const db = await read();
      const normalizedUid = normalizeUid(uid);
      const voter = db.voters.find((item) => item.uid === normalizedUid);

      if (!voter) return { ok: false, message: 'Kartu belum terdaftar sebagai pemilih.' };
      if (db.election.status !== 'open') {
        return {
          ok: false,
          message:
            db.election.status === 'draft'
              ? 'Pemilihan belum dibuka.'
              : 'Pemilihan sedang ditutup.',
        };
      }
      if (voter.sudahVote) return { ok: false, message: 'Anda sudah voting.' };

      const candidate = db.candidates.find((item) => item.id === candidateId);
      if (!candidate) return { ok: false, message: 'Kandidat tidak ditemukan.' };

      const now = new Date().toISOString();
      const vote: Vote = {
        id: makeId('vote'),
        electionId: db.election.id,
        voterUid: normalizedUid,
        candidateId,
        createdAt: now,
      };

      db.votes.push(vote);
      voter.sudahVote = true;
      voter.votedAt = now;
      voter.candidateId = candidateId;
      await save();

      return { ok: true };
    });
  },

  async getVotes() {
    const db = await read();
    return clone(db.votes).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  },

  async getInvalidVotes() {
    const db = await read();
    return clone(db.invalidVotes).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  },

  async recordInvalidVote(input: InvalidVoteInput) {
    await serialized(async () => {
      const db = await read();
      if (db.election.status !== 'open') return;
      if (!input.tokenId) return;
      if (db.invalidVotes.some((item) => item.id === input.tokenId)) return;

      const voter = db.voters.find((item) => item.uid === normalizeUid(input.uid));
      if (!voter || voter.sudahVote) return;

      const expiredAtMs = Number.isFinite(input.expiredAt) ? input.expiredAt : Date.now();
      const issuedAtMs = Number.isFinite(input.issuedAt) ? input.issuedAt : expiredAtMs - 60000;
      const expiredAt = new Date(expiredAtMs).toISOString();

      db.invalidVotes.push({
        id: input.tokenId,
        electionId: db.election.id,
        voterUid: voter.uid,
        issuedAt: new Date(issuedAtMs).toISOString(),
        expiredAt,
        createdAt: expiredAt,
      });
      voter.sudahVote = true;
      voter.votedAt = expiredAt;
      voter.candidateId = null;
      await save();
    });
  },

  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  async resetDemo() {
    await serialized(async () => {
      cache = createSeedDatabase();
      await save();
    });
  },

  async simulateTap(uid: string) {
    const db = await read();
    const voter = db.voters.find((item) => item.uid === normalizeUid(uid));
    if (!voter) throw new Error('Kartu belum terdaftar sebagai pemilih.');
  },
};
