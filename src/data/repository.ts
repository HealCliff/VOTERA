import { mockRepository } from './mockRepository';
import { supabaseRepository } from './supabaseRepository';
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

export type VoterInput = Pick<Voter, 'uid' | 'nim' | 'nama' | 'kelas'>;
export type CandidateInput = Omit<Candidate, 'id'>;
export type InvalidVoteInput = {
  tokenId: string;
  uid: string;
  issuedAt: number;
  expiredAt: number;
  // Token asli dari Edge Function, dipakai mode Supabase untuk expire-vote.
  serverToken?: string;
};

export interface Repository {
  getVoters(): Promise<Voter[]>;
  getVoter(uid: string): Promise<Voter | null>;
  getVoterByNim(nim: string): Promise<Voter | null>;
  addVoter(v: VoterInput): Promise<void>;
  updateVoter(uid: string, v: VoterInput): Promise<void>;
  deleteVoter(uid: string): Promise<void>;
  getCandidates(): Promise<Candidate[]>;
  addCandidate(c: CandidateInput): Promise<void>;
  updateCandidate(id: string, c: CandidateInput): Promise<void>;
  deleteCandidate(id: string): Promise<void>;
  getElection(): Promise<Election>;
  setElectionStatus(status: ElectionStatus, oleh?: string): Promise<void>;
  castVote(uid: string, candidateId: string, serverToken?: string): Promise<Result>;
  getVotes(): Promise<Vote[]>;
  getInvalidVotes(): Promise<InvalidVote[]>;
  // Opsional: sumber data yang hanya boleh mengirim agregat (Supabase anon)
  // menghitung statistik di server lewat RPC get_results.
  getStats?(): Promise<Stats>;
  recordInvalidVote(input: InvalidVoteInput): Promise<void>;
  subscribe(listener: () => void): () => void;
  resetDemo(): Promise<void>;
  simulateTap(uid: string): Promise<void>;
}

export type DataSource = 'mock' | 'supabase';

const configuredSource = (process.env.EXPO_PUBLIC_DATA_SOURCE ?? 'mock').toLowerCase();
export const dataSource: DataSource = configuredSource === 'supabase' ? 'supabase' : 'mock';

export const isDemoMode = dataSource === 'mock';

const simulateFlag = (process.env.EXPO_PUBLIC_ALLOW_SIMULATE ?? '').toLowerCase();
// Mock aktif secara default. Mode Supabase hanya menampilkan simulasi kalau diminta eksplisit.
export const allowSimulate =
  simulateFlag === 'true' || (isDemoMode && simulateFlag === '');

export const repository: Repository = dataSource === 'supabase' ? supabaseRepository : mockRepository;
