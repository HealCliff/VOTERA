import { authenticateDevice, serviceClient, touchDevice } from '../_shared/device.ts';
import { json, preflight } from '../_shared/http.ts';

Deno.serve(async (req) => {
  const options = preflight(req);
  if (options) return options;

  const supabase = serviceClient();
  const auth = await authenticateDevice(req, supabase);
  if (!auth.ok) return auth.response;
  const device = auth.device;

  const [eventsResult, activeTokensResult, electionResult] = await Promise.all([
    supabase
      .from('scan_events')
      .select('uid,status,reason,received_at')
      .eq('device_id', device.id)
      .order('received_at', { ascending: false })
      .limit(5),
    supabase
      .from('vote_tokens')
      .select('id', { count: 'exact', head: true })
      .eq('device_id', device.id)
      .is('used_at', null)
      .gt('expires_at', new Date().toISOString()),
    supabase
      .from('elections')
      .select('id,nama,status')
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle(),
  ]);

  await touchDevice(supabase, device.id);

  return json({
    status: 'ok',
    device: { id: device.id, label: device.label },
    activeTokens: activeTokensResult.count ?? 0,
    election: electionResult.data ?? null,
    latest: eventsResult.data ?? [],
  });
});
