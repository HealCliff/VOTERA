import { authenticateDevice, randomToken, serviceClient, sha256Hex, touchDevice } from '../_shared/device.ts';
import { json, preflight, readJson } from '../_shared/http.ts';

const TOKEN_TTL_SECONDS = 60;
const CLOCK_SKEW_SECONDS = 30;

type CardTapBody = {
  uid?: string;
  ts?: number;
  nonce?: string;
};

Deno.serve(async (req) => {
  const options = preflight(req);
  if (options) return options;
  if (req.method !== 'POST') return json({ message: 'Gunakan POST.' }, 405);

  const supabase = serviceClient();
  const auth = await authenticateDevice(req, supabase);
  if (!auth.ok) return auth.response;
  const device = auth.device;

  const body = await readJson<CardTapBody>(req);
  if (!body) {
    return json(
      { status: 'rejected', reason: 'bad_request', message: 'Body tidak valid.' },
      400,
    );
  }

  const uid = (body.uid ?? '').replace(/[\s-]/g, '').toUpperCase();
  const nonce = (body.nonce ?? '').trim();
  const ts = Number(body.ts);
  const nowSeconds = Math.floor(Date.now() / 1000);

  if (!/^[0-9A-F]{4,32}$/.test(uid) || !nonce || !Number.isFinite(ts)) {
    return json(
      {
        status: 'rejected',
        reason: 'bad_request',
        message: 'UID, timestamp, atau nonce tidak valid.',
      },
      400,
    );
  }

  if (Math.abs(nowSeconds - ts) > CLOCK_SKEW_SECONDS) {
    return json(
      { status: 'rejected', reason: 'replay', message: 'Tap kedaluwarsa. Coba lagi.' },
      409,
    );
  }

  // Nonce unik per perangkat mencegah request yang sama diputar ulang.
  const { data: event, error: eventError } = await supabase
    .from('scan_events')
    .insert({ uid, device_id: device.id, nonce, status: 'rejected', reason: 'processing' })
    .select('id')
    .single();

  if (eventError) {
    if (eventError.code === '23505') {
      return json(
        { status: 'rejected', reason: 'replay', message: 'Tap ini sudah diproses.' },
        409,
      );
    }
    return json({ message: 'Gagal mencatat tap.' }, 500);
  }

  const eventId = (event as { id: number }).id;

  async function reject(reason: string, message: string, status = 200): Promise<Response> {
    await supabase.from('scan_events').update({ status: 'rejected', reason }).eq('id', eventId);
    return json({ status: 'rejected', reason, message }, status);
  }

  const { data: election } = await supabase
    .from('elections')
    .select('id,status')
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (!election) return reject('election_closed', 'Pemilihan belum tersedia.');
  if (election.status !== 'open') return reject('election_closed', 'Pemilihan sedang tidak dibuka.');

  const { data: voter } = await supabase
    .from('voters')
    .select('uid,aktif,sudah_vote')
    .eq('uid', uid)
    .maybeSingle();

  if (!voter || !voter.aktif) {
    return reject('unknown_card', 'Kartu belum terdaftar sebagai pemilih.');
  }
  if (voter.sudah_vote) {
    return reject('already_voted', 'Kartu ini sudah dipakai untuk memilih.');
  }

  const { data: activeToken } = await supabase
    .from('vote_tokens')
    .select('id')
    .eq('voter_uid', uid)
    .eq('election_id', election.id)
    .is('used_at', null)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();

  if (activeToken) {
    return reject(
      'token_active',
      'Token vote untuk kartu ini masih aktif. Tunggu sebentar lalu tap ulang.',
    );
  }

  const token = randomToken();
  const tokenHash = await sha256Hex(token);
  const expiresAt = new Date(Date.now() + TOKEN_TTL_SECONDS * 1000).toISOString();

  const { error: tokenError } = await supabase.from('vote_tokens').insert({
    token_hash: tokenHash,
    voter_uid: uid,
    election_id: election.id,
    device_id: device.id,
    expires_at: expiresAt,
  });

  if (tokenError) {
    return reject('error', 'Token vote gagal dibuat. Panggil petugas.');
  }

  await Promise.all([
    supabase.from('scan_events').update({ status: 'accepted', reason: null }).eq('id', eventId),
    touchDevice(supabase, device.id),
  ]);

  return json({
    status: 'accepted',
    token,
    expiresAt,
    ttlSeconds: TOKEN_TTL_SECONDS,
  });
});
