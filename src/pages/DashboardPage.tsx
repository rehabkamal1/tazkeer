import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  BellOff,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Download,
  ExternalLink,
  Plus,
  Repeat,
  Sparkles,
  Timer,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuth } from '@/features/auth/hooks/useAuth';
import {
  computeDashboardStatistics,
  resolveLectureReminderStatus,
} from '@/features/dashboard/utils/dashboardStats';
import { DeleteLectureDialog } from '@/features/lectures/components/DeleteLectureDialog';
import { LectureDetailsModal } from '@/features/lectures/components/LectureDetailsModal';
import { LectureFormModal } from '@/features/lectures/components/LectureFormModal';
import { useDashboardLecturesQuery } from '@/features/lectures/hooks/useLectures';
import { useNotificationSettingsQuery } from '@/features/notifications/hooks/useNotifications';
import { usePwaInstall } from '@/hooks/usePwaInstall';
import type { LectureWithSubject } from '@/types/database';
import { cn } from '@/utils/cn';
import { resolveLectureColor } from '@/utils/colors';
import {
  formatArabicCountdown,
  formatArabicDateFromDateStr,
  formatArabicShortDate,
  formatArabicTime,
  getDisplayLectureStatus,
  getTodayDateStr,
} from '@/utils/dateTime';
import { DEFAULT_TIMEZONE, getArabicTimeGreeting } from '@/utils/timezones';

type StatModalType = 'today_all' | 'today_completed' | 'today_remaining' | 'all_upcoming' | null;
type FeedTab = 'today' | 'upcoming';

