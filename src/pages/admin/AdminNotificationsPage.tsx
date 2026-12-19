import { useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  RefreshCw,
  RotateCcw,
  Trash2,
  XCircle,
} from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { DualBarChart } from '@/features/admin/components/AdminCharts';
import {
  useAdminCleanupSubscriptionsMutation,
  useAdminNotificationsQuery,
  useAdminRetryNotificationMutation,
} from '@/features/admin/hooks/useAdmin';
import { formatReminderTypeLabel } from '@/features/notifications/utils/pushBrowser';
import { useToast } from '@/hooks/useToast';
import { formatArabicShortDate, formatArabicTime } from '@/utils/dateTime';

const STATUS_TABS = [
  { id: 'all', label: 'الكل' },
  { id: 'failed', label: 'الفاشلة' },
  { id: 'pending', label: 'قيد الانتظار' },
  { id: 'sent', label: 'المرسلة' },
  { id: 'cancelled', label: 'الملغاة' },
];

export function AdminNotificationsPage() {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('all');

  const { data, isLoading, isError, refetch, isFetching } = useAdminNotificationsQuery({
    page,
    pageSize: 15,
    status,
  });

  const retryMutation = useAdminRetryNotificationMutation();
  const cleanupMutation = useAdminCleanupSubscriptionsMutation();

  const handleRetry = async (jobId: string) => {
    try {
      await retryMutation.mutateAsync(jobId);
      toast.success('تمت إعادة جدولة المهمة الفاشلة بأمان دون تكرار');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'تعذّر إعادة المحاولة');
    }
  };

  const handleCleanup = async () => {
    try {
      const res = await cleanupMutation.mutateAsync();
      toast.success(`تم تنظيف ${res.removedCount} اشتراك غير نشط`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'تعذّر تنظيف الاشتراكات');
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-5">
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-3xl" />
          ))}
        </div>
        <Skeleton className="h-64 rounded-3xl" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Alert variant="error" title="تعذّر تحميل مراقبة الإشعارات">
        <Button size="sm" variant="outline" className="mt-2" onClick={() => void refetch()}>
          إعادة المحاولة
        </Button>
      </Alert>
    );
  }

  const { stats, trends, items, total, totalPages, suspiciousSubscriptions } = data;

  return (
    <div className="space-y-6">
      {/* Stats Row */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
        <Card padding="sm" className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-dark/55 dark:text-white/55">إجمالي المهام</p>
            <p className="mt-1 text-2xl font-extrabold">{stats.total}</p>
          </div>
          <BellRing className="h-6 w-6 text-primary dark:text-lavender" />
        </Card>

        <Card padding="sm" className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-dark/55 dark:text-white/55">قيد الانتظار</p>
            <p className="mt-1 text-2xl font-extrabold text-amber-600 dark:text-accent">
              {stats.pending}
            </p>
          </div>
          <Clock3 className="h-6 w-6 text-amber-500" />
        </Card>

        <Card padding="sm" className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-dark/55 dark:text-white/55">مرسلة بنجاح</p>
            <p className="mt-1 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
              {stats.sent}
            </p>
          </div>
          <CheckCircle2 className="h-6 w-6 text-emerald-500" />
        </Card>

        <Card padding="sm" className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-dark/55 dark:text-white/55">فاشلة</p>
            <p className="mt-1 text-2xl font-extrabold text-rose-600 dark:text-rose-400">
              {stats.failed}
            </p>
          </div>
          <AlertTriangle className="h-6 w-6 text-rose-500" />
        </Card>

        <Card padding="sm" className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-dark/55 dark:text-white/55">ملغاة</p>
            <p className="mt-1 text-2xl font-extrabold text-dark/70 dark:text-white/70">
              {stats.cancelled}
            </p>
          </div>
          <XCircle className="h-6 w-6 text-dark/45 dark:text-white/45" />
        </Card>
      </div>

      {/* Trends & Subscription Health */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <DualBarChart
            title="اتجاهات تسليم الإشعارات (آخر 14 يوماً)"
            subtitle="نجاح الإرسال مقابل الإخفاقات — دون كشف أي مفاتيح أو بيانات اشتراك سرية"
            data={trends.map((t) => ({ date: t.date, primary: t.sent, secondary: t.failed }))}
            primaryLabel="مرسلة"
            secondaryLabel="فاشلة"
          />
        </div>

        <Card padding="md" className="space-y-4 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold">صحة اشتراكات Web Push</h3>
              <p className="text-xs text-dark/55 dark:text-white/55">
                نشطة: {stats.activeSubscriptions} • غير نشطة: {stats.inactiveSubscriptions}
              </p>
            </div>
            {stats.inactiveSubscriptions > 0 && (
              <Button
                size="sm"
                variant="outline"
                isLoading={cleanupMutation.isPending}
                onClick={() => void handleCleanup()}
                leftIcon={<Trash2 className="h-3.5 w-3.5" />}
              >
                تنظيف
              </Button>
            )}
          </div>

          {suspiciousSubscriptions.length === 0 ? (
            <p className="rounded-2xl bg-emerald-50/70 p-4 text-center text-xs font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
              جميع اشتراكات الأجهزة المسجلة نشطة وسليمة.
            </p>
          ) : (
            <div className="max-h-44 space-y-2 overflow-y-auto">
              {suspiciousSubscriptions.map((sub) => (
                <div
                  key={sub.id}
                  className="flex items-center justify-between rounded-xl bg-background/70 px-3 py-2 text-xs dark:bg-dark-bg/50"
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold">{sub.owner_name}</p>
                    <p className="truncate text-[11px] text-dark/55 dark:text-white/55">
                      {sub.device_name}
                    </p>
                  </div>
                  <Badge variant="neutral">{sub.is_active ? 'خامل +45 يوم' : 'منتهي'}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Filter Bar & Jobs Table */}
      <Card padding="none" className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-primary/10 px-4 py-3.5 dark:border-white/[0.06]">
          <div className="flex flex-wrap gap-1.5">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setStatus(tab.id);
                  setPage(1);
                }}
                className={
                  status === tab.id
                    ? 'rounded-xl bg-primary px-3 py-1.5 text-xs font-extrabold text-white'
                    : 'rounded-xl bg-background px-3 py-1.5 text-xs font-bold text-dark/65 hover:text-primary dark:bg-dark-bg dark:text-white/70'
                }
              >
                {tab.label}
              </button>
            ))}
          </div>

          <Button
            size="sm"
            variant="outline"
            isLoading={isFetching}
            onClick={() => void refetch()}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            تحديث
          </Button>
        </div>

        {/* Mobile Cards (< lg) — Zero horizontal scroll */}
        <div className="divide-y divide-primary/[0.08] lg:hidden dark:divide-white/[0.06]">
          {items.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-dark/55 dark:text-white/55">
              لا توجد مهام إشعارات مطابقة لهذا التصنيف.
            </p>
          ) : (
            items.map((job) => (
              <div key={job.id} className="space-y-2 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-extrabold text-dark dark:text-white">
                      {job.lecture_title}
                    </p>
                    <p className="truncate text-[11px] text-dark/55 dark:text-white/55">
                      {job.owner_name} • {formatReminderTypeLabel(job.reminder_type)}
                    </p>
                  </div>
                  <Badge
                    variant={
                      job.status === 'sent'
                        ? 'success'
                        : job.status === 'pending'
                          ? 'primary'
                          : 'neutral'
                    }
                  >
                    {job.status}
                  </Badge>
                </div>
                <p className="text-[11px] text-dark/60 dark:text-white/60">
                  {formatArabicShortDate(job.scheduled_at)} • {formatArabicTime(job.scheduled_at)}{' '}
                  ({job.attempts}/{job.max_attempts})
                </p>
                {job.error_message && (
                  <p className="break-words text-[11px] text-rose-600 dark:text-rose-400">
                    {job.error_message}
                  </p>
                )}
                {job.status === 'failed' && (
                  <Button
                    size="sm"
                    variant="secondary"
                    isLoading={retryMutation.isPending}
                    onClick={() => void handleRetry(job.id)}
                    leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                  >
                    إعادة المحاولة
                  </Button>
                )}
              </div>
            ))
          )}
        </div>

        <div className="hidden w-full lg:block">
          <table className="w-full table-auto text-right text-xs">
            <thead className="border-b border-primary/10 bg-primary-50/50 text-dark/70 dark:border-white/[0.06] dark:bg-dark-elevated/50 dark:text-white/70">
              <tr>
                <th className="px-4 py-3 font-extrabold">المحاضرة والمستخدم</th>
                <th className="px-4 py-3 font-extrabold">النوع</th>
                <th className="px-4 py-3 font-extrabold">وقت الجدولة</th>
                <th className="px-4 py-3 font-extrabold">الحالة</th>
                <th className="px-4 py-3 font-extrabold">المحاولات / الخطأ الآمن</th>
                <th className="px-4 py-3 font-extrabold">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-primary/[0.08] dark:divide-white/[0.06]">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-dark/55 dark:text-white/55">
                    لا توجد مهام إشعارات مطابقة لهذا التصنيف.
                  </td>
                </tr>
              ) : (
                items.map((job) => (
                  <tr key={job.id} className="hover:bg-primary-50/30 dark:hover:bg-white/[0.02]">
                    <td className="px-4 py-3">
                      <p className="font-bold text-dark dark:text-white">{job.lecture_title}</p>
                      <p className="text-[11px] text-dark/55 dark:text-white/55">
                        {job.owner_name}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="neutral">
                        {formatReminderTypeLabel(job.reminder_type)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-dark/70 dark:text-white/70">
                      {formatArabicShortDate(job.scheduled_at)} • {formatArabicTime(job.scheduled_at)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          job.status === 'sent'
                            ? 'success'
                            : job.status === 'pending'
                              ? 'primary'
                              : 'neutral'
                        }
                      >
                        {job.status}
                      </Badge>
                    </td>
                    <td className="max-w-xs px-4 py-3">
                      <p className="text-[11px] font-semibold">
                        {job.attempts} / {job.max_attempts}
                      </p>
                      {job.error_message && (
                        <p className="truncate text-[11px] text-rose-600 dark:text-rose-400">
                          {job.error_message}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {job.status === 'failed' ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          isLoading={retryMutation.isPending}
                          onClick={() => void handleRetry(job.id)}
                          leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                        >
                          إعادة المحاولة
                        </Button>
                      ) : (
                        <span className="text-[11px] text-dark/40 dark:text-white/40">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-primary/10 px-4 py-3 dark:border-white/[0.06]">
            <span className="text-xs text-dark/60 dark:text-white/60">إجمالي: {total}</span>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                leftIcon={<ChevronRight className="h-4 w-4" />}
              >
                السابق
              </Button>
              <span className="text-xs font-bold">
                {page} / {totalPages}
              </span>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                rightIcon={<ChevronLeft className="h-4 w-4" />}
              >
                التالي
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
