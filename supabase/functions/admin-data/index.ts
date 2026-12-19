import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { requireAdminCaller, writeAuditLog } from '../_shared/adminAuth.ts';

function toCairoDateStr(iso: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(iso));
  return parts; // YYYY-MM-DD
}

function getLastNDaysCairo(days: number): string[] {
  const list: string[] = [];
  const now = Date.now();
  for (let i = days - 1; i >= 0; i -= 1) {
    list.push(toCairoDateStr(new Date(now - i * 86_400_000).toISOString()));
  }
  return list;
}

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

  let body: { resource?: string; params?: Record<string, unknown> };
  try {
    body = (await req.json()) as { resource?: string; params?: Record<string, unknown> };
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400);
  }

  const resource = body.resource;
  const params = body.params ?? {};

  try {
    // -------------------------------------------------------------------------
    // 1. OVERVIEW: Real stats, 14-day trends & recent activity
    // -------------------------------------------------------------------------
    if (resource === 'overview') {
      const todayCairo = toCairoDateStr(new Date().toISOString());
      const monthPrefix = todayCairo.slice(0, 7);
      const last14Days = getLastNDaysCairo(14);
      const since30DaysIso = new Date(Date.now() - 30 * 86_400_000).toISOString();

      const [
        { data: profiles = [] },
        { data: roles = [] },
        { data: lectures = [] },
        { data: jobs = [] },
        { data: recentAudit = [] },
      ] = await Promise.all([
        supabaseAdmin
          .from('profiles')
          .select('id, full_name, email, account_status, created_at, last_active_at')
          .order('created_at', { ascending: false }),
        supabaseAdmin.from('user_roles').select('user_id, role'),
        supabaseAdmin
          .from('lectures')
          .select('id, user_id, title, status, start_at, end_at, created_at')
          .order('created_at', { ascending: false }),
        supabaseAdmin
          .from('notification_jobs')
          .select('id, user_id, lecture_id, reminder_type, status, scheduled_at, sent_at, error_message, created_at')
          .order('created_at', { ascending: false })
          .limit(2000),
        supabaseAdmin
          .from('admin_audit_logs')
          .select('id, actor_user_id, action, target_type, target_id, details, created_at')
          .order('created_at', { ascending: false })
          .limit(10),
      ]);

      const profileMap = new Map(profiles.map((p) => [p.id, p]));
      const roleMap = new Map(roles.map((r) => [r.user_id, r.role]));

      const totalUsers = profiles.length;
      const suspendedUsers = profiles.filter((p) => p.account_status === 'suspended').length;
      const activeUsers = totalUsers - suspendedUsers;
      const newUsersToday = profiles.filter(
        (p) => toCairoDateStr(p.created_at) === todayCairo,
      ).length;
      const newUsersThisMonth = profiles.filter((p) =>
        toCairoDateStr(p.created_at).startsWith(monthPrefix),
      ).length;

      const totalLectures = lectures.length;
      const scheduledLectures = lectures.filter((l) => l.status === 'upcoming').length;
      const completedLectures = lectures.filter((l) => l.status === 'completed').length;

      const totalNotificationJobs = jobs.length;
      const pendingJobs = jobs.filter((j) => j.status === 'pending').length;
      const sentJobs = jobs.filter((j) => j.status === 'sent').length;
      const failedJobs = jobs.filter((j) => j.status === 'failed').length;
      const cancelledJobs = jobs.filter((j) => j.status === 'cancelled').length;

      // Real time-series trends over last 14 days
      const regByDay = new Map<string, number>();
      const activeByDay = new Map<string, Set<string>>();
      const lecturesByDay = new Map<string, number>();
      const notifSentByDay = new Map<string, number>();
      const notifFailedByDay = new Map<string, number>();

      for (const d of last14Days) {
        regByDay.set(d, 0);
        activeByDay.set(d, new Set());
        lecturesByDay.set(d, 0);
        notifSentByDay.set(d, 0);
        notifFailedByDay.set(d, 0);
      }

      for (const p of profiles) {
        const regDay = toCairoDateStr(p.created_at);
        if (regByDay.has(regDay)) {
          regByDay.set(regDay, (regByDay.get(regDay) ?? 0) + 1);
        }
        const actDay = toCairoDateStr(p.last_active_at || p.created_at);
        if (activeByDay.has(actDay)) {
          activeByDay.get(actDay)!.add(p.id);
        }
      }

      for (const l of lectures) {
        const day = toCairoDateStr(l.created_at);
        if (lecturesByDay.has(day)) {
          lecturesByDay.set(day, (lecturesByDay.get(day) ?? 0) + 1);
        }
        if (activeByDay.has(day)) {
          activeByDay.get(day)!.add(l.user_id);
        }
      }

      for (const j of jobs) {
        const day = toCairoDateStr(j.sent_at || j.created_at);
        if (j.status === 'sent' && notifSentByDay.has(day)) {
          notifSentByDay.set(day, (notifSentByDay.get(day) ?? 0) + 1);
        } else if (j.status === 'failed' && notifFailedByDay.has(day)) {
          notifFailedByDay.set(day, (notifFailedByDay.get(day) ?? 0) + 1);
        }
      }

      // Real Monthly Active Users (distinct users active or creating lectures in last 30 days)
      const mauSet = new Set<string>();
      for (const p of profiles) {
        if ((p.last_active_at || p.created_at) >= since30DaysIso) mauSet.add(p.id);
      }
      for (const l of lectures) {
        if (l.created_at >= since30DaysIso) mauSet.add(l.user_id);
      }

      const charts = {
        registrations: last14Days.map((date) => ({
          date,
          count: regByDay.get(date) ?? 0,
        })),
        activeUsers: last14Days.map((date) => ({
          date,
          daily: activeByDay.get(date)?.size ?? 0,
          monthly: mauSet.size,
        })),
        lectures: last14Days.map((date) => ({
          date,
          count: lecturesByDay.get(date) ?? 0,
        })),
        notifications: last14Days.map((date) => ({
          date,
          sent: notifSentByDay.get(date) ?? 0,
          failed: notifFailedByDay.get(date) ?? 0,
        })),
      };

      const filteredAudit = isSuperAdmin
        ? recentAudit
        : recentAudit.filter(
            (log) =>
              !['bootstrap.super_admin', 'settings.updated', 'admin.promoted', 'admin.demoted'].includes(
                log.action,
              ),
          );

      return jsonResponse({
        stats: {
          totalUsers,
          activeUsers,
          suspendedUsers,
          newUsersToday,
          newUsersThisMonth,
          monthlyActiveUsers: mauSet.size,
          totalLectures,
          scheduledLectures,
          completedLectures,
          totalNotificationJobs,
          pendingJobs,
          sentJobs,
          failedJobs,
          cancelledJobs,
        },
        charts,
        recentActivity: {
          recentUsers: profiles.slice(0, 6).map((p) => ({
            id: p.id,
            full_name: p.full_name,
            email: p.email,
            account_status: p.account_status,
            role: roleMap.get(p.id) || 'user',
            created_at: p.created_at,
          })),
          recentLectures: lectures.slice(0, 6).map((l) => {
            const owner = profileMap.get(l.user_id);
            return {
              id: l.id,
              title: l.title,
              status: l.status,
              start_at: l.start_at,
              created_at: l.created_at,
              owner_name: owner?.full_name || 'مستخدم',
              owner_email: owner?.email || null,
            };
          }),
          recentAdminActions: filteredAudit.slice(0, 6).map((log) => ({
            ...log,
            actor_name: log.actor_user_id
              ? profileMap.get(log.actor_user_id)?.full_name || 'مشرف'
              : 'النظام',
          })),
          latestFailures: jobs
            .filter((j) => j.status === 'failed')
            .slice(0, 6)
            .map((j) => ({
              id: j.id,
              lecture_id: j.lecture_id,
              reminder_type: j.reminder_type,
              scheduled_at: j.scheduled_at,
              error_message: (j.error_message || 'فشل إرسال الإشعار').slice(0, 160),
              owner_name: profileMap.get(j.user_id)?.full_name || 'مستخدم',
            })),
        },
      });
    }

    // -------------------------------------------------------------------------
    // 2. USERS DIRECTORY (Paginated, searchable, filterable)
    // -------------------------------------------------------------------------
    if (resource === 'users') {
      const page = Math.max(1, Number(params.page ?? 1));
      const pageSize = Math.min(50, Math.max(5, Number(params.pageSize ?? 12)));
      const search = String(params.search ?? '').trim().toLowerCase();
      const roleFilter = String(params.role ?? 'all');
      const statusFilter = String(params.status ?? 'all');
      const dateFrom = String(params.dateFrom ?? '').trim();
      const dateTo = String(params.dateTo ?? '').trim();
      const sortOrder = String(params.sortOrder ?? 'desc') === 'asc' ? 'asc' : 'desc';

      const [
        { data: profiles = [] },
        { data: roles = [] },
        { data: lectures = [] },
        { data: subs = [] },
      ] = await Promise.all([
        supabaseAdmin
          .from('profiles')
          .select(
            'id, full_name, email, timezone, account_status, suspension_reason, suspended_at, last_active_at, created_at',
          ),
        supabaseAdmin.from('user_roles').select('user_id, role'),
        supabaseAdmin.from('lectures').select('user_id'),
        supabaseAdmin.from('push_subscriptions').select('user_id, is_active'),
      ]);

      const roleMap = new Map(roles.map((r) => [r.user_id, r.role]));
      const lectureCounts = new Map<string, number>();
      for (const l of lectures) {
        lectureCounts.set(l.user_id, (lectureCounts.get(l.user_id) ?? 0) + 1);
      }
      const activeSubCounts = new Map<string, number>();
      for (const s of subs) {
        if (s.is_active) {
          activeSubCounts.set(s.user_id, (activeSubCounts.get(s.user_id) ?? 0) + 1);
        }
      }

      let merged = profiles.map((p) => ({
        ...p,
        role: (roleMap.get(p.id) || 'user') as 'user' | 'admin' | 'super_admin',
        total_lectures: lectureCounts.get(p.id) ?? 0,
        active_push_devices: activeSubCounts.get(p.id) ?? 0,
      }));

      if (search) {
        merged = merged.filter(
          (u) =>
            u.full_name.toLowerCase().includes(search) ||
            (u.email ?? '').toLowerCase().includes(search),
        );
      }
      if (roleFilter !== 'all') {
        merged = merged.filter((u) => u.role === roleFilter);
      }
      if (statusFilter !== 'all') {
        merged = merged.filter((u) => u.account_status === statusFilter);
      }
      if (dateFrom) {
        merged = merged.filter((u) => toCairoDateStr(u.created_at) >= dateFrom);
      }
      if (dateTo) {
        merged = merged.filter((u) => toCairoDateStr(u.created_at) <= dateTo);
      }

      merged.sort((a, b) => {
        const diff = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        return sortOrder === 'asc' ? diff : -diff;
      });

      const total = merged.length;
      const totalPages = Math.max(1, Math.ceil(total / pageSize));
      const sliceStart = (page - 1) * pageSize;

      return jsonResponse({
        items: merged.slice(sliceStart, sliceStart + pageSize),
        total,
        page,
        pageSize,
        totalPages,
      });
    }

    // -------------------------------------------------------------------------
    // 3. USER DETAIL (Safe push status — ZERO subscription secrets!)
    // -------------------------------------------------------------------------
    if (resource === 'user_detail') {
      const targetUserId = String(params.userId ?? '');
      if (!targetUserId) return jsonResponse({ error: 'userId is required' }, 400);

      const [
        { data: profile },
        { data: roleRow },
        { data: lectures = [] },
        { data: notifSettings },
        { data: subs = [] },
      ] = await Promise.all([
        supabaseAdmin
          .from('profiles')
          .select(
            'id, full_name, email, timezone, account_status, suspension_reason, suspended_at, suspended_by, last_active_at, created_at, updated_at',
          )
          .eq('id', targetUserId)
          .maybeSingle(),
        supabaseAdmin
          .from('user_roles')
          .select('role, created_at')
          .eq('user_id', targetUserId)
          .maybeSingle(),
        supabaseAdmin
          .from('lectures')
          .select('id, title, start_at, end_at, status, instructor')
          .eq('user_id', targetUserId)
          .order('start_at', { ascending: true }),
        supabaseAdmin
          .from('user_notification_settings')
          .select(
            'notifications_enabled, reminder_60_minutes, reminder_30_minutes, reminder_10_minutes, reminder_at_start, reminder_after_start, timezone',
          )
          .eq('user_id', targetUserId)
          .maybeSingle(),
        // Strictly select ONLY non-secret device metadata (NO endpoint, p256dh, auth!)
        supabaseAdmin
          .from('push_subscriptions')
          .select('id, device_name, is_active, created_at, last_used_at')
          .eq('user_id', targetUserId)
          .order('created_at', { ascending: false }),
      ]);

      if (!profile) {
        return jsonResponse({ error: 'المستخدم غير موجود.' }, 404);
      }

      const upcomingLectures = lectures
        .filter((l) => l.status === 'upcoming' && new Date(l.end_at).getTime() >= Date.now())
        .slice(0, 8);

      return jsonResponse({
        profile,
        role: roleRow?.role || 'user',
        lectureStats: {
          total: lectures.length,
          upcoming: lectures.filter((l) => l.status === 'upcoming').length,
          completed: lectures.filter((l) => l.status === 'completed').length,
          cancelled: lectures.filter((l) => l.status === 'cancelled').length,
        },
        upcomingLectures,
        notificationSettings: notifSettings ?? null,
        pushStatus: {
          totalDevices: subs.length,
          activeDevices: subs.filter((s) => s.is_active).length,
          devices: subs,
        },
      });
    }

    // -------------------------------------------------------------------------
    // 4. PLATFORM LECTURES (Hides private meeting_url in list view)
    // -------------------------------------------------------------------------
    if (resource === 'lectures') {
      const page = Math.max(1, Number(params.page ?? 1));
      const pageSize = Math.min(50, Math.max(5, Number(params.pageSize ?? 12)));
      const search = String(params.search ?? '').trim().toLowerCase();
      const ownerQuery = String(params.owner ?? '').trim().toLowerCase();
      const statusFilter = String(params.status ?? 'all');
      const dateFilter = String(params.date ?? '').trim();

      const [{ data: lectures = [] }, { data: profiles = [] }] = await Promise.all([
        supabaseAdmin
          .from('lectures')
          .select(
            'id, user_id, title, instructor, start_at, end_at, status, color, meeting_url, recurrence_group_id, created_at, subject:subjects(id, name, color)',
          )
          .order('start_at', { ascending: false })
          .limit(1000),
        supabaseAdmin.from('profiles').select('id, full_name, email'),
      ]);

      const profileMap = new Map(profiles.map((p) => [p.id, p]));

      let enriched = lectures.map((l) => {
        const owner = profileMap.get(l.user_id);
        const durationHours =
          (new Date(l.end_at).getTime() - new Date(l.start_at).getTime()) / 3_600_000;
        const flags: string[] = [];
        if (durationHours > 8) flags.push('مدة غير معتادة (+8 ساعات)');
        if (l.meeting_url && !/^https:\/\//i.test(l.meeting_url)) {
          flags.push('رابط غير مشفّر (HTTP)');
        }

        return {
          id: l.id,
          user_id: l.user_id,
          title: l.title,
          instructor: l.instructor,
          start_at: l.start_at,
          end_at: l.end_at,
          status: l.status,
          color: l.color,
          has_meeting_url: Boolean(l.meeting_url),
          is_recurring: Boolean(l.recurrence_group_id),
          subject: l.subject,
          created_at: l.created_at,
          owner_name: owner?.full_name || 'مستخدم',
          owner_email: owner?.email || null,
          flags,
        };
      });

      if (search) {
        enriched = enriched.filter(
          (l) =>
            l.title.toLowerCase().includes(search) ||
            (l.instructor ?? '').toLowerCase().includes(search),
        );
      }
      if (ownerQuery) {
        enriched = enriched.filter(
          (l) =>
            l.owner_name.toLowerCase().includes(ownerQuery) ||
            (l.owner_email ?? '').toLowerCase().includes(ownerQuery),
        );
      }
      if (statusFilter !== 'all') {
        enriched = enriched.filter((l) => l.status === statusFilter);
      }
      if (dateFilter) {
        enriched = enriched.filter((l) => toCairoDateStr(l.start_at) === dateFilter);
      }

      const total = enriched.length;
      const totalPages = Math.max(1, Math.ceil(total / pageSize));
      const startIdx = (page - 1) * pageSize;

      return jsonResponse({
        items: enriched.slice(startIdx, startIdx + pageSize),
        total,
        page,
        pageSize,
        totalPages,
      });
    }

    // -------------------------------------------------------------------------
    // 5. LECTURE DETAIL (Meeting URL revealed only on explicit audited request)
    // -------------------------------------------------------------------------
    if (resource === 'lecture_detail') {
      const lectureId = String(params.lectureId ?? '');
      const revealMeetingUrl = Boolean(params.revealMeetingUrl);
      if (!lectureId) return jsonResponse({ error: 'lectureId is required' }, 400);

      const { data: lecture } = await supabaseAdmin
        .from('lectures')
        .select('*, subject:subjects(id, name, color)')
        .eq('id', lectureId)
        .maybeSingle();

      if (!lecture) return jsonResponse({ error: 'المحاضرة غير موجودة.' }, 404);

      const { data: owner } = await supabaseAdmin
        .from('profiles')
        .select('id, full_name, email, account_status')
        .eq('id', lecture.user_id)
        .maybeSingle();

      if (revealMeetingUrl && lecture.meeting_url) {
        await writeAuditLog(
          supabaseAdmin,
          caller.id,
          'lecture.meeting_url_viewed',
          'lecture',
          lecture.id,
          { reason: 'Operational inspection in Admin Dashboard' },
        );
      }

      return jsonResponse({
        lecture: {
          ...lecture,
          has_meeting_url: Boolean(lecture.meeting_url),
          meeting_url: revealMeetingUrl ? lecture.meeting_url : null,
        },
        owner,
      });
    }

    // -------------------------------------------------------------------------
    // 6. NOTIFICATIONS MONITORING (No push secrets or VAPID keys ever returned)
    // -------------------------------------------------------------------------
    if (resource === 'notifications') {
      const page = Math.max(1, Number(params.page ?? 1));
      const pageSize = Math.min(50, Math.max(5, Number(params.pageSize ?? 15)));
      const statusFilter = String(params.status ?? 'all');

      const [
        { data: jobs = [] },
        { data: profiles = [] },
        { data: lectures = [] },
        { data: subs = [] },
      ] = await Promise.all([
        supabaseAdmin
          .from('notification_jobs')
          .select(
            'id, user_id, lecture_id, reminder_type, scheduled_at, status, attempts, max_attempts, sent_at, error_message, created_at',
          )
          .order('scheduled_at', { ascending: false })
          .limit(1000),
        supabaseAdmin.from('profiles').select('id, full_name, email'),
        supabaseAdmin.from('lectures').select('id, title'),
        supabaseAdmin
          .from('push_subscriptions')
          .select('id, user_id, device_name, is_active, last_used_at, created_at'),
      ]);

      const profileMap = new Map(profiles.map((p) => [p.id, p]));
      const lectureMap = new Map(lectures.map((l) => [l.id, l.title]));

      const stats = {
        total: jobs.length,
        pending: jobs.filter((j) => j.status === 'pending').length,
        processing: jobs.filter((j) => j.status === 'processing').length,
        sent: jobs.filter((j) => j.status === 'sent').length,
        failed: jobs.filter((j) => j.status === 'failed').length,
        cancelled: jobs.filter((j) => j.status === 'cancelled').length,
        skipped: jobs.filter((j) => j.status === 'skipped').length,
        activeSubscriptions: subs.filter((s) => s.is_active).length,
        inactiveSubscriptions: subs.filter((s) => !s.is_active).length,
      };

      const last14Days = getLastNDaysCairo(14);
      const sentMap = new Map<string, number>(last14Days.map((d) => [d, 0]));
      const failMap = new Map<string, number>(last14Days.map((d) => [d, 0]));
      for (const j of jobs) {
        const day = toCairoDateStr(j.sent_at || j.created_at);
        if (j.status === 'sent' && sentMap.has(day)) {
          sentMap.set(day, (sentMap.get(day) ?? 0) + 1);
        } else if (j.status === 'failed' && failMap.has(day)) {
          failMap.set(day, (failMap.get(day) ?? 0) + 1);
        }
      }

      const filtered =
        statusFilter === 'all' ? jobs : jobs.filter((j) => j.status === statusFilter);
      const total = filtered.length;
      const totalPages = Math.max(1, Math.ceil(total / pageSize));
      const startIdx = (page - 1) * pageSize;

      const items = filtered.slice(startIdx, startIdx + pageSize).map((j) => ({
        ...j,
        error_message: j.error_message ? j.error_message.slice(0, 220) : null,
        owner_name: profileMap.get(j.user_id)?.full_name || 'مستخدم',
        owner_email: profileMap.get(j.user_id)?.email || null,
        lecture_title: lectureMap.get(j.lecture_id) || 'محاضرة',
      }));

      const staleThresholdMs = Date.now() - 45 * 86_400_000;
      const suspiciousSubscriptions = subs
        .filter(
          (s) =>
            !s.is_active ||
            new Date(s.last_used_at || s.created_at).getTime() < staleThresholdMs,
        )
        .slice(0, 20)
        .map((s) => ({
          id: s.id,
          device_name: s.device_name || 'جهاز غير مسمى',
          is_active: s.is_active,
          last_used_at: s.last_used_at || s.created_at,
          owner_name: profileMap.get(s.user_id)?.full_name || 'مستخدم',
        }));

      return jsonResponse({
        stats,
        trends: last14Days.map((date) => ({
          date,
          sent: sentMap.get(date) ?? 0,
          failed: failMap.get(date) ?? 0,
        })),
        items,
        total,
        page,
        pageSize,
        totalPages,
        suspiciousSubscriptions,
      });
    }

    // -------------------------------------------------------------------------
    // 7. AUDIT LOGS
    // -------------------------------------------------------------------------
    if (resource === 'audit_logs') {
      const page = Math.max(1, Number(params.page ?? 1));
      const pageSize = Math.min(50, Math.max(5, Number(params.pageSize ?? 15)));
      const search = String(params.search ?? '').trim().toLowerCase();
      const actionFilter = String(params.action ?? 'all');
      const targetFilter = String(params.targetType ?? 'all');

      const [{ data: logs = [] }, { data: profiles = [] }] = await Promise.all([
        supabaseAdmin
          .from('admin_audit_logs')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(1000),
        supabaseAdmin.from('profiles').select('id, full_name, email'),
      ]);

      const profileMap = new Map(profiles.map((p) => [p.id, p]));

      let visible = isSuperAdmin
        ? logs
        : logs.filter(
            (l) =>
              !['bootstrap.super_admin', 'settings.updated', 'admin.promoted', 'admin.demoted'].includes(
                l.action,
              ),
          );

      if (actionFilter !== 'all') {
        visible = visible.filter((l) => l.action === actionFilter);
      }
      if (targetFilter !== 'all') {
        visible = visible.filter((l) => l.target_type === targetFilter);
      }

      const enriched = visible
        .map((l) => {
          const actor = l.actor_user_id ? profileMap.get(l.actor_user_id) : null;
          return {
            ...l,
            actor_name: actor?.full_name || 'النظام',
            actor_email: actor?.email || null,
          };
        })
        .filter((l) => {
          if (!search) return true;
          return (
            l.action.toLowerCase().includes(search) ||
            l.actor_name.toLowerCase().includes(search) ||
            (l.actor_email ?? '').toLowerCase().includes(search) ||
            (l.target_id ?? '').toLowerCase().includes(search) ||
            JSON.stringify(l.details).toLowerCase().includes(search)
          );
        });

      const total = enriched.length;
      const totalPages = Math.max(1, Math.ceil(total / pageSize));
      const startIdx = (page - 1) * pageSize;

      return jsonResponse({
        items: enriched.slice(startIdx, startIdx + pageSize),
        total,
        page,
        pageSize,
        totalPages,
      });
    }

    // -------------------------------------------------------------------------
    // 8. PLATFORM SETTINGS
    // -------------------------------------------------------------------------
    if (resource === 'settings') {
      const { data: settings, error } = await supabaseAdmin
        .from('platform_settings')
        .select('*')
        .eq('id', 1)
        .single();

      if (error) return jsonResponse({ error: error.message }, 500);
      return jsonResponse({ settings, canEdit: isSuperAdmin });
    }

    return jsonResponse({ error: `Unknown admin resource: ${resource}` }, 400);
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Unexpected server error' },
      500,
    );
  }
});
