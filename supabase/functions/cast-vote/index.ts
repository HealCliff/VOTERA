import { authenticateDevice, serviceClient, sha256Hex, touchDevice } from '../_shared/device.ts';
import { json, preflight, readJson } from '../_shared/http.ts';

type CastVoteBody = {
  token?: string;
  candidate_id?: string;
};

const TOKEN_PATTERN = /^[0-9a-f]{64}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  const options = preflight(req);
  if (options) return options;
  if (req.method !== 'POST') return json({ message: 'Gunakan POST.' }, 405);

  const supabase = serviceClient();
  const auth = await authenticateDevice(req, supabase);
  if (!auth.ok) return auth.response;
  const device = auth.device;

  const body = await readJson<CastVoteBody>(req);
  const token = (body?.token ?? '').trim().toLowerCase();
  const candidateId = (body?.candidate_id ?? '').trim();

  if (!TOKEN_PATTERN.test(token) || !UUID_PATTERN.test(candidateId)) {
    return json(
      { status: 'rejected', message: 'Token atau kandidat tidak valid.' },
      400,
    );
  }

  const tokenHash = await sha256Hex(token);
  const { data, error } = await supabase.rpc('cast_vote', {
    p_token_hash: tokenHash,
    p_device_id: device.id,
    p_candidate_id: candidateId,
  });

  if (error) {
    return json({ status: 'rejected', message: 'Vote gagal diproses. Coba lagi.' }, 500);
  }

  const result = (data ?? {}) as {
    ok?: boolean;
    message?: string;
    nomor_urut?: number;
    waktu?: string;
  };

  if (!result.ok) {
    return json({ status: 'rejected', message: result.message ?? 'Vote ditolak.' });
  }

  await touchDevice(supabase, device.id);

  return json({
    status: 'accepted',
    nomorUrut: result.nomor_urut ?? null,
    waktu: result.waktu ?? new Date().toISOString(),
  });
});
