import { createClient, type SupabaseClient, type User } from 'npm:@supabase/supabase-js@2.49.1';
import { jsonResponse } from './cors.ts';

export type AdminRole = 'admin' | 'super_admin';

export interface VerifiedAdminContext {
  user: User;
  role: AdminRole;
  isSuperAdmin: boolean;
  supabaseAdmin: SupabaseClient;
}

const FORBIDDEN_LOG_KEYS = [
  'password',
  'token',
  'secret',
  'p256dh',
  'auth',
  'private_key',
  'service_role',
  'authorization',
];

function sanitizeDetails(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map(sanitizeDetails);
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      const lower = key.toLowerCase();
      if (FORBIDDEN_LOG_KEYS.some((forbidden) => lower.includes(forbidden))) {
        continue;
      }
      out[key] = sanitizeDetails(val);
    }
    return out;
  }
  return value;
}

/**
 * Verifies caller JWT, confirms active non-suspended profile, and verifies admin/super_admin role.
 */
export async function requireAdminCaller(
  req: Request,
): Promise<{ ok: true; ctx: VerifiedAdminContext } | { ok: false; response: Response }> {
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const authHeader = req.headers.get('authorization');

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return {
      ok: false,
      response: jsonResponse({ error: 'إعدادات الخادم غير مكتملة.' }, 500),
    };
  }

  if (!authHeader) {
    return {
      ok: false,
      response: jsonResponse({ error: 'مصادقة غير متوفرة.' }, 401),
    };
  }

  const supabaseUser = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const {
    data: { user },
    error: authError,
  } = await supabaseUser.auth.getUser();

  if (authError || !user) {
    return {
      ok: false,
      response: jsonResponse({ error: 'جلسة غير صالحة أو منتهية.' }, 401),
    };
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const [{ data: roleRow }, { data: profileRow }] = await Promise.all([
    supabaseAdmin
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .maybeSingle<{ role: string }>(),
    supabaseAdmin
      .from('profiles')
      .select('account_status')
      .eq('id', user.id)
      .maybeSingle<{ account_status: string }>(),
  ]);

  if (profileRow?.account_status === 'suspended') {
    return {
      ok: false,
      response: jsonResponse({ error: 'حسابك موقوف ولا يمكنه الوصول للوحة الإدارة.' }, 403),
    };
  }

  const role = roleRow?.role;
  if (role !== 'admin' && role !== 'super_admin') {
    return {
      ok: false,
      response: jsonResponse({ error: 'ليس لديك صلاحية الوصول إلى لوحة الإدارة.' }, 403),
    };
  }

  return {
    ok: true,
    ctx: {
      user,
      role,
      isSuperAdmin: role === 'super_admin',
      supabaseAdmin,
    },
  };
}

export async function writeAuditLog(
  supabaseAdmin: SupabaseClient,
  actorUserId: string,
  action: string,
  targetType: string,
  targetId: string | null,
  details: Record<string, unknown> = {},
): Promise<void> {
  await supabaseAdmin.from('admin_audit_logs').insert({
    actor_user_id: actorUserId,
    action,
    target_type: targetType,
    target_id: targetId,
    details: sanitizeDetails(details),
  });
}
