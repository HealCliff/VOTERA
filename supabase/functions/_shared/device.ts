// Supabase Edge Runtime mendukung specifier npm: langsung tanpa deno.json.
// deno-lint-ignore no-import-prefix
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

import { json } from './http.ts';

export type KioskDevice = {
  id: string;
  label: string;
  secret_hash: string;
  aktif: boolean;
};

export type DeviceAuth =
  | { ok: true; device: KioskDevice }
  | { ok: false; response: Response };

export function serviceClient(): SupabaseClient {
  return createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

export function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let index = 0; index < a.length; index += 1) {
    diff |= a.charCodeAt(index) ^ b.charCodeAt(index);
  }
  return diff === 0;
}

/**
 * Perangkat membuktikan identitasnya dengan device secret lewat header.
 * Server hanya menyimpan SHA-256 dari secret, jadi secret asli tidak pernah
 * tersimpan di database. Wajib dipakai lewat HTTPS.
 */
export async function authenticateDevice(
  req: Request,
  supabase: SupabaseClient,
): Promise<DeviceAuth> {
  const deviceId = req.headers.get('x-device-id')?.trim() ?? '';
  const secret = req.headers.get('x-device-secret')?.trim() ?? '';

  if (!deviceId || !secret) {
    return {
      ok: false,
      response: json(
        { status: 'rejected', reason: 'bad_secret', message: 'Perangkat tidak terautentikasi.' },
        401,
      ),
    };
  }

  const { data, error } = await supabase
    .from('kiosk_devices')
    .select('id,label,secret_hash,aktif')
    .eq('id', deviceId)
    .maybeSingle();

  if (error) {
    return {
      ok: false,
      response: json({ message: 'Gagal memeriksa perangkat.' }, 500),
    };
  }

  const device = data as KioskDevice | null;
  if (!device || !device.aktif) {
    return {
      ok: false,
      response: json(
        { status: 'rejected', reason: 'device_disabled', message: 'Perangkat tidak aktif.' },
        403,
      ),
    };
  }

  const hash = await sha256Hex(secret);
  if (!timingSafeEqual(hash, device.secret_hash)) {
    return {
      ok: false,
      response: json(
        { status: 'rejected', reason: 'bad_secret', message: 'Kunci perangkat salah.' },
        401,
      ),
    };
  }

  return { ok: true, device };
}

export async function touchDevice(
  supabase: SupabaseClient,
  deviceId: string,
): Promise<void> {
  await supabase
    .from('kiosk_devices')
    .update({ last_seen_at: new Date().toISOString() })
    .eq('id', deviceId);
}