export function DashboardPage() {
  const { user, profile } = useAuth();
  const { canInstall, promptInstall } = usePwaInstall();

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [activeTab, setActiveTab] = useState<FeedTab>('today');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingLecture, setEditingLecture] = useState<LectureWithSubject | null>(null);
  const [selectedLecture, setSelectedLecture] = useState<LectureWithSubject | null>(null);
  const [deletingLecture, setDeletingLecture] = useState<LectureWithSubject | null>(null);
  const [activeStatModal, setActiveStatModal] = useState<StatModalType>(null);

  const {
    data: lectures = [],
    isLoading,
    isError,
    refetch,
  } = useDashboardLecturesQuery();
  const { data: notificationSettings } = useNotificationSettingsQuery();

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  const fullName =
    profile?.full_name ||
    (typeof user?.user_metadata?.full_name === 'string' && user.user_metadata.full_name) ||
    user?.email?.split('@')[0] ||
    'مستخدم تذكير';

  const timezone = profile?.timezone || DEFAULT_TIMEZONE;
  const todayDateStr = getTodayDateStr(timezone, new Date(nowMs));
  const greeting = getArabicTimeGreeting();

  const stats = useMemo(
    () => computeDashboardStatistics(lectures, timezone, nowMs),
    [lectures, timezone, nowMs],
  );

  const openQuickAdd = () => {
    setEditingLecture(null);
    setIsFormOpen(true);
  };

  const openEdit = (lecture: LectureWithSubject) => {
    setEditingLecture(lecture);
    setIsFormOpen(true);
  };

  const handleOpenLectureFromModal = (lecture: LectureWithSubject) => {
    setActiveStatModal(null);
    setSelectedLecture(lecture);
  };

  const nextStatus = stats.nextLecture
    ? getDisplayLectureStatus(stats.nextLecture, nowMs)
    : null;

  const statModalConfig = useMemo(() => {
    if (activeStatModal === 'today_all') {
      return {
        title: `محاضرات اليوم (${stats.todayCount})`,
        subtitle: 'مرتّبة حسب الميعاد — اضغط على أي محاضرة للتفاصيل',
        items: stats.todayLectures,
        showDate: false,
        emptyText: 'لا توجد محاضرات مجدولة لليوم.',
      };
    }
    if (activeStatModal === 'today_completed') {
      return {
        title: `المكتملة اليوم (${stats.todayCompletedCount})`,
        subtitle: `إجمالي المكتملة في حسابك: ${stats.completedCount}`,
        items: stats.todayCompletedLectures,
        showDate: false,
        emptyText: 'لم تكتمل أي محاضرة اليوم بعد.',
      };
    }
    if (activeStatModal === 'today_remaining') {
      return {
        title: `المتبقية اليوم (${stats.todayRemainingCount})`,
        subtitle: 'مرتّبة من الأقرب للأبعد',
        items: stats.todayRemainingLectures,
        showDate: false,
        emptyText: 'أنهيت جميع محاضرات اليوم.',
      };
    }
    if (activeStatModal === 'all_upcoming') {
      return {
        title: `المحاضرات القادمة (${stats.totalUpcomingCount})`,
        subtitle: 'مرتّبة زمنياً من الأقرب فالأقرب',
        items: stats.upcomingLectures,
        showDate: true,
        emptyText: 'لا توجد محاضرات قادمة حالياً.',
      };
    }
    return null;
  }, [activeStatModal, stats]);

  const renderCleanLectureRow = (
    lecture: LectureWithSubject,
    showDate = false,
    onSelect: (lec: LectureWithSubject) => void = setSelectedLecture,
  ) => {
    const color = resolveLectureColor(lecture.color, lecture.subject?.color);
    const displayStatus = getDisplayLectureStatus(lecture, nowMs);
    const isCompleted = displayStatus === 'completed';
    const isOngoing = displayStatus === 'ongoing';
    const reminderBadge = resolveLectureReminderStatus(lecture, notificationSettings);

    return (
      <div
        key={lecture.id}
        className={cn(
          'group flex items-center justify-between gap-3 rounded-2xl border border-transparent px-3.5 py-3 transition-all hover:border-primary/15 hover:bg-background/80 dark:hover:border-white/[0.08] dark:hover:bg-white/[0.03]',
          isOngoing && 'border-accent/50 bg-accent/5 dark:bg-accent/10',
          isCompleted && 'opacity-60',
        )}
      >
        <button
          type="button"
          onClick={() => onSelect(lecture)}
          className="flex min-w-0 flex-1 items-center gap-3 text-right focus:outline-none"
        >
          {/* Subject Color Indicator */}
          <span
            aria-hidden="true"
            className="h-10 w-1 shrink-0 rounded-full"
            style={{ backgroundColor: color }}
          />

          {/* Content */}
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center gap-2">
              <p className="truncate text-sm font-extrabold text-dark group-hover:text-primary dark:text-white dark:group-hover:text-lavender">
                {lecture.title}
              </p>
              {isOngoing && <Badge variant="accent">الآن</Badge>}
              {isCompleted && (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
              )}
              {lecture.recurrence_group_id && (
                <Repeat className="h-3 w-3 shrink-0 text-dark/40 dark:text-white/40" />
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-dark/60 dark:text-white/60">
              <span className="font-bold text-dark/80 dark:text-white/80">
                {showDate ? `${formatArabicShortDate(lecture.start_at, timezone)} • ` : ''}
                {formatArabicTime(lecture.start_at, timezone)} –{' '}
                {formatArabicTime(lecture.end_at, timezone)}
              </span>

              {lecture.subject && (
                <span className="inline-flex items-center gap-1">
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: lecture.subject.color }}
                  />
                  <span>{lecture.subject.name}</span>
                </span>
              )}

              {lecture.instructor && <span>• {lecture.instructor}</span>}

              <span className="inline-flex items-center gap-0.5 text-[11px] opacity-75">
                {reminderBadge.active ? (
                  <Bell className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <BellOff className="h-3 w-3" />
                )}
              </span>
            </div>
          </div>
        </button>

        {/* Minimal Right Action */}
        <div className="flex shrink-0 items-center gap-2">
          {lecture.meeting_url && !isCompleted ? (
            <a
              href={lecture.meeting_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-xl bg-primary px-3 py-1.5 text-xs font-extrabold text-white shadow-soft transition-opacity hover:opacity-90"
            >
              <span>انضم</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          ) : (
            <button
              type="button"
              onClick={() => onSelect(lecture)}
              aria-label={`تفاصيل ${lecture.title}`}
              className="flex h-8 w-8 items-center justify-center rounded-xl text-dark/40 transition-colors group-hover:bg-primary-50 group-hover:text-primary dark:text-white/40 dark:group-hover:bg-white/[0.06] dark:group-hover:text-lavender"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    );
  };

  const activeList = activeTab === 'today' ? stats.todayLectures : stats.upcomingLectures;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {/* 1. Calm, Minimal Header — Zero Clutter */}
      <header className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="min-w-0 space-y-0.5">
          <p className="text-xs font-bold text-primary dark:text-lavender">
            {formatArabicDateFromDateStr(todayDateStr)}
          </p>
          <h2 className="truncate text-xl font-extrabold text-dark sm:text-2xl dark:text-white">
            {greeting}، {fullName} 👋
          </h2>
        </div>

        <Button
          type="button"
          variant="primary"
          size="md"
          onClick={openQuickAdd}
          leftIcon={<Plus className="h-4 w-4" />}
        >
          إضافة محاضرة سريعة
        </Button>
      </header>

      {isError && (
        <Alert variant="error" title="تعذّر تحميل بيانات لوحة التحكم">
          <div className="mt-2 flex items-center gap-3">
            <span>تحقّق من الاتصال بـ Supabase ومن تطبيق الترحيلات.</span>
            <Button type="button" size="sm" variant="outline" onClick={() => void refetch()}>
              إعادة المحاولة
            </Button>
          </div>
        </Alert>
      )}

      {/* 2. Single-Focus Next Lecture Spotlight (Slim & High-Signal) */}
      {!isLoading && stats.nextLecture && (
        <div className="relative overflow-hidden rounded-3xl bg-brand-gradient p-4 text-white shadow-glow sm:p-5">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-12 -top-12 h-36 w-36 rounded-full bg-white/15 blur-2xl"
          />

          <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={() => setSelectedLecture(stats.nextLecture)}
              className="min-w-0 flex-1 space-y-1 text-right focus:outline-none"
            >
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-white/90">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 backdrop-blur-sm">
                  <Timer className="h-3.5 w-3.5 text-accent" />
                  <span>
                    {nextStatus === 'ongoing'
                      ? 'جارية الآن'
                      : `المحاضرة القادمة • ${formatArabicCountdown(
                          stats.nextLecture.start_at,
                          nowMs,
                        )}`}
                  </span>
                </span>
                {stats.nextLecture.subject && (
                  <span className="text-white/80">{stats.nextLecture.subject.name}</span>
                )}
              </div>

              <h3 className="truncate text-base font-extrabold sm:text-lg">
                {stats.nextLecture.title}
              </h3>

              <p className="text-xs text-white/80">
                {formatArabicShortDate(stats.nextLecture.start_at, timezone)} •{' '}
                {formatArabicTime(stats.nextLecture.start_at, timezone)} –{' '}
                {formatArabicTime(stats.nextLecture.end_at, timezone)}
                {stats.nextLecture.instructor ? ` • ${stats.nextLecture.instructor}` : ''}
              </p>
            </button>

            <div className="flex shrink-0 items-center gap-2">
              {stats.nextLecture.meeting_url && (
                <a
                  href={stats.nextLecture.meeting_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-extrabold text-primary shadow-soft transition-opacity hover:opacity-95"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>انضم الآن</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => setSelectedLecture(stats.nextLecture)}
                className="rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-bold text-white backdrop-blur-sm transition-colors hover:bg-white/20"
              >
                التفاصيل
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. Compact Interactive Summary Strip (Every Pill Clickable) */}
      {isLoading ? (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-16 rounded-2xl" />
          ))}
        </div>
      ) : (
        <section
          aria-label="ملخص سريع"
          className="grid grid-cols-2 gap-2.5 sm:grid-cols-4"
        >
          <button
            type="button"
            onClick={() => setActiveStatModal('today_all')}
            className="flex items-center justify-between rounded-2xl border border-primary/10 bg-surface px-3.5 py-3 text-right transition-all hover:border-primary/35 hover:shadow-soft dark:border-white/[0.07] dark:bg-dark-surface"
          >
            <div>
              <p className="text-[11px] font-semibold text-dark/60 dark:text-white/60">
                إجمالي محاضرات اليوم
              </p>
              <p className="text-xl font-extrabold text-dark dark:text-white">
                {stats.todayCount}
              </p>
            </div>
            <span className="h-2.5 w-2.5 rounded-full bg-primary" />
          </button>

          <button
            type="button"
            onClick={() => setActiveStatModal('today_remaining')}
            className="flex items-center justify-between rounded-2xl border border-primary/10 bg-surface px-3.5 py-3 text-right transition-all hover:border-accent/60 hover:shadow-soft dark:border-white/[0.07] dark:bg-dark-surface"
          >
            <div>
              <p className="text-[11px] font-semibold text-dark/60 dark:text-white/60">
                المتبقية اليوم
              </p>
              <p className="text-xl font-extrabold text-dark dark:text-white">
                {stats.todayRemainingCount}
              </p>
            </div>
            <span className="h-2.5 w-2.5 rounded-full bg-accent" />
          </button>

          <button
            type="button"
            onClick={() => setActiveStatModal('today_completed')}
            className="flex items-center justify-between rounded-2xl border border-primary/10 bg-surface px-3.5 py-3 text-right transition-all hover:border-emerald-400/50 hover:shadow-soft dark:border-white/[0.07] dark:bg-dark-surface"
          >
            <div>
              <p className="text-[11px] font-semibold text-dark/60 dark:text-white/60">
                المكتملة اليوم
              </p>
              <p className="text-xl font-extrabold text-dark dark:text-white">
                {stats.todayCompletedCount}
              </p>
            </div>
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
          </button>

          <button
            type="button"
            onClick={() => setActiveStatModal('all_upcoming')}
            className="flex items-center justify-between rounded-2xl border border-primary/10 bg-surface px-3.5 py-3 text-right transition-all hover:border-primary/35 hover:shadow-soft dark:border-white/[0.07] dark:bg-dark-surface"
          >
            <div>
              <p className="text-[11px] font-semibold text-dark/60 dark:text-white/60">
                كل القادمة
              </p>
              <p className="text-xl font-extrabold text-dark dark:text-white">
                {stats.totalUpcomingCount}
              </p>
            </div>
            <ArrowLeft className="h-4 w-4 text-dark/40 dark:text-white/40" />
          </button>
        </section>
      )}

      {/* 4. ONE Focused Schedule Card (Tabbed: Today sorted by time | Upcoming) */}
      <Card padding="md" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-primary/10 pb-3.5 dark:border-white/[0.06]">
          {/* Segmented Switcher */}
          <div
            role="tablist"
            aria-label="عرض الجدول"
            className="inline-flex rounded-xl bg-background p-1 dark:bg-dark-bg"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'today'}
              onClick={() => setActiveTab('today')}
              className={cn(
                'rounded-lg px-3.5 py-1.5 text-xs font-extrabold transition-all',
                activeTab === 'today'
                  ? 'bg-surface text-primary shadow-sm dark:bg-dark-surface dark:text-lavender'
                  : 'text-dark/60 hover:text-dark dark:text-white/60 dark:hover:text-white',
              )}
            >
              اليوم ({stats.todayCount})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'upcoming'}
              onClick={() => setActiveTab('upcoming')}
              className={cn(
                'rounded-lg px-3.5 py-1.5 text-xs font-extrabold transition-all',
                activeTab === 'upcoming'
                  ? 'bg-surface text-primary shadow-sm dark:bg-dark-surface dark:text-lavender'
                  : 'text-dark/60 hover:text-dark dark:text-white/60 dark:hover:text-white',
              )}
            >
              القادمة ({stats.totalUpcomingCount})
            </button>
          </div>

          <Link
            to="/calendar"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline dark:text-lavender"
          >
            <CalendarDays className="h-3.5 w-3.5" />
            <span>الجدول الأسبوعي</span>
          </Link>
        </div>

        {isLoading ? (
          <div className="space-y-2.5">
            <Skeleton className="h-16 w-full rounded-2xl" />
            <Skeleton className="h-16 w-full rounded-2xl" />
            <Skeleton className="h-16 w-full rounded-2xl" />
          </div>
        ) : activeList.length === 0 ? (
          <div className="space-y-4 py-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-primary dark:bg-primary/20 dark:text-lavender">
              {activeTab === 'today' ? (
                <Sparkles className="h-6 w-6" />
              ) : (
                <Clock3 className="h-6 w-6" />
              )}
            </div>

            <div className="space-y-1">
              <h3 className="text-sm font-extrabold text-dark dark:text-white">
                {activeTab === 'today'
                  ? 'لا توجد محاضرات اليوم'
                  : 'لا توجد محاضرات قادمة مجدولة'}
              </h3>
              <p className="mx-auto max-w-xs text-xs text-dark/60 dark:text-white/60">
                {activeTab === 'today' && stats.nextScheduledDay
                  ? `أقرب يوم مجدول هو ${formatArabicDateFromDateStr(
                      stats.nextScheduledDay.dateStr,
                    )} (${stats.nextScheduledDay.lectures.length} محاضرات).`
                  : 'أضف محاضرتك الأولى الآن ليتم ترتيبها وتذكيرك في موعدها.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={openQuickAdd}
                leftIcon={<Plus className="h-4 w-4" />}
              >
                إضافة محاضرة
              </Button>
              {activeTab === 'today' && stats.totalUpcomingCount > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveTab('upcoming')}
                >
                  عرض القادمة ({stats.totalUpcomingCount})
                </Button>
              )}
            </div>
          </div>
        ) : (
          <div className="divide-y divide-primary/[0.06] dark:divide-white/[0.05]">
            {(activeTab === 'today' ? activeList : activeList.slice(0, 10)).map((lecture) =>
              renderCleanLectureRow(lecture, activeTab === 'upcoming'),
            )}
          </div>
        )}
      </Card>

      {/* Subtle Optional PWA Install Strip */}
      {canInstall && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/15 bg-primary-50/60 px-4 py-3 dark:border-lavender/20 dark:bg-dark-surface">
          <div className="flex items-center gap-2.5 text-xs font-bold text-dark dark:text-white">
            <Download className="h-4 w-4 text-primary dark:text-lavender" />
            <span>ثبّت «تذكير» كتطبيق على جهازك للوصول الفوري</span>
          </div>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => void promptInstall()}
          >
            تثبيت
          </Button>
        </div>
      )}

      {/* Interactive Stat Breakdown Modal */}
      <Modal
        isOpen={Boolean(statModalConfig)}
        onClose={() => setActiveStatModal(null)}
        title={statModalConfig?.title ?? ''}
        subtitle={statModalConfig?.subtitle}
        size="lg"
      >
        {statModalConfig && (
          <div className="space-y-3">
            {statModalConfig.items.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-primary/20 bg-background/70 px-5 py-8 text-center dark:border-white/10 dark:bg-dark-bg/50">
                <p className="text-sm font-bold text-dark dark:text-white">
                  {statModalConfig.emptyText}
                </p>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setActiveStatModal(null);
                    openQuickAdd();
                  }}
                  leftIcon={<Plus className="h-4 w-4" />}
                  className="mt-3"
                >
                  إضافة محاضرة
                </Button>
              </div>
            ) : (
              <div className="max-h-[60vh] divide-y divide-primary/[0.07] overflow-y-auto dark:divide-white/[0.06]">
                {statModalConfig.items.map((lec) =>
                  renderCleanLectureRow(
                    lec,
                    statModalConfig.showDate,
                    handleOpenLectureFromModal,
                  ),
                )}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Modals */}
      <LectureFormModal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingLecture(null);
        }}
        editingLecture={editingLecture}
      />

      <LectureDetailsModal
        lecture={selectedLecture}
        onClose={() => setSelectedLecture(null)}
        onEdit={openEdit}
        onDelete={setDeletingLecture}
      />

      <DeleteLectureDialog
        lecture={deletingLecture}
        onClose={() => setDeletingLecture(null)}
      />
    </div>
  );
}
