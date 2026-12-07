export type Voter = {
  uid: string;
  nim: string;
  nama: string;
  kelas: string;
  sudahVote: boolean;
  votedAt?: string | null;
  candidateId?: string | null;
};

export type Candidate = {
  id: string;
  nama: string;
  nomorUrut: number;
  visi: string;
  fotoUrl?: string | null;
};

export type ElectionStatus = 'draft' | 'open' | 'closed' | 'certified';

export type Election = {
  id: string;
  nama: string;
  status: ElectionStatus;
  dibukaPada?: string | null;
  ditutupPada?: string | null;
  disahkanPada?: string | null;
  disahkanOleh?: string | null;
};

export type Vote = {
  id: string;
  electionId: string;
  voterUid: string;
  candidateId: string;
  createdAt: string;
};

export type InvalidVote = {
  id: string;
  electionId: string;
  voterUid: string;
  issuedAt: string;
  expiredAt: string;
  createdAt: string;
};

export type Result = { ok: true } | { ok: false; message: string };

export type CandidateResult = Candidate & {
  suara: number;
  persentase: number;
  peringkat: number;
};

export type Stats = {
  totalSuara: number;
  totalBallot: number;
  suaraTidakSah: number;
  persentaseTidakSah: number;
  totalPemilih: number;
  sudahVote: number;
  belumVote: number;
  partisipasi: number;
  hasil: CandidateResult[];
  teratas: CandidateResult | null;
};
