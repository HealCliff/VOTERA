import type { Election, ElectionStatus } from '@/src/data/types';

export const electionStatusLabel: Record<ElectionStatus, string> = {
  draft: 'Belum dibuka',
  open: 'Aktif',
  closed: 'Ditutup',
  certified: 'Disahkan',
};

export const electionStatusTone: Record<
  ElectionStatus,
  'neutral' | 'primary' | 'success' | 'warning' | 'danger'
> = {
  draft: 'neutral',
  open: 'success',
  closed: 'warning',
  certified: 'primary',
};

export const electionStatusTitle: Record<ElectionStatus, string> = {
  draft: 'Pemilihan belum dibuka',
  open: 'Pemilihan aktif',
  closed: 'Pemilihan ditutup',
  certified: 'Hasil sudah disahkan',
};

export const electionStatusHint: Record<ElectionStatus, string> = {
  draft:
    'Buka pemilihan saat kandidat dan daftar kartu sudah siap. Pemilih belum bisa memulai token.',
  open: 'Pemilih bisa mengirim suara sekarang. Tutup pemilihan jika voting selesai.',
  closed:
    'Vote baru ditolak. Sahkan hasil setelah rekap final, atau buka kembali jika masih perlu perbaikan.',
  certified: 'Hasil final dikunci. Data mentah disimpan 90 hari setelah pengesahan.',
};

export const ELECTION_LIFECYCLE: ElectionStatus[] = ['draft', 'open', 'closed', 'certified'];

export const electionBlockedMessage: Record<Exclude<ElectionStatus, 'open'>, string> = {
  draft: 'Pemilihan belum dibuka.',
  closed: 'Pemilihan sedang ditutup.',
  certified: 'Pemilihan telah selesai dan hasil sudah disahkan.',
};

export function electionStatusOf(election: Election | null | undefined): ElectionStatus {
  return election?.status ?? 'draft';
}

export function isVotingOpen(election: Election | null | undefined): boolean {
  return election?.status === 'open';
}

export function isResultLocked(election: Election | null | undefined): boolean {
  return election?.status === 'certified';
}
