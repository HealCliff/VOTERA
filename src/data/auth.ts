import {
  clearPinGuardState,
  getPinGuardState,
  savePinGuardState,
} from '@/src/data/preferences';

export const MAX_PIN_ATTEMPTS = 5;
export const PIN_LOCKOUT_MS = 60 * 1000;

export type AdminAccount = {
  id: string;
  nama: string;
  peran: string;
};

type AdminCredential = AdminAccount & { pin: string };

export type AdminAuthResult =
  | { ok: true; account: AdminAccount }
  | { ok: false; message: string };

export type AdminPinVerificationResult =
  | { ok: true; account: AdminAccount }
  | {
      ok: false;
      message: string;
      remainingAttempts: number;
      lockedUntil: number | null;
    };

function readPin(raw: string | undefined, fallback: string): string {
  const value = typeof raw === 'string' ? raw.trim() : '';
  return /^\d{4,8}$/.test(value) ? value : fallback;
}

const credentials: AdminCredential[] = [
  {
    id: 'admin-1',
    nama: 'Rani Puspita',
    peran: 'Koordinator pemilihan',
    pin: readPin(process.env.EXPO_PUBLIC_ADMIN_PIN_1, '2026'),
  },
  {
    id: 'admin-2',
    nama: 'Sinta Maharani',
    peran: 'Petugas data',
    pin: readPin(process.env.EXPO_PUBLIC_ADMIN_PIN_2, '2027'),
  },
];

export const adminAccounts: AdminAccount[] = credentials.map(({ id, nama, peran }) => ({
  id,
  nama,
  peran,
}));

export const demoAdminPins = credentials.map(({ nama, pin }) => ({ nama, pin }));

export function authenticateAdmin(accountId: string, pin: string): AdminAuthResult {
  const credential = credentials.find((account) => account.id === accountId);
  if (!credential) return { ok: false, message: 'Pilih akun petugas.' };

  const value = pin.trim();
  if (!/^\d{4,8}$/.test(value)) {
    return { ok: false, message: 'PIN petugas harus 4-8 angka.' };
  }
  if (value !== credential.pin) {
    return { ok: false, message: 'PIN petugas salah.' };
  }

  return {
    ok: true,
    account: { id: credential.id, nama: credential.nama, peran: credential.peran },
  };
}

export async function getPinLockoutUntil(): Promise<number | null> {
  const state = await getPinGuardState();
  if (!state.lockedUntil) return null;
  if (state.lockedUntil <= Date.now()) {
    await clearPinGuardState();
    return null;
  }
  return state.lockedUntil;
}

export async function verifyAdminPin(
  accountId: string,
  pin: string,
): Promise<AdminPinVerificationResult> {
  const now = Date.now();
  let state = await getPinGuardState();

  if (state.lockedUntil && state.lockedUntil > now) {
    const seconds = Math.max(1, Math.ceil((state.lockedUntil - now) / 1000));
    return {
      ok: false,
      message: `Terlalu banyak percobaan PIN salah. Tunggu ${seconds} detik lagi.`,
      remainingAttempts: 0,
      lockedUntil: state.lockedUntil,
    };
  }

  if (state.lockedUntil && state.lockedUntil <= now) {
    state = { failedAttempts: 0, lockedUntil: null };
    await clearPinGuardState();
  }

  const remainingBefore = Math.max(1, MAX_PIN_ATTEMPTS - state.failedAttempts);
  const credential = credentials.find((account) => account.id === accountId);
  if (!credential) {
    return {
      ok: false,
      message: 'Pilih akun petugas.',
      remainingAttempts: remainingBefore,
      lockedUntil: null,
    };
  }

  const value = pin.trim();
  if (!/^\d{4,8}$/.test(value)) {
    return {
      ok: false,
      message: 'PIN petugas harus 4-8 angka.',
      remainingAttempts: remainingBefore,
      lockedUntil: null,
    };
  }

  if (value !== credential.pin) {
    const nextFailed = state.failedAttempts + 1;
    if (nextFailed >= MAX_PIN_ATTEMPTS) {
      const lockedUntil = now + PIN_LOCKOUT_MS;
      await savePinGuardState({ failedAttempts: nextFailed, lockedUntil });
      return {
        ok: false,
        message: `Terlalu banyak percobaan PIN salah. Mode petugas dikunci ${PIN_LOCKOUT_MS / 1000} detik.`,
        remainingAttempts: 0,
        lockedUntil,
      };
    }

    const remainingAttempts = MAX_PIN_ATTEMPTS - nextFailed;
    await savePinGuardState({ failedAttempts: nextFailed, lockedUntil: null });
    return {
      ok: false,
      message: `PIN petugas salah. Sisa percobaan: ${remainingAttempts} kali.`,
      remainingAttempts,
      lockedUntil: null,
    };
  }

  await clearPinGuardState();
  return {
    ok: true,
    account: { id: credential.id, nama: credential.nama, peran: credential.peran },
  };
}
