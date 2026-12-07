import AsyncStorage from '@react-native-async-storage/async-storage';

import { normalizeUid } from '@/src/utils/format';

export const VOTE_TOKEN_TTL_MS = 60 * 1000;
export const ADMIN_SESSION_TTL_MS = 30 * 60 * 1000;

const TOKEN_KEY = 'votely.token.v1';
const ADMIN_KEY = 'votely.admin.v1';
const PIN_GUARD_KEY = 'votely.pinGuard.v1';

export type PinGuardState = {
  failedAttempts: number;
  lockedUntil: number | null;
};

export type VoteToken = {
  id: string;
  uid: string;
  issuedAt: number;
  expiresAt: number;
  // Token asli dari Edge Function. Hanya ada di mode Supabase.
  serverToken?: string;
};

export type AdminSession = {
  accountId: string;
  nama: string;
  peran: string;
  expiresAt: number;
};

async function readJson(key: string): Promise<unknown> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

export async function getVoteToken(): Promise<VoteToken | null> {
  const parsed = await readJson(TOKEN_KEY);
  if (!parsed || typeof parsed !== 'object') return null;
  const value = parsed as Partial<VoteToken>;
  if (typeof value.uid !== 'string' || typeof value.expiresAt !== 'number') return null;
  const uid = normalizeUid(value.uid);
  if (!uid) return null;
  const issuedAt =
    typeof value.issuedAt === 'number' ? value.issuedAt : value.expiresAt - VOTE_TOKEN_TTL_MS;
  const id = typeof value.id === 'string' && value.id ? value.id : `${uid}:${issuedAt}`;
  const serverToken =
    typeof value.serverToken === 'string' && value.serverToken ? value.serverToken : undefined;
  return {
    id,
    uid,
    issuedAt,
    expiresAt: value.expiresAt,
    ...(serverToken ? { serverToken } : {}),
  };
}

export async function saveVoteToken(token: VoteToken): Promise<void> {
  await AsyncStorage.setItem(TOKEN_KEY, JSON.stringify(token));
}

export async function issueVoteToken(uid: string): Promise<VoteToken> {
  const now = Date.now();
  const normalizedUid = normalizeUid(uid);
  const token: VoteToken = {
    id: `${normalizedUid}:${now}:${Math.random().toString(36).slice(2, 8)}`,
    uid: normalizedUid,
    issuedAt: now,
    expiresAt: now + VOTE_TOKEN_TTL_MS,
  };
  await AsyncStorage.setItem(TOKEN_KEY, JSON.stringify(token));
  return token;
}

export async function clearVoteToken(): Promise<void> {
  await AsyncStorage.removeItem(TOKEN_KEY);
}

export async function getActiveVoteToken(): Promise<VoteToken | null> {
  const token = await getVoteToken();
  if (!token) return null;
  if (token.expiresAt <= Date.now()) {
    await clearVoteToken();
    return null;
  }
  return token;
}

export async function getAdminSession(): Promise<AdminSession | null> {
  const parsed = await readJson(ADMIN_KEY);
  if (!parsed || typeof parsed !== 'object') return null;
  const value = parsed as Partial<AdminSession>;
  if (typeof value.expiresAt !== 'number') return null;
  if (typeof value.accountId !== 'string' || !value.accountId) return null;
  if (typeof value.nama !== 'string' || !value.nama) return null;
  return {
    accountId: value.accountId,
    nama: value.nama,
    peran: typeof value.peran === 'string' ? value.peran : '',
    expiresAt: value.expiresAt,
  };
}

export async function startAdminSession(account: {
  id: string;
  nama: string;
  peran: string;
}): Promise<AdminSession> {
  const session: AdminSession = {
    accountId: account.id,
    nama: account.nama,
    peran: account.peran,
    expiresAt: Date.now() + ADMIN_SESSION_TTL_MS,
  };
  await AsyncStorage.setItem(ADMIN_KEY, JSON.stringify(session));
  return session;
}

export async function clearAdminSession(): Promise<void> {
  await AsyncStorage.removeItem(ADMIN_KEY);
}

export async function getActiveAdminSession(): Promise<AdminSession | null> {
  const session = await getAdminSession();
  if (!session) return null;
  if (session.expiresAt <= Date.now()) {
    await clearAdminSession();
    return null;
  }
  return session;
}

export async function getPinGuardState(): Promise<PinGuardState> {
  const parsed = await readJson(PIN_GUARD_KEY);
  if (!parsed || typeof parsed !== 'object') {
    return { failedAttempts: 0, lockedUntil: null };
  }
  const value = parsed as Partial<PinGuardState>;
  const failedAttempts =
    typeof value.failedAttempts === 'number' && value.failedAttempts >= 0
      ? Math.floor(value.failedAttempts)
      : 0;
  const lockedUntil = typeof value.lockedUntil === 'number' ? value.lockedUntil : null;
  return { failedAttempts, lockedUntil };
}

export async function savePinGuardState(state: PinGuardState): Promise<void> {
  await AsyncStorage.setItem(PIN_GUARD_KEY, JSON.stringify(state));
}

export async function clearPinGuardState(): Promise<void> {
  await AsyncStorage.removeItem(PIN_GUARD_KEY);
}
