import { createClient } from 'npm:@supabase/supabase-js@2.49.1';
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import {
  sendWebPush,
  type PushPayload,
  type StoredPushSubscription,
} from '../_shared/webpush.ts';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const authHeader = req.headers.get('authorization');

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return jsonResponse({ error: 'Server environment is misconfigured.' }, 500);
  }

  if (!authHeader) {
    return jsonResponse({ error: 'Missing Authorization header' }, 401);
  }

  // Verify authenticated identity using caller JWT (never trust client-provided user_id)
  const supabaseUser = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const {
    data: { user },
    error: authError,
  } = await supabaseUser.auth.getUser();

  if (authError || !user) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: subscriptions, error: subError } = await supabaseAdmin
    .from('push_subscriptions')
    .select('id, user_id, endpoint, p256dh, auth, device_name')
    .eq('user_id', user.id)
    .eq('is_active', true);

  if (subError) {
    return jsonResponse({ error: 'Failed to load push subscriptions' }, 500);
  }

  const activeSubs = (subscriptions ?? []) as StoredPushSubscription[];

  const title = 'إشعار تجريبي من تذكير 🔔';
  const body = 'تم تفعيل الإشعارات بنجاح! ستصلك تنبيهات محاضراتك في موعدها.';

  const payload: PushPayload = {
    title,
    body,
    icon: '/icons/icon-192x192.png',
    badge: '/icons/icon-192x192.png',
    tag: `tazkeer-test-${Date.now()}`,
    data: {
      url: '/notifications',
      reminderType: 'test',
    },
  };

  let sentCount = 0;
  let removedExpired = 0;
  const failures: string[] = [];

  for (const sub of activeSubs) {
    const res = await sendWebPush(sub, payload);
    if (res.ok) {
      sentCount += 1;
      await supabaseAdmin
        .from('push_subscriptions')
        .update({ last_used_at: new Date().toISOString() })
        .eq('id', sub.id);
    } else if (res.permanent) {
      await supabaseAdmin.from('push_subscriptions').delete().eq('id', sub.id);
      removedExpired += 1;
    } else {
      failures.push(res.error);
    }
  }

  // Record in Notification Center so the user sees instant feedback
  await supabaseAdmin.from('user_notifications').insert({
    user_id: user.id,
    title,
    body,
    reminder_type: 'test',
    action_url: '/notifications',
  });

  return jsonResponse({
    ok: true,
    devicesAttempted: activeSubs.length,
    sentCount,
    removedExpired,
    failures,
  });
});
