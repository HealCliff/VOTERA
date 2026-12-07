import type { Candidate, InvalidVote, Stats, Voter, Vote } from '@/src/data/types';
import { percentage } from '@/src/utils/format';

export function buildStats(
  voters: Voter[],
  candidates: Candidate[],
  votes: Vote[],
  invalidVotes: InvalidVote[] = [],
): Stats {
  const suaraPerKandidat = new Map<string, number>();
  for (const vote of votes) {
    suaraPerKandidat.set(vote.candidateId, (suaraPerKandidat.get(vote.candidateId) ?? 0) + 1);
  }

  const totalSuara = votes.length;
  const suaraTidakSah = invalidVotes.length;
  const totalBallot = totalSuara + suaraTidakSah;
  const totalPemilih = voters.length;
  const sudahVote = voters.filter((voter) => voter.sudahVote).length;

  const hasil = candidates
    .map((candidate) => {
      const suara = suaraPerKandidat.get(candidate.id) ?? 0;
      return {
        ...candidate,
        suara,
        persentase: percentage(suara, totalBallot),
        peringkat: 0,
      };
    })
    .sort((a, b) => b.suara - a.suara || a.nomorUrut - b.nomorUrut)
    .map((candidate, index) => ({ ...candidate, peringkat: index + 1 }));

  const teratas = hasil.length > 0 && hasil[0].suara > 0 ? hasil[0] : null;

  return {
    totalSuara,
    totalBallot,
    suaraTidakSah,
    persentaseTidakSah: percentage(suaraTidakSah, totalBallot),
    totalPemilih,
    sudahVote,
    belumVote: Math.max(totalPemilih - sudahVote, 0),
    partisipasi: percentage(sudahVote, totalPemilih),
    hasil,
    teratas,
  };
}
