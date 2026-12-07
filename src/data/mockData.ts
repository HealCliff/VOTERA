import type { Candidate, Election, InvalidVote, Voter, Vote } from './types';

export const seedVoters: Voter[] = [
  {
    uid: 'A1B2C3D4',
    nim: '2210510001',
    nama: 'Alya Rahmawati',
    kelas: 'TI-3A',
    sudahVote: false,
    votedAt: null,
    candidateId: null,
  },
  {
    uid: '5E6F7A8B',
    nim: '2210510002',
    nama: 'Bagas Pratama',
    kelas: 'TI-3A',
    sudahVote: false,
    votedAt: null,
    candidateId: null,
  },
  {
    uid: '9C0D1E2F',
    nim: '2210510003',
    nama: 'Citra Lestari',
    kelas: 'SI-2B',
    sudahVote: false,
    votedAt: null,
    candidateId: null,
  },
  {
    uid: '3A4B5C6D',
    nim: '2210510004',
    nama: 'Dimas Nugroho',
    kelas: 'TI-3B',
    sudahVote: false,
    votedAt: null,
    candidateId: null,
  },
  {
    uid: '7E8F9A0B',
    nim: '2210510005',
    nama: 'Eka Putri',
    kelas: 'SI-2B',
    sudahVote: false,
    votedAt: null,
    candidateId: null,
  },
  {
    uid: '1C2D3E4F',
    nim: '2210510006',
    nama: 'Fajar Maulana',
    kelas: 'TI-3B',
    sudahVote: false,
    votedAt: null,
    candidateId: null,
  },
];

export const seedCandidates: Candidate[] = [
  {
    id: 'cand-nadia',
    nama: 'Nadia Kusuma',
    nomorUrut: 1,
    visi: 'Transparansi anggaran BEM dan kanal aspirasi mingguan.',
    fotoUrl: null,
  },
  {
    id: 'cand-rizky',
    nama: 'Rizky Aditya',
    nomorUrut: 2,
    visi: 'Beasiswa tepat sasaran dan pendampingan kompetisi mahasiswa.',
    fotoUrl: null,
  },
  {
    id: 'cand-salsabila',
    nama: 'Salsabila Putri',
    nomorUrut: 3,
    visi: 'Fasilitas belajar 24 jam dan transportasi kampus yang aman.',
    fotoUrl: null,
  },
  {
    id: 'cand-yoga',
    nama: 'Yoga Saputra',
    nomorUrut: 4,
    visi: 'Ruang lebih luas untuk komunitas dan kegiatan mahasiswa.',
    fotoUrl: null,
  },
];

export const seedElection: Election = {
  id: 'election-bem-2026',
  nama: 'Pemilihan Ketua BEM 2026',
  status: 'open',
  dibukaPada: null,
  ditutupPada: null,
  disahkanPada: null,
  disahkanOleh: null,
};

export type SeedDatabase = {
  voters: Voter[];
  candidates: Candidate[];
  votes: Vote[];
  invalidVotes: InvalidVote[];
  election: Election;
};

export function createSeedDatabase(): SeedDatabase {
  return {
    voters: seedVoters.map((voter) => ({ ...voter })),
    candidates: seedCandidates.map((candidate) => ({ ...candidate })),
    votes: [],
    invalidVotes: [],
    election: { ...seedElection },
  };
}
