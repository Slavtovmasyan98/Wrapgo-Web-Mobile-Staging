import { createClient } from 'npm:@supabase/supabase-js@2';

const supabaseUrl = Deno.env.get('SUPABASE_URL');
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

if (!supabaseUrl || !serviceRoleKey) {
  throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
}

const admin = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  try {
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
    if (!token) return json({ error: 'unauthorized', message: 'Please sign in again.' }, 401);

    const { data: { user }, error: authError } = await admin.auth.getUser(token);
    if (authError || !user) {
      console.error('send_service_visit_auth_failed', authError?.message ?? 'User not found');
      return json({ error: 'unauthorized', message: 'Your session expired. Please sign in again.' }, 401);
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return json({ error: 'invalid_request', message: 'Invalid service visit request.' }, 400);
    }
    const { serviceId, contractId, visitAt } = body as {
      serviceId?: string | number;
      contractId?: string | number | null;
      visitAt?: string;
    };
    if (!serviceId || typeof visitAt !== 'string') {
      return json({ error: 'invalid_request', message: 'Service and visit time are required.' }, 400);
    }
    const when = new Date(visitAt);
    if (Number.isNaN(when.getTime())) {
      return json({ error: 'invalid_request', message: 'The selected visit time is invalid.' }, 400);
    }

    const [{ data: svc, error: serviceError }, { data: driver, error: driverError }] = await Promise.all([
      admin.from('wrap_services').select('bot_token, chatid').eq('id', serviceId).maybeSingle(),
      admin.from('drivers').select('name, phone, carid').eq('userid', user.id).maybeSingle(),
    ]);

    if (serviceError || driverError) {
      console.error('send_service_visit_lookup_failed', {
        service: serviceError?.message ?? null,
        driver: driverError?.message ?? null,
      });
      return json({
        error: 'lookup_failed',
        message: 'Could not load service or driver details. Please try again later.',
      }, 500);
    }
    if (!svc) {
      return json({ error: 'service_not_found', message: 'The selected service could not be found.' }, 404);
    }
    if (!driver) {
      return json({ error: 'driver_not_found', message: 'Your driver profile could not be found.' }, 404);
    }
    if (!svc.bot_token || !svc.chatid) {
      console.error('send_service_visit_service_not_configured', { serviceId });
      return json({
        error: 'service_not_configured',
        message: 'This service is not configured to receive visit messages. Please contact support.',
      }, 503);
    }

    let car: { mark: string | null; model: string | null } | null = null;
    if (driver.carid) {
      const { data, error: carError } = await admin.from('vehicles').select('mark, model')
        .eq('invite_code', driver.carid).maybeSingle();
      if (carError) {
        console.error('send_service_visit_vehicle_lookup_failed', carError.message);
      } else {
        car = data;
      }
    }

    const { error: saveError } = await admin.from('service_visits').insert({
      user_id: user.id,
      service_id: serviceId,
      contract_id: contractId || null,
      visit_at: when.toISOString(),
    });
    if (saveError) {
      console.error('send_service_visit_save_failed', {
        code: saveError.code,
        message: saveError.message,
      });
      return json({
        error: 'save_failed',
        message: 'Could not save the service visit. Please try again later.',
        code: saveError.code,
      }, 500);
    }

    const text = [
      `Vehicle: ${car?.mark ?? '-'} ${car?.model ?? ''}`,
      `Driver: ${driver.name ?? '-'}`,
      `Phone: ${driver.phone ?? '-'}`,
      `Visit: ${when.toLocaleString('en-GB', { timeZone: 'Asia/Yerevan' })}`,
    ].join('\n');

    const tg = await fetch(`https://api.telegram.org/bot${svc.bot_token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: svc.chatid, text }),
      signal: AbortSignal.timeout(10000),
    });
    const tgResult = await tg.json().catch(() => null);
    if (!tg.ok || tgResult?.ok !== true) {
      const description = typeof tgResult?.description === 'string'
        ? tgResult.description
        : 'Telegram rejected the message.';
      console.error('send_service_visit_telegram_failed', {
        status: tg.status,
        description,
      });
      return json({
        error: 'telegram_failed',
        message: `The visit was saved, but Telegram could not send the message: ${description}`,
      }, 502);
    }

    return json({ success: true });
  } catch (error) {
    console.error('send_service_visit_unexpected_error', error);
    return json({
      error: 'internal_error',
      message: 'The service visit could not be sent due to a server error. Please try again later.',
    }, 500);
  }
});
