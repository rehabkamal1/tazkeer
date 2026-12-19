import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { requireAdminCaller, writeAuditLog } from '../_shared/adminAuth.ts';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const verified = await requireAdminCaller(req);
  if (!verified.ok) return verified.response;

  const { user: caller, isSuperAdmin, supabaseAdmin } = verified.ctx;

  let body: { action?: string; payload?: Record<string, unknown> };
  try {
    body = (await req.json()) as { action?: string; payload?: Record<string, unknown> };
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400);
  }

  const action = body.action;
  const payload = body.payload ?? {};

  try {
    // -------------------------------------------------------------------------
    // 1. SUSPEND USER (Auth ban + profile status + cancel pending notifications)
    // -------------------------------------------------------------------------
    if (action === 'suspend_user') {
      const targetUserId = String(payload.userId ?? '');
      const reason = String(payload.reason ?? '').trim();

      if (!targetUserId) return jsonResponse({ error: 'معرّف المستخدم مطلوب.' }, 400);
      if (reason.length < 3) {
        return jsonResponse({ error: 'يرجى كتابة سبب واضح لإيقاف الحساب (3 أحرف على الأقل).' }, 400);
      }
      if (targetUserId === caller.id) {
        return jsonResponse({ error: 'لا يمكنك إيقاف حسابك الشخصي.' }, 400);
      }

      const { data: targetRoleRow } = await supabaseAdmin
        .from('user_roles')
        .select('role')
        .eq('user_id', targetUserId)
        .maybeSingle<{ role: string }>();

      const targetRole = targetRoleRow?.role || 'user';

      if (targetRole === 'super_admin') {
        return jsonResponse({ error: 'لا يمكن إيقاف حساب مدير عام (Super Admin).' }, 403);
      }
      if (targetRole === 'admin' && !isSuperAdmin) {
        return jsonResponse(
          { error: 'فقط المدير العام (Super Admin) يمكنه إيقاف حساب مشرف آخر.' },
          403,
        );
      }

      // Ban at Supabase Auth level so new sessions/refreshes are rejected server-side
      const { error: authBanError } = await supabaseAdmin.auth.admin.updateUserById(
        targetUserId,
        { ban_duration: '876000h' },
      );
      if (authBanError) {
        return jsonResponse({ error: authBanError.message }, 500);
      }

      const nowIso = new Date().toISOString();
      const { error: profileError } = await supabaseAdmin
        .from('profiles')
        .update({
          account_status: 'suspended',
          suspension_reason: reason.slice(0, 400),
          suspended_at: nowIso,
          suspended_by: caller.id,
        })
        .eq('id', targetUserId);

      if (profileError) {
        return jsonResponse({ error: profileError.message }, 500);
      }

      // Cancel pending notification jobs for the suspended user
      await supabaseAdmin
        .from('notification_jobs')
        .update({ status: 'cancelled', error_message: 'User account suspended' })
        .eq('user_id', targetUserId)
        .eq('status', 'pending');

      await writeAuditLog(supabaseAdmin, caller.id, 'user.suspended', 'user', targetUserId, {
        reason: reason.slice(0, 400),
        target_role: targetRole,
      });

      return jsonResponse({ ok: true });
    }

    // -------------------------------------------------------------------------
    // 2. REACTIVATE USER
    // -------------------------------------------------------------------------
    if (action === 'reactivate_user') {
      const targetUserId = String(payload.userId ?? '');
      if (!targetUserId) return jsonResponse({ error: 'معرّف المستخدم مطلوب.' }, 400);

      const { data: targetRoleRow } = await supabaseAdmin
        .from('user_roles')
        .select('role')
        .eq('user_id', targetUserId)
        .maybeSingle<{ role: string }>();

      const targetRole = targetRoleRow?.role || 'user';
      if (targetRole !== 'user' && !isSuperAdmin) {
        return jsonResponse(
          { error: 'فقط المدير العام يمكنه إدارة حالة حسابات المشرفين.' },
          403,
        );
      }

      const { error: unbanError } = await supabaseAdmin.auth.admin.updateUserById(
        targetUserId,
        { ban_duration: 'none' },
      );
      if (unbanError) {
        return jsonResponse({ error: unbanError.message }, 500);
      }

      const { error: profileError } = await supabaseAdmin
        .from('profiles')
        .update({
          account_status: 'active',
          suspension_reason: null,
          suspended_at: null,
          suspended_by: null,
        })
        .eq('id', targetUserId);

      if (profileError) {
        return jsonResponse({ error: profileError.message }, 500);
      }

      await writeAuditLog(supabaseAdmin, caller.id, 'user.reactivated', 'user', targetUserId, {
        target_role: targetRole,
      });

      return jsonResponse({ ok: true });
    }

    // -------------------------------------------------------------------------
    // 3. CHANGE USER ROLE (Super Admin ONLY + self & last super_admin protection)
    // -------------------------------------------------------------------------
    if (action === 'change_user_role') {
      if (!isSuperAdmin) {
        return jsonResponse(
          { error: 'تعديل الأدوار والصلاحيات مقصور على المدير العام (Super Admin) فقط.' },
          403,
        );
      }

      const targetUserId = String(payload.userId ?? '');
      const nextRole = String(payload.role ?? '');

      if (!targetUserId || !['user', 'admin', 'super_admin'].includes(nextRole)) {
        return jsonResponse({ error: 'بيانات الدور غير صالحة.' }, 400);
      }

      if (targetUserId === caller.id) {
        return jsonResponse(
          { error: 'لا يمكنك تعديل دورك الشخصي أو إزالة صلاحية المدير العام عن نفسك.' },
          400,
        );
      }

      const { data: currentRow } = await supabaseAdmin
        .from('user_roles')
        .select('role')
        .eq('user_id', targetUserId)
        .maybeSingle<{ role: string }>();

      const previousRole = currentRow?.role || 'user';
      if (previousRole === nextRole) {
        return jsonResponse({ ok: true, unchanged: true });
      }

      if (previousRole === 'super_admin' && nextRole !== 'super_admin') {
        const { count } = await supabaseAdmin
          .from('user_roles')
          .select('user_id', { count: 'exact', head: true })
          .eq('role', 'super_admin');

        if ((count ?? 0) <= 1) {
          return jsonResponse(
            { error: 'لا يمكن تخفيض صلاحية آخر مدير عام (Super Admin) في المنصة.' },
            400,
          );
        }
      }

      const { error: upsertError } = await supabaseAdmin.from('user_roles').upsert(
        {
          user_id: targetUserId,
          role: nextRole,
          created_by: caller.id,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' },
      );

      if (upsertError) {
        return jsonResponse({ error: upsertError.message }, 500);
      }

      const auditAction =
        previousRole === 'user' && (nextRole === 'admin' || nextRole === 'super_admin')
          ? 'admin.promoted'
          : (previousRole === 'admin' || previousRole === 'super_admin') && nextRole === 'user'
            ? 'admin.demoted'
            : 'role.changed';

      await writeAuditLog(supabaseAdmin, caller.id, auditAction, 'user', targetUserId, {
        previous_role: previousRole,
        new_role: nextRole,
      });

      return jsonResponse({ ok: true });
    }

    // -------------------------------------------------------------------------
    // 4. UPDATE LECTURE STATUS (Admin & Super Admin with mandatory audit reason)
    // -------------------------------------------------------------------------
    if (action === 'update_lecture_status') {
      const lectureId = String(payload.lectureId ?? '');
      const status = String(payload.status ?? '');
      const reason = String(payload.reason ?? '').trim();

      if (!lectureId || !['upcoming', 'completed', 'cancelled'].includes(status)) {
        return jsonResponse({ error: 'بيانات الحالة غير صالحة.' }, 400);
      }
      if (reason.length < 3) {
        return jsonResponse({ error: 'يرجى توضيح سبب التعديل الإداري.' }, 400);
      }

      const { data: existing } = await supabaseAdmin
        .from('lectures')
        .select('id, title, status, user_id')
        .eq('id', lectureId)
        .maybeSingle();

      if (!existing) return jsonResponse({ error: 'المحاضرة غير موجودة.' }, 404);

      const { error } = await supabaseAdmin
        .from('lectures')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', lectureId);

      if (error) return jsonResponse({ error: error.message }, 500);

      await writeAuditLog(supabaseAdmin, caller.id, 'lecture.modified', 'lecture', lectureId, {
        title: existing.title,
        owner_id: existing.user_id,
        previous_status: existing.status,
        new_status: status,
        reason: reason.slice(0, 400),
      });

      return jsonResponse({ ok: true });
    }

    // -------------------------------------------------------------------------
    // 5. DELETE LECTURE (Super Admin ONLY with confirmation & mandatory reason)
    // -------------------------------------------------------------------------
    if (action === 'delete_lecture') {
      if (!isSuperAdmin) {
        return jsonResponse(
          { error: 'حذف محاضرات المستخدمين نهائياً مقصور على المدير العام (Super Admin).' },
          403,
        );
      }

      const lectureId = String(payload.lectureId ?? '');
      const reason = String(payload.reason ?? '').trim();

      if (!lectureId || reason.length < 3) {
        return jsonResponse({ error: 'معرّف المحاضرة وسبب الحذف مطلوبان.' }, 400);
      }

      const { data: existing } = await supabaseAdmin
        .from('lectures')
        .select('id, title, user_id')
        .eq('id', lectureId)
        .maybeSingle();

      if (!existing) return jsonResponse({ error: 'المحاضرة غير موجودة.' }, 404);

      const { error } = await supabaseAdmin.from('lectures').delete().eq('id', lectureId);
      if (error) return jsonResponse({ error: error.message }, 500);

      await writeAuditLog(supabaseAdmin, caller.id, 'lecture.deleted', 'lecture', lectureId, {
        title: existing.title,
        owner_id: existing.user_id,
        reason: reason.slice(0, 400),
      });

      return jsonResponse({ ok: true });
    }

    // -------------------------------------------------------------------------
    // 6. RETRY FAILED NOTIFICATION JOB (Idempotent — only eligible failed jobs)
    // -------------------------------------------------------------------------
    if (action === 'retry_notification_job') {
      const jobId = String(payload.jobId ?? '');
      if (!jobId) return jsonResponse({ error: 'معرّف المهمة مطلوب.' }, 400);

      const { data: job } = await supabaseAdmin
        .from('notification_jobs')
        .select('id, lecture_id, status, attempts, max_attempts')
        .eq('id', jobId)
        .maybeSingle();

      if (!job) return jsonResponse({ error: 'مهمة الإشعار غير موجودة.' }, 404);
      if (job.status !== 'failed') {
        return jsonResponse(
          { error: 'يمكن إعادة المحاولة فقط للمهام التي حالتها «فشلت» لتجنب الإرسال المزدوج.' },
          400,
        );
      }

      const { data: updated, error } = await supabaseAdmin
        .from('notification_jobs')
        .update({
          status: 'pending',
          scheduled_at: new Date().toISOString(),
          claimed_at: null,
          max_attempts: Math.max(job.max_attempts, job.attempts + 1),
          error_message: null,
        })
        .eq('id', jobId)
        .eq('status', 'failed')
        .select('id')
        .maybeSingle();

      if (error || !updated) {
        return jsonResponse({ error: 'تعذّر إعادة جدولة المهمة.' }, 409);
      }

      await writeAuditLog(
        supabaseAdmin,
        caller.id,
        'notification.retried',
        'notification_job',
        jobId,
        { lecture_id: job.lecture_id, previous_attempts: job.attempts },
      );

      return jsonResponse({ ok: true });
    }

    // -------------------------------------------------------------------------
    // 7. CLEANUP INACTIVE SUBSCRIPTIONS
    // -------------------------------------------------------------------------
    if (action === 'cleanup_inactive_subscriptions') {
      const { data: deleted, error } = await supabaseAdmin
        .from('push_subscriptions')
        .delete()
        .eq('is_active', false)
        .select('id');

      if (error) return jsonResponse({ error: error.message }, 500);

      const removedCount = deleted?.length ?? 0;
      await writeAuditLog(
        supabaseAdmin,
        caller.id,
        'subscriptions.cleaned',
        'system',
        'push_subscriptions',
        { removed_count: removedCount },
      );

      return jsonResponse({ ok: true, removedCount });
    }

    // -------------------------------------------------------------------------
    // 8. UPDATE PLATFORM SETTINGS (Super Admin ONLY)
    // -------------------------------------------------------------------------
    if (action === 'update_platform_settings') {
      if (!isSuperAdmin) {
        return jsonResponse(
          { error: 'تعديل إعدادات المنصة مقصور على المدير العام (Super Admin) فقط.' },
          403,
        );
      }

      const platformName = String(payload.platform_name ?? '').trim();
      const platformDescription = String(payload.platform_description ?? '').trim();
      const supportEmail = String(payload.support_email ?? '').trim();
      const defaultTimezone = String(payload.default_timezone ?? 'Africa/Cairo').trim();
      const maintenanceMode = Boolean(payload.maintenance_mode);
      const maintenanceMessage = String(payload.maintenance_message ?? '').trim();
      const allowNewRegistrations = Boolean(payload.allow_new_registrations);
      const defaultNotificationSettings = payload.default_notification_settings;

      if (platformName.length < 2 || platformName.length > 80) {
        return jsonResponse({ error: 'اسم المنصة يجب أن يكون بين 2 و 80 حرفاً.' }, 400);
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail)) {
        return jsonResponse({ error: 'بريد الدعم الفني غير صالح.' }, 400);
      }

      const { data: updated, error } = await supabaseAdmin
        .from('platform_settings')
        .update({
          platform_name: platformName,
          platform_description: platformDescription,
          support_email: supportEmail,
          default_timezone: defaultTimezone || 'Africa/Cairo',
          maintenance_mode: maintenanceMode,
          maintenance_message:
            maintenanceMessage || 'نعمل حالياً على تحديث وتحسين منصة تذكير. سنعود قريباً!',
          allow_new_registrations: allowNewRegistrations,
          ...(defaultNotificationSettings
            ? { default_notification_settings: defaultNotificationSettings }
            : {}),
          updated_at: new Date().toISOString(),
          updated_by: caller.id,
        })
        .eq('id', 1)
        .select('*')
        .single();

      if (error) return jsonResponse({ error: error.message }, 500);

      await writeAuditLog(
        supabaseAdmin,
        caller.id,
        'settings.updated',
        'platform_settings',
        '1',
        {
          platform_name: platformName,
          maintenance_mode: maintenanceMode,
          allow_new_registrations: allowNewRegistrations,
          default_timezone: defaultTimezone,
        },
      );

      return jsonResponse({ ok: true, settings: updated });
    }

    return jsonResponse({ error: `Unknown admin action: ${action}` }, 400);
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Unexpected server error' },
      500,
    );
  }
});
