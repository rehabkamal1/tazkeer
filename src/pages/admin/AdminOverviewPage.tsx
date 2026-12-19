import {
  AlertTriangle,
  BellRing,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  FileClock,
  RefreshCw,
  UserCheck,
  UserPlus,
  Users,
  UserX,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { AreaTrendChart, DualBarChart } from '@/features/admin/components/AdminCharts';
import { useAdminOverviewQuery } from '@/features/admin/hooks/useAdmin';
import {
  getAuditActionLabel,
  getRoleBadgeVariant,
  getRoleLabel,
} from '@/features/admin/utils/adminLabels';
import { formatReminderTypeLabel } from '@/features/notifications/utils/pushBrowser';
import { formatArabicShortDate, formatArabicTime } from '@/utils/dateTime';

export function AdminOverviewPage() {
  const { data, isLoading, isError, error, refetch, isFetching } = useAdminOverviewQuery();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 10 }).map((_, idx) => (
            <Card key={idx} padding="sm" className="space-y-2.5">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-8 w-16" />
            </Card>
          ))}
        </div>
        <div className="grid gap-5 lg:grid-cols-2">
          <Skeleton className="h-64 rounded-3xl" />
          <Skeleton className="h-64 rounded-3xl" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Alert variant="error" title="تعذّر تحميل بيانات نظرة عامة للمنصة">
        <div className="mt-2 space-y-2">
          <p>{error instanceof Error ? error.message : 'تحقّق من نشر Edge Function (admin-data).'}</p>
          <Button type="button" size="sm" variant="outline" onClick={() => void refetch()}>
            إعادة المحاولة
          </Button>
        </div>
      </Alert>
    );
  }

  const { stats, charts, recentActivity } = data;

  const kpiCards = [
    { label: 'إجمالي المستخدمين', value: stats.totalUsers, icon: Users, tone: 'primary' },
    { label: 'المستخدمون النشطون', value: stats.activeUsers, icon: UserCheck, tone: 'emerald' },
    { label: 'الحسابات الموقوفة', value: stats.suspendedUsers, icon: UserX, tone: 'rose' },
    { label: 'مستخدمون جدد اليوم', value: stats.newUsersToday, icon: UserPlus, tone: 'amber' },
    { label: 'جدد هذا الشهر', value: stats.newUsersThisMonth, icon: UserPlus, tone: 'primary' },
    { label: 'إجمالي المحاضرات', value: stats.totalLectures, icon: BookOpen, tone: 'primary' },
    { label: 'المحاضرات المجدولة', value: stats.scheduledLectures, icon: CalendarClock, tone: 'amber' },
    { label: 'المحاضرات المكتملة', value: stats.completedLectures, icon: CheckCircle2, tone: 'emerald' },
    { label: 'إجمالي مهام الإشعارات', value: stats.totalNotificationJobs, icon: BellRing, tone: 'primary' },
    { label: 'إشعارات فاشلة', value: stats.failedJobs, icon: AlertTriangle, tone: 'rose' },
  ] as const;

  const toneStyles = {
    primary: 'bg-primary-50 text-primary dark:bg-primary/20 dark:text-lavender',
    emerald: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400',
    rose: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400',
    amber: 'bg-accent-soft text-dark dark:bg-accent/15 dark:text-accent',
  };

  return (
    <div className="space-y-6">
      {/* Action bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-semibold text-dark/60 dark:text-white/60">
          جميع الإحصائيات والرسوم البيانية محسوبة مباشرة من قاعدة بيانات Supabase.
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          isLoading={isFetching}
          onClick={() => void refetch()}
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
        >
          تحديث البيانات
        </Button>
      </div>

      {/* 10 Real KPI Cards */}
      <section aria-label="إحصائيات المنصة" className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
        {kpiCards.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.label} padding="sm" className="flex items-center justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <p className="truncate text-[11px] font-bold text-dark/60 dark:text-white/60">
                  {item.label}
                </p>
                <p className="text-2xl font-extrabold text-dark dark:text-white">
                  {item.value.toLocaleString('ar-EG')}
                </p>
              </div>
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${toneStyles[item.tone]}`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
            </Card>
          );
        })}
      </section>

      {/* 4 Interactive Real-Data Charts */}
      <section aria-label="الرسوم البيانية التحليلية" className="grid gap-5 lg:grid-cols-2">
        <AreaTrendChart
          title="تسجيلات المستخدمين عبر الزمن"
          subtitle="عدد الحسابات المسجلة يومياً خلال آخر 14 يوماً"
          data={charts.registrations.map((r) => ({ date: r.date, value: r.count }))}
          color="#7251E8"
          valueLabel="تسجيل"
        />

        <AreaTrendChart
          title="المستخدمون النشطون يومياً (DAU)"
          subtitle={`النشطون شهرياً (MAU): ${stats.monthlyActiveUsers} مستخدم خلال آخر 30 يوماً`}
          data={charts.activeUsers.map((a) => ({ date: a.date, value: a.daily }))}
          color="#10B981"
          valueLabel="مستخدم نشط"
        />

        <AreaTrendChart
          title="اتجاه إنشاء المحاضرات"
          subtitle="عدد المحاضرات المضافة يومياً عبر المنصة"
          data={charts.lectures.map((l) => ({ date: l.date, value: l.count }))}
          color="#F5C76A"
          valueLabel="محاضرة"
        />

        <DualBarChart
          title="نجاح وفشل تسليم الإشعارات"
          subtitle="مقارنة الإشعارات المرسلة بنجاح مقابل الإخفاقات يومياً"
          data={charts.notifications.map((n) => ({
            date: n.date,
            primary: n.sent,
            secondary: n.failed,
          }))}
          primaryLabel="ناجحة"
          secondaryLabel="فاشلة"
        />
      </section>

      {/* 4 Recent Activity Panels */}
      <section aria-label="أحدث الأنشطة" className="grid gap-5 lg:grid-cols-2">
        {/* Recent Users */}
        <Card padding="md" className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-dark dark:text-white">
              أحدث المستخدمين المسجلين
            </h3>
            <Link
              to="/admin/users"
              className="text-xs font-bold text-primary hover:underline dark:text-lavender"
            >
              عرض الكل
            </Link>
          </div>
          {recentActivity.recentUsers.length === 0 ? (
            <p className="py-4 text-center text-xs text-dark/55 dark:text-white/55">
              لا يوجد مستخدمون مسجلون بعد.
            </p>
          ) : (
            <div className="divide-y divide-primary/10 dark:divide-white/[0.06]">
              {recentActivity.recentUsers.map((u) => (
                <div key={u.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-dark dark:text-white">
                      {u.full_name}
                    </p>
                    <p className="truncate text-[11px] text-dark/55 dark:text-white/55" dir="ltr">
                      {u.email}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Badge variant={getRoleBadgeVariant(u.role)} className="px-2 py-0 text-[10px]">
                      {getRoleLabel(u.role)}
                    </Badge>
                    <span className="text-[10px] text-dark/45 dark:text-white/45">
                      {formatArabicShortDate(u.created_at)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Recent Lectures */}
        <Card padding="md" className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-dark dark:text-white">
              أحدث المحاضرات المنشأة
            </h3>
            <Link
              to="/admin/lectures"
              className="text-xs font-bold text-primary hover:underline dark:text-lavender"
            >
              عرض الكل
            </Link>
          </div>
          {recentActivity.recentLectures.length === 0 ? (
            <p className="py-4 text-center text-xs text-dark/55 dark:text-white/55">
              لا توجد محاضرات منشأة بعد.
            </p>
          ) : (
            <div className="divide-y divide-primary/10 dark:divide-white/[0.06]">
              {recentActivity.recentLectures.map((l) => (
                <div key={l.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-dark dark:text-white">
                      {l.title}
                    </p>
                    <p className="truncate text-[11px] text-dark/55 dark:text-white/55">
                      {l.owner_name} • {formatArabicShortDate(l.start_at)}
                    </p>
                  </div>
                  <Badge variant="neutral" className="shrink-0 px-2 py-0 text-[10px]">
                    {l.status === 'upcoming'
                      ? 'قادمة'
                      : l.status === 'completed'
                        ? 'مكتملة'
                        : 'ملغاة'}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Recent Admin Actions */}
        <Card padding="md" className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-dark dark:text-white">
              <FileClock className="h-4 w-4 text-primary dark:text-lavender" />
              <span>آخر الإجراءات الإدارية</span>
            </h3>
            <Link
              to="/admin/audit-logs"
              className="text-xs font-bold text-primary hover:underline dark:text-lavender"
            >
              سجل التدقيق
            </Link>
          </div>
          {recentActivity.recentAdminActions.length === 0 ? (
            <p className="py-4 text-center text-xs text-dark/55 dark:text-white/55">
              لم تُسجل إجراءات إدارية بعد.
            </p>
          ) : (
            <div className="divide-y divide-primary/10 dark:divide-white/[0.06]">
              {recentActivity.recentAdminActions.map((log) => (
                <div key={log.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-dark dark:text-white">
                      {getAuditActionLabel(log.action)}
                    </p>
                    <p className="truncate text-[11px] text-dark/55 dark:text-white/55">
                      بواسطة: {log.actor_name}
                    </p>
                  </div>
                  <span className="shrink-0 text-[10px] text-dark/45 dark:text-white/45">
                    {formatArabicTime(log.created_at)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Latest Notification Failures */}
        <Card padding="md" className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-dark dark:text-white">
              <AlertTriangle className="h-4 w-4 text-rose-500" />
              <span>أحدث إخفاقات الإشعارات</span>
            </h3>
            <Link
              to="/admin/notifications"
              className="text-xs font-bold text-primary hover:underline dark:text-lavender"
            >
              مراقبة الإشعارات
            </Link>
          </div>
          {recentActivity.latestFailures.length === 0 ? (
            <p className="py-4 text-center text-xs text-emerald-600 dark:text-emerald-400">
              ممتاز! لا توجد إخفاقات إشعارات مسجلة حالياً.
            </p>
          ) : (
            <div className="divide-y divide-primary/10 dark:divide-white/[0.06]">
              {recentActivity.latestFailures.map((fail) => (
                <div key={fail.id} className="space-y-1 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-dark dark:text-white">
                      {fail.owner_name} — {formatReminderTypeLabel(fail.reminder_type)}
                    </p>
                    <span className="text-[10px] text-dark/45 dark:text-white/45">
                      {formatArabicShortDate(fail.scheduled_at)}
                    </span>
                  </div>
                  <p className="truncate text-[11px] text-rose-600 dark:text-rose-400">
                    {fail.error_message}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </section>
    </div>
  );
}
