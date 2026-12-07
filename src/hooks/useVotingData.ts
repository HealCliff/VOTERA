import { useMemo, useSyncExternalStore } from 'react';

import { repository } from '@/src/data/repository';
import type {
  Candidate,
  Election,
  InvalidVote,
  Stats,
  Voter,
  Vote,
} from '@/src/data/types';
import { buildStats } from '@/src/utils/stats';

export type VotingSnapshot = {
  voters: Voter[];
  candidates: Candidate[];
  votes: Vote[];
  invalidVotes: InvalidVote[];
  election: Election | null;
  stats: Stats | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
};

export type VotingData = VotingSnapshot & {
  refresh: () => Promise<void>;
};

const initialState: VotingSnapshot = {
  voters: [],
  candidates: [],
  votes: [],
  invalidVotes: [],
  election: null,
  stats: null,
  loading: true,
  refreshing: false,
  error: null,
};

let state: VotingSnapshot = initialState;
const consumers = new Set<() => void>();
let repositoryUnsubscribe: (() => void) | null = null;
let inFlight: Promise<void> | null = null;

function messageFrom(error: unknown): string {
  return error instanceof Error ? error.message : 'Data gagal dimuat.';
}

function emit(): void {
  for (const listener of consumers) listener();
}

function setState(patch: Partial<VotingSnapshot>): void {
  state = { ...state, ...patch };
  emit();
}

async function load(mode: 'initial' | 'refresh' | 'silent'): Promise<void> {
  if (mode === 'refresh') setState({ refreshing: true });
  if (mode === 'initial') setState({ loading: true });

  const run = (async () => {
    try {
      const [voters, candidates, votes, invalidVotes, election, stats] = await Promise.all([
        repository.getVoters(),
        repository.getCandidates(),
        repository.getVotes(),
        repository.getInvalidVotes(),
        repository.getElection(),
        repository.getStats ? repository.getStats() : Promise.resolve(null),
      ]);
      setState({
        voters,
        candidates,
        votes,
        invalidVotes,
        election,
        stats,
        loading: false,
        refreshing: false,
        error: null,
      });
    } catch (error) {
      setState({ loading: false, refreshing: false, error: messageFrom(error) });
    }
  })();

  inFlight = run;
  try {
    await run;
  } finally {
    if (inFlight === run) inFlight = null;
  }
}

function start(): void {
  if (repositoryUnsubscribe) return;
  repositoryUnsubscribe = repository.subscribe(() => {
    void load('silent');
  });
  void load('initial');
}

function stop(): void {
  if (repositoryUnsubscribe) {
    repositoryUnsubscribe();
    repositoryUnsubscribe = null;
  }
}

function subscribe(listener: () => void): () => void {
  consumers.add(listener);
  start();
  return () => {
    consumers.delete(listener);
    if (consumers.size === 0) stop();
  };
}

function getSnapshot(): VotingSnapshot {
  return state;
}

export function refreshVotingData(): Promise<void> {
  if (inFlight) {
    return inFlight.then(() => load('refresh'));
  }
  return load('refresh');
}

export function useVotingData(): VotingData {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  return useMemo(() => ({ ...snapshot, refresh: refreshVotingData }), [snapshot]);
}

export function useVoters(): Voter[] {
  return useVotingData().voters;
}

export function useCandidates(): Candidate[] {
  return useVotingData().candidates;
}

export function useVotes(): Vote[] {
  return useVotingData().votes;
}

export function useInvalidVotes(): InvalidVote[] {
  return useVotingData().invalidVotes;
}

export function useElection(): Election | null {
  return useVotingData().election;
}

export function useStats(): Stats {
  const { voters, candidates, votes, invalidVotes, stats } = useVotingData();
  return useMemo(
    () => stats ?? buildStats(voters, candidates, votes, invalidVotes),
    [stats, voters, candidates, votes, invalidVotes],
  );
}
