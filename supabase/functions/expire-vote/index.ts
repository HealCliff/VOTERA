import { authenticateDevice, serviceClient, sha256Hex } from '../_shared/device.ts';
import { json, preflight, readJson } from '../_shared/http.ts';

type ExpireVoteBody = {
  token?: string;
};

const TOKEN_PATTERN = /^[0-9a-f]{64}$/;

Deno.serve(async (req) => {
  const options = preflight(req);
  if (options) return options;
  if (req.method !== 'POST') return json({ message: 'Gunakan POST.' }, 405);

  const supabase = serviceClient();
  const auth = await authenticateDevice(req, supabase);
  if (!auth.ok) return auth.response;
  const device = auth.device;

  const body = await readJson<ExpireVoteBody>(req);
  const token = (body?.token ?? '').trim().toLowerCase();

  if (!TOKEN_PATTERN.test(token)) {
    return json({ status: 'rejected', message: 'Token tidak valid.' }, 400);
  }

  const tokenHash = await sha256Hex(token);
  const { data, error } = await supabase.rpc('expire_vote_token', {
    p_token_hash: tokenHash,
    p_device_id: device.id,
  });

  if (error) {
    return json({ status: 'rejected', message: 'Token gagal diproses. Coba lagi.' }, 500);
  }

  const result = (data ?? {}) as { ok?: boolean; message?: string };
  if (!result.ok) {
    return json({ status: 'rejected', message: result.message ?? 'Token ditolak.' });
  }

  return json({ status: 'expired' });
});
