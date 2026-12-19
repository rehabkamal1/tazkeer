import { createClient } from 'npm:@supabase/supabase-js@2.49.1';
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const authHeader = req.headers.get('authorization');

  if (!supabaseUrl || !anonKey) {
    return jsonResponse({ error: 'Server environment is misconfigured.' }, 500);
  }

  if (!authHeader) {
    return jsonResponse({ error: 'Missing Authorization header' }, 401);
  }

  let body: { lectureId?: string; minutes?: number };
  try {
    body = (await req.json()) as { lectureId?: string; minutes?: number };
  } catch {
    return jsonResponse({ error: 'Invalid JSON payload' }, 400);
  }

  if (!body.lectureId || typeof body.lectureId !== 'string') {
    return jsonResponse({ error: 'lectureId is required' }, 400);
  }

  const minutes = Math.min(60, Math.max(1, Math.round(Number(body.minutes ?? 10))));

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

  const { data, error } = await supabaseUser.rpc('snooze_lecture_reminder', {
    p_lecture_id: body.lectureId,
    p_snooze_minutes: minutes,
  });

  if (error) {
    return jsonResponse({ error: error.message }, 400);
  }

  return jsonResponse({ ok: true, job: data });
});
