import { deviceId, deviceSecret } from '@/src/config/device';
import { issueVoteToken, saveVoteToken, type VoteToken } from '@/src/data/preferences';
import { allowSimulate, dataSource, repository } from '@/src/data/repository';
import { supabase } from '@/src/lib/supabase';
import { electionBlockedMessage } from '@/src/utils/election';
import { isValidUid, normalizeUid } from '@/src/utils/format';

export type ReaderActivity = 'idle' | 'reading' | 'accepted' | 'rejected';
export type ReaderState = ReaderActivity | 'offline';

export type TapRejectReason =
  | 'offline'
  | 'network_offline'
  | 'election_not_open'
  | 'unknown_card'
  | 'already_voted'
  | 'busy'
  | 'error';

export type TapResult =
  | { status: 'accepted'; token: VoteToken }
  | { status: 'rejected'; reason: TapRejectReason; message: string };

export interface CardReader {
  readonly deviceId: string;
  readonly supportsSimulation: boolean;
  isOnline(): boolean;
  setSimulatedOffline?(offline: boolean): void;
  subscribeConnection(listener: (online: boolean) => void): () => void;
  subscribeTap(listener: (result: TapResult) => void): () => void;
  processTap(uid: string): Promise<TapResult>;
}

function createMockCardReader(): CardReader {
  let online = true;
  let busy = false;
  const connectionListeners = new Set<(online: boolean) => void>();
  const tapListeners = new Set<(result: TapResult) => void>();

  function emitConnection(): void {
    for (const listener of connectionListeners) {
      try {
        listener(online);
      } catch {
        // Listener error must not break remaining subscribers.
      }
    }
  }

  function emitTap(result: TapResult): void {
    for (const listener of tapListeners) {
      try {
        listener(result);
      } catch {
        // Listener error must not break remaining subscribers.
      }
    }
  }

  return {
    deviceId,
    supportsSimulation: allowSimulate,

    isOnline() {
      return online;
    },

    setSimulatedOffline(offline: boolean) {
      if (online === !offline) return;
      online = !offline;
      emitConnection();
    },

    subscribeConnection(listener: (isConnected: boolean) => void) {
      connectionListeners.add(listener);
      return () => {
        connectionListeners.delete(listener);
      };
    },

    subscribeTap(listener: (result: TapResult) => void) {
      tapListeners.add(listener);
      return () => {
        tapListeners.delete(listener);
      };
    },

    async processTap(rawUid: string): Promise<TapResult> {
      if (!online) {
        const result: TapResult = {
          status: 'rejected',
          reason: 'offline',
          message: 'Reader tidak terhubung. Panggil petugas.',
        };
        emitTap(result);
        return result;
      }

      if (busy) {
        return {
          status: 'rejected',
          reason: 'busy',
          message: 'Kartu sedang dibaca.',
        };
      }

      busy = true;
      try {
        const election = await repository.getElection();
        if (election.status !== 'open') {
          const result: TapResult = {
            status: 'rejected',
            reason: 'election_not_open',
            message: electionBlockedMessage[election.status],
          };
          emitTap(result);
          return result;
        }

        const uid = normalizeUid(rawUid);
        if (!uid) {
          const result: TapResult = {
            status: 'rejected',
            reason: 'unknown_card',
            message: 'Kartu belum terdaftar sebagai pemilih.',
          };
          emitTap(result);
          return result;
        }

        await repository.simulateTap(uid);
        const voter = await repository.getVoter(uid);
        if (!voter) {
          const result: TapResult = {
            status: 'rejected',
            reason: 'unknown_card',
            message: 'Kartu belum terdaftar sebagai pemilih.',
          };
          emitTap(result);
          return result;
        }

        if (voter.sudahVote) {
          const result: TapResult = {
            status: 'rejected',
            reason: 'already_voted',
            message: 'Kartu ini sudah dipakai untuk memilih.',
          };
          emitTap(result);
          return result;
        }

        const token = await issueVoteToken(voter.uid);
        const result: TapResult = { status: 'accepted', token };
        emitTap(result);
        return result;
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Kartu gagal dibaca. Coba lagi.';
        const isUnknown = message.toLowerCase().includes('belum terdaftar');
        const result: TapResult = {
          status: 'rejected',
          reason: isUnknown ? 'unknown_card' : 'error',
          message,
        };
        emitTap(result);
        return result;
      } finally {
        busy = false;
      }
    },
  };
}

