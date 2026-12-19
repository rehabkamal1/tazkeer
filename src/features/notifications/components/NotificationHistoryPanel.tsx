import { useState } from 'react';
import {
  AlarmClock,
  Bell,
  BellRing,
  CheckCheck,
  ExternalLink,
  Trash2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuth } from '@/features/auth/hooks/useAuth';
import {
  useClearNotificationsMutation,
  useDeleteNotificationMutation,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  useSnoozeReminderMutation,
  useUserNotificationsQuery,
} from '@/features/notifications/hooks/useNotifications';
import { formatReminderTypeLabel } from '@/features/notifications/utils/pushBrowser';
import { useToast } from '@/hooks/useToast';
import type { UserNotification } from '@/types/database';
import { cn } from '@/utils/cn';
import { formatArabicShortDate, formatArabicTime } from '@/utils/dateTime';
import { DEFAULT_TIMEZONE } from '@/utils/timezones';

export function NotificationHistoryPanel() {
  const { profile } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const timezone = profile?.timezone || DEFAULT_TIMEZONE;

  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const { data: notifications = [], isLoading } = useUserNotificationsQuery();
  const markReadMutation = useMarkNotificationReadMutation();
  const markAllMutation = useMarkAllNotificationsReadMutation();
  const deleteOneMutation = useDeleteNotificationMutation();
  const clearAllMutation = useClearNotificationsMutation();
  const snoozeMutation = useSnoozeReminderMutation();

  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const visible =
    filter === 'unread'
      ? notifications.filter((n) => !n.is_read)
      : notifications;

  const handleOpenNotification = async (item: UserNotification) => {
    if (!item.is_read) {
      void markReadMutation.mutateAsync(item.id);
    }
    if (item.lecture_id) {
      navigate(`/lectures/${item.lecture_id}`);
    } else if (item.action_url && item.action_url !== '/notifications') {
      navigate(item.action_url);
    }
  };

  const handleSnooze = async (item: UserNotification) => {
    if (!item.lecture_id) return;
    try {
      await snoozeMutation.mutateAsync({ lectureId: item.lecture_id, minutes: 10 });
      toast.success('تم تأجيل التذكير 10 دقائق');
    } catch {
      toast.error('تعذّر تأجيل التذكير لهذه المحاضرة');
    }
  };

  const handleMarkAll = async () => {
    try {
      await markAllMutation.mutateAsync();
      toast.success('تم تحديد جميع الإشعارات كمقروءة');
    } catch {
      toast.error('تعذّر تحديث حالة الإشعارات');
    }
  };

  const handleClearAll = async () => {
    try {
      await clearAllMutation.mutateAsync();
      setConfirmClearOpen(false);
      toast.success('تم مسح سجل الإشعارات بالكامل');
    } catch {
      toast.error('تعذّر مسح سجل الإشعارات');
    }
  };

  return (
    <Card padding="lg" className="space-y-5">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-primary/10 pb-4 dark:border-white/[0.07]">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary-50 text-primary dark:bg-primary/20 dark:text-lavender">
            <BellRing className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-lg font-extrabold text-dark dark:text-white">
              سجل الإشعارات
            </h3>
            <p className="text-xs text-dark/60 dark:text-white/60">
              {unreadCount > 0
                ? `لديك ${unreadCount} إشعار غير مقروء`
                : 'جميع إشعاراتك مقروءة ومحدّثة'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-primary/15 bg-background p-1 dark:border-white/10 dark:bg-dark-bg">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={cn(
                'rounded-lg px-3 py-1 text-xs font-bold transition-colors',
                filter === 'all'
                  ? 'bg-primary text-white'
                  : 'text-dark/65 dark:text-white/65',
              )}
            >
              الكل ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={cn(
                'rounded-lg px-3 py-1 text-xs font-bold transition-colors',
                filter === 'unread'
                  ? 'bg-primary text-white'
                  : 'text-dark/65 dark:text-white/65',
              )}
            >
              غير مقروء ({unreadCount})
            </button>
          </div>

          {unreadCount > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              isLoading={markAllMutation.isPending}
              onClick={() => void handleMarkAll()}
              leftIcon={<CheckCheck className="h-4 w-4" />}
            >
              تحديد الكل كمقروء
            </Button>
          )}

          {notifications.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setConfirmClearOpen(true)}
              leftIcon={<Trash2 className="h-4 w-4 text-rose-500" />}
              className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/30"
            >
              مسح السجل
            </Button>
          )}
        </div>
      </div>

      {/* History List */}
      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full rounded-2xl" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-primary/20 bg-background/60 px-6 py-12 text-center dark:border-white/10 dark:bg-dark-bg/50">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-50 text-primary dark:bg-primary/20 dark:text-lavender">
            <Bell className="h-7 w-7" />
          </div>
          <h4 className="text-base font-extrabold text-dark dark:text-white">
            {filter === 'unread'
              ? 'لا توجد إشعارات غير مقروءة'
              : 'سجل الإشعارات فارغ حالياً'}
          </h4>
          <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-dark/60 dark:text-white/60">
            عند إرسال أي تذكير لمحاضراتك أو إشعار تجريبي سيظهر هنا مع إمكانية الانضمام
            المباشر أو التأجيل.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((item) => (
            <article
              key={item.id}
              onClick={() => void handleOpenNotification(item)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  void handleOpenNotification(item);
                }
              }}
              className={cn(
                'group relative rounded-2xl border p-4 transition-all hover:-translate-y-0.5 hover:shadow-soft',
                item.is_read
                  ? 'border-primary/[0.08] bg-background/40 dark:border-white/[0.06] dark:bg-dark-bg/40'
                  : 'border-primary/25 bg-primary-50/50 dark:border-lavender/30 dark:bg-primary/12',
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <div
                    className={cn(
                      'mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                      item.is_read
                        ? 'bg-dark/5 text-dark/55 dark:bg-white/10 dark:text-white/60'
                        : 'bg-brand-gradient text-white shadow-soft',
                    )}
                  >
                    <BellRing className="h-4 w-4" />
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {!item.is_read && (
                        <span
                          aria-label="غير مقروء"
                          className="h-2 w-2 rounded-full bg-primary dark:bg-accent"
                        />
                      )}
                      <h4 className="text-sm font-extrabold text-dark dark:text-white">
                        {item.title}
                      </h4>
                      <Badge variant="neutral" className="px-2 py-0 text-[10px]">
                        {formatReminderTypeLabel(item.reminder_type)}
                      </Badge>
                    </div>

                    <p className="text-xs leading-relaxed text-dark/70 dark:text-white/70">
                      {item.body}
                    </p>

                    <p className="text-[11px] font-medium text-dark/45 dark:text-white/45">
                      {formatArabicShortDate(item.created_at, timezone)} •{' '}
                      {formatArabicTime(item.created_at, timezone)}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  aria-label="حذف الإشعار"
                  onClick={(e) => {
                    e.stopPropagation();
                    void deleteOneMutation.mutateAsync(item.id);
                  }}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-dark/40 opacity-70 transition-colors hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100 dark:text-white/40 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              {(item.meeting_url || item.lecture_id) && (
                <div
                  className="mt-3 flex flex-wrap items-center gap-2 pr-13"
                  onClick={(e) => e.stopPropagation()}
                >
                  {item.meeting_url && (
                    <a
                      href={item.meeting_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-brand-gradient px-3 py-1.5 text-xs font-bold text-white shadow-soft hover:opacity-95"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>انضم إلى المحاضرة</span>
                    </a>
                  )}

                  {item.lecture_id && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={snoozeMutation.isPending}
                      onClick={() => void handleSnooze(item)}
                      leftIcon={<AlarmClock className="h-3.5 w-3.5" />}
                    >
                      تأجيل 10 دقائق
                    </Button>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        title="مسح سجل الإشعارات"
        description="هل أنت متأكد من مسح جميع الإشعارات في السجل؟ لن يؤثر ذلك على تذكيراتك المجدولة القادمة."
        confirmLabel="مسح الكل"
        isLoading={clearAllMutation.isPending}
        onConfirm={handleClearAll}
      />
    </Card>
  );
}
