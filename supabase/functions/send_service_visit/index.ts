import { createClient } from 'npm:@supabase/supabase-js@2';

const admin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: { user } } = await admin.auth.getUser(token);
  if (!user) return json({ error: 'unauthorized' }, 401);

  const { serviceId, contractId, visitAt } = await req.json().catch(() => ({}));
  const when = new Date(visitAt);
  if (!serviceId || Number.isNaN(when.getTime()) || when.getTime() < Date.now()) {
    return json({ error: 'invalid_request' }, 400);
  }

  const [{ data: svc }, { data: driver }] = await Promise.all([
    admin.from('wrap_services').select('bot_token, chatid').eq('id', serviceId).single(),
    admin.from('drivers').select('name, phone, carid').eq('userid', user.id).single(),
  ]);
  if (!svc?.bot_token || !driver) return json({ error: 'not_found' }, 404);

  const { data: car } = await admin.from('vehicles').select('mark, model')
    .eq('invite_code', driver.carid).maybeSingle();

  const { error } = await admin.from('service_visits').insert({
    user_id: user.id,
    service_id: serviceId,
    contract_id: contractId ?? null,
    visit_at: when.toISOString(),
  });
  if (error) return json({ error: 'save_failed' }, 500);

  const text = [
    `Vehicle: ${car?.mark ?? '-'} ${car?.model ?? ''}`,
    `Driver: ${driver.name}`,
    `Phone: ${driver.phone ?? '-'}`,
    `Visit: ${when.toLocaleString('en-GB', { timeZone: 'Asia/Yerevan' })}`,
  ].join('\n');

  const tg = await fetch(`https://api.telegram.org/bot${svc.bot_token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: svc.chatid, text }),
  });

  return tg.ok
    ? json({ success: true })
    : json({ error: 'telegram_failed' }, 502);
});