function createSupabaseCardReader(): CardReader {
  const tapListeners = new Set<(result: TapResult) => void>();
  let busy = false;

  function emitTap(result: TapResult): TapResult {
    for (const listener of tapListeners) {
      try {
        listener(result);
      } catch {
        // Listener error must not break remaining subscribers.
      }
    }
    return result;
  }

  function reject(reason: TapRejectReason, message: string): TapResult {
    return emitTap({ status: 'rejected', reason, message });
  }

  return {
    deviceId,
    supportsSimulation: allowSimulate,
    isOnline: () => true,
    subscribeConnection: () => () => {},

    subscribeTap(listener: (result: TapResult) => void) {
      tapListeners.add(listener);
      return () => {
        tapListeners.delete(listener);
      };
    },

    async processTap(rawUid: string): Promise<TapResult> {
      if (busy) {
        return { status: 'rejected', reason: 'busy', message: 'Kartu sedang dibaca.' };
      }
      if (!deviceSecret) {
        return reject('error', 'Kunci perangkat belum diatur. Panggil petugas.');
      }

      const uid = normalizeUid(rawUid);
      if (!isValidUid(uid)) {
        return reject('unknown_card', 'Kartu belum terdaftar sebagai pemilih.');
      }

      busy = true;
      try {
        const nonce = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
        const { data, error } = await supabase.functions.invoke('card-tap', {
          body: { uid, ts: Math.floor(Date.now() / 1000), nonce },
          headers: { 'x-device-id': deviceId, 'x-device-secret': deviceSecret },
        });

        if (error) {
          const context = (error as { context?: { json?: () => Promise<unknown> } }).context;
          let message = 'Tap gagal diproses. Panggil petugas.';
          if (context?.json) {
            try {
              const body = (await context.json()) as { message?: string };
              if (body?.message) message = body.message;
            } catch {
              // Body error tidak selalu bisa dibaca.
            }
          }
          return reject('error', message);
        }

        const payload = (data ?? {}) as {
          status?: string;
          reason?: string;
          message?: string;
          token?: string;
          expiresAt?: string;
          ttlSeconds?: number;
        };

        if (payload.status !== 'accepted' || !payload.token) {
          const reason: TapRejectReason =
            payload.reason === 'unknown_card'
              ? 'unknown_card'
              : payload.reason === 'already_voted'
                ? 'already_voted'
                : payload.reason === 'election_closed'
                  ? 'election_not_open'
                  : 'error';
          return reject(reason, payload.message ?? 'Tap ditolak. Panggil petugas.');
        }

        const now = Date.now();
        const token: VoteToken = {
          id: payload.token.slice(0, 16),
          uid,
          issuedAt: now,
          expiresAt:
            (payload.expiresAt ? Date.parse(payload.expiresAt) : Number.NaN) ||
            now + (payload.ttlSeconds ?? 60) * 1000,
          serverToken: payload.token,
        };
        await saveVoteToken(token);
        return emitTap({ status: 'accepted', token });
      } catch (tapError) {
        return reject(
          'error',
          tapError instanceof Error ? tapError.message : 'Tap gagal diproses. Coba lagi.',
        );
      } finally {
        busy = false;
      }
    },
  };
}

export const cardReader: CardReader =
  dataSource === 'supabase' ? createSupabaseCardReader() : createMockCardReader();
