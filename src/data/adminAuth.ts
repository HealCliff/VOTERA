import { supabase } from '@/src/lib/supabase';

import {
  clearAdminSession,
  getActiveAdminSession,
  startAdminSession,
  type AdminSession,
} from './preferences';
import { dataSource } from './repository';

type ProfileRow = {
  user_id: string;
  nama: string;
  role: 'admin' | 'panitia';
  aktif: boolean;
};

export type AdminLoginResult = { ok: true } | { ok: false; message: string };

function roleLabel(role: ProfileRow['role']): string {
  return role === 'admin' ? 'Administrator' : 'Panitia';
}

function authErrorMessage(message: string | undefined): string {
  const value = message?.toLowerCase() ?? '';
  if (value.includes('invalid login credentials')) return 'Email atau sandi salah.';
  if (value.includes('email not confirmed')) {
    return 'Email belum dikonfirmasi. Cek inbox atau minta admin mengaktifkannya.';
  }
  if (value.includes('too many requests') || value.includes('rate limit')) {
    return 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.';
  }
  if (value.includes('network')) return 'Tidak bisa menghubungi server. Periksa koneksi.';
  return message?.trim() || 'Login petugas gagal. Coba lagi.';
}

/**
 * Sesi admin untuk UI. Di mode mock memakai sesi PIN lokal, di mode Supabase
 * memastikan sesi UI masih didampingi sesi Supabase Auth yang valid.
 */
export async function getActiveAdmin(): Promise<AdminSession | null> {
  if (dataSource !== 'supabase') return getActiveAdminSession();

  const local = await getActiveAdminSession();
  const { data } = await supabase.auth.getSession();

  if (!data.session) {
    if (local) await clearAdminSession();
    return null;
  }

  // Sesi Supabase masih ada tetapi sesi UI sudah habis: paksa login ulang.
  if (!local) {
    await supabase.auth.signOut();
    return null;
  }

  return local;
}

export async function signInAdmin(email: string, password: string): Promise<AdminLoginResult> {
  const trimmedEmail = email.trim();
  if (!trimmedEmail || !password) {
    return { ok: false, message: 'Email dan sandi wajib diisi.' };
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: trimmedEmail,
    password,
  });

  if (error || !data.user) {
    return { ok: false, message: authErrorMessage(error?.message) };
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('user_id,nama,role,aktif')
    .eq('user_id', data.user.id)
    .maybeSingle();

  if (profileError) {
    await supabase.auth.signOut();
    return {
      ok: false,
      message: `Profil petugas gagal dibaca: ${profileError.message}`,
    };
  }

  const row = profile as ProfileRow | null;
  if (!row) {
    await supabase.auth.signOut();
    return {
      ok: false,
      message: 'Akun ini belum terdaftar sebagai petugas. Hubungi admin untuk membuat profilnya.',
    };
  }

  if (!row.aktif) {
    await supabase.auth.signOut();
    return { ok: false, message: 'Akun petugas ini dinonaktifkan.' };
  }

  await startAdminSession({
    id: row.user_id,
    nama: row.nama,
    peran: roleLabel(row.role),
  });

  return { ok: true };
}

export async function signOutAdmin(): Promise<void> {
  if (dataSource === 'supabase') {
    await supabase.auth.signOut();
  }
  await clearAdminSession();
}
