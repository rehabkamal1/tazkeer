import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  BellOff,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Download,
  ExternalLink,
  Pencil,
  Plus,
  Repeat,
  Sparkles,
  Timer,
  User,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { WelcomeBanner } from '@/features/dashboard/components/WelcomeBanner';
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
  formatDurationMinutes,
  getDisplayLectureStatus,
} from '@/utils/dateTime';
import { DEFAULT_TIMEZONE } from '@/utils/timezones';

export function DashboardPage() {
  const { user, profile } = useAuth();
  const { canInstall, promptInstall } = usePwaInstall();

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingLecture, setEditingLecture] = useState<LectureWithSubject | null>(null);
  const [selectedLecture, setSelectedLecture] = useState<LectureWithSubject | null>(null);
  const [deletingLecture, setDeletingLecture] = useState<LectureWithSubject | null>(null);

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

  const nextStatus = stats.nextLecture
    ? getDisplayLectureStatus(stats.nextLecture, nowMs)
    : null;

  const renderTimelineCard = (lecture: LectureWithSubject, showDate = false) => {
    const color = resolveLectureColor(lecture.color, lecture.subject?.color);
    const displayStatus = getDisplayLectureStatus(lecture, nowMs);
    const isCompleted = displayStatus === 'completed';
    const isOngoing = displayStatus === 'ongoing';
    const reminderBadge = resolveLectureReminderStatus(lecture, notificationSettings);

    return (
      <div
        key={lecture.id}
        className={cn(
          'group relative overflow-hidden rounded-2xl border border-primary/10 bg-surface p-4 transition-all hover:border-primary/25 hover:shadow-soft dark:border-white/[0.07] dark:bg-dark-surface/90',
          isCompleted && 'opacity-70',
          isOngoing && 'border-accent/60 ring-1 ring-accent/35',
        )}
      >
        {/* Subject color bar */}
        <span
          aria-hidden="true"
          className="absolute inset-y-3 right-0 w-1 rounded-l-full"
          style={{ backgroundColor: color }}
        />

        <div className="flex flex-col gap-3 pr-2.5 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={() => setSelectedLecture(lecture)}
            className="min-w-0 flex-1 space-y-1.5 text-right focus:outline-none"
          >
            {/* Top metadata pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              {lecture.subject && (
                <span
                  className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
                  style={{ backgroundColor: lecture.subject.color }}
                >
                  {lecture.subject.name}
                </span>
              )}

              {isOngoing ? (
                <Badge variant="accent">جارية الآن</Badge>
              ) : isCompleted ? (
                <Badge variant="success">مكتملة</Badge>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-primary-50 px-2.5 py-0.5 text-[11px] font-extrabold text-primary dark:bg-primary/20 dark:text-lavender">
                  <Timer className="h-3 w-3" />
                  <span>{formatArabicCountdown(lecture.start_at, nowMs)}</span>
                </span>
              )}

              {/* Reminder Status */}
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold',
                  reminderBadge.active
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'bg-dark/5 text-dark/55 dark:bg-white/[0.06] dark:text-white/55',
                )}
              >
                {reminderBadge.active ? (
                  <Bell className="h-3 w-3" />
                ) : (
                  <BellOff className="h-3 w-3" />
                )}
                <span>{reminderBadge.label}</span>
              </span>
            </div>

            {/* Title */}
            <h4 className="truncate text-base font-extrabold text-dark dark:text-white">
              {lecture.title}
            </h4>

            {/* Time + Instructor + Recurrence */}
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs text-dark/65 dark:text-white/65">
              <span className="inline-flex items-center gap-1 font-semibold text-dark/80 dark:text-white/80">
                <Clock3 className="h-3.5 w-3.5 text-primary dark:text-lavender" />
                <span>
                  {showDate ? `${formatArabicShortDate(lecture.start_at, timezone)} • ` : ''}
                  {formatArabicTime(lecture.start_at, timezone)} —{' '}
                  {formatArabicTime(lecture.end_at, timezone)}
                </span>
                <span className="text-dark/45 dark:text-white/45">
                  ({formatDurationMinutes(lecture.start_at, lecture.end_at)})
                </span>
              </span>

              {lecture.instructor && (
                <span className="inline-flex items-center gap-1">
                  <User className="h-3.5 w-3.5 text-dark/45 dark:text-white/45" />
                  <span>{lecture.instructor}</span>
                </span>
              )}

              {lecture.recurrence_group_id && (
                <span className="inline-flex items-center gap-1 text-primary/80 dark:text-lavender">
                  <Repeat className="h-3 w-3" />
                  <span>متكررة</span>
                </span>
              )}
            </div>
          </button>

          {/* Actions */}
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {lecture.meeting_url && !isCompleted && (
              <a
                href={lecture.meeting_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-gradient px-3.5 py-2 text-xs font-extrabold text-white shadow-soft transition-opacity hover:opacity-95"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>انضم الآن</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => openEdit(lecture)}
              aria-label={`تعديل ${lecture.title}`}
              className="inline-flex items-center gap-1 rounded-xl border border-primary/15 bg-background/80 px-2.5 py-2 text-xs font-bold text-dark/75 transition-colors hover:border-primary/40 hover:text-primary dark:border-white/10 dark:bg-dark-elevated dark:text-white/80 dark:hover:text-lavender"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>تعديل</span>
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <WelcomeBanner
        fullName={fullName}
        timezone={timezone}
        todayCount={stats.todayCount}
        onQuickAdd={openQuickAdd}
      />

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

      {/* Today's Summary KPI Strip */}
      {isLoading ? (
        <section
          aria-label="جاري تحميل ملخص اليوم"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} padding="md" className="space-y-3">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-8 w-16" />
              <Skeleton className="h-3 w-32" />
            </Card>
          ))}
        </section>
      ) : (
        <section
          aria-label="ملخص جدول اليوم"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {/* Total lectures today */}
          <Card padding="md" className="flex items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-dark/60 dark:text-white/60">
                إجمالي محاضرات اليوم
              </p>
              <p className="text-3xl font-extrabold text-dark dark:text-white">
                {stats.todayCount}
              </p>
              <p className="text-[11px] text-dark/50 dark:text-white/50">
                إجمالي القادمة: {stats.totalUpcomingCount}
              </p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-primary dark:bg-dark-elevated dark:text-lavender">
              <CalendarClock className="h-6 w-6" aria-hidden="true" />
            </div>
          </Card>

          {/* Completed today */}
          <Card padding="md" className="flex items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-dark/60 dark:text-white/60">
                المكتملة اليوم
              </p>
              <p className="text-3xl font-extrabold text-dark dark:text-white">
                {stats.todayCompletedCount}
              </p>
              <p className="text-[11px] text-dark/50 dark:text-white/50">
                إجمالي المكتملة: {stats.completedCount}
              </p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>
          </Card>

          {/* Remaining today */}
          <Card padding="md" className="flex items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-dark/60 dark:text-white/60">
                المتبقية اليوم
              </p>
              <p className="text-3xl font-extrabold text-dark dark:text-white">
                {stats.todayRemainingCount}
              </p>
              <Link
                to="/calendar"
                className="inline-block text-[11px] font-bold text-primary hover:underline dark:text-lavender"
              >
                فتح الجدول الأسبوعي
              </Link>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-dark dark:bg-accent/15 dark:text-accent">
              <Clock3 className="h-6 w-6" aria-hidden="true" />
            </div>
          </Card>

          {/* Next Upcoming Lecture Countdown */}
          <Card padding="md" className="flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-dark/60 dark:text-white/60">
                المحاضرة القادمة
              </p>
              <Timer className="h-4 w-4 text-primary dark:text-lavender" aria-hidden="true" />
            </div>

            {stats.nextLecture ? (
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => setSelectedLecture(stats.nextLecture)}
                  className="block max-w-full truncate text-right text-sm font-extrabold text-dark hover:text-primary dark:text-white dark:hover:text-lavender"
                >
                  {stats.nextLecture.title}
                </button>
                <p className="text-base font-extrabold text-primary dark:text-accent">
                  {nextStatus === 'ongoing'
                    ? 'جارية الآن'
                    : formatArabicCountdown(stats.nextLecture.start_at, nowMs)}
                </p>
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span className="truncate text-[11px] text-dark/55 dark:text-white/55">
                    {formatArabicShortDate(stats.nextLecture.start_at, timezone)} •{' '}
                    {formatArabicTime(stats.nextLecture.start_at, timezone)}
                  </span>
                  {stats.nextLecture.meeting_url && (
                    <a
                      href={stats.nextLecture.meeting_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 text-[11px] font-bold text-primary hover:underline dark:text-lavender"
                    >
                      <span>انضم</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-1">
                <p className="text-sm font-bold text-dark/70 dark:text-white/70">
                  لا توجد محاضرات قادمة
                </p>
                <button
                  type="button"
                  onClick={openQuickAdd}
                  className="text-xs font-bold text-primary hover:underline dark:text-lavender"
                >
                  + جدولة محاضرة الآن
                </button>
              </div>
            )}
          </Card>
        </section>
      )}

      {/* Main Agenda Area: Today's Schedule + Upcoming Chronological Timeline */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Today's Agenda */}
        <Card padding="lg" className="lg:col-span-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary-50 text-primary dark:bg-dark-elevated dark:text-lavender">
                <CalendarDays className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-dark dark:text-white">
                  أجندة اليوم
                </h3>
                <p className="text-xs text-dark/55 dark:text-white/55">
                  {stats.todayCount > 0
                    ? `${stats.todayRemainingCount} متبقية من أصل ${stats.todayCount}`
                    : 'جدولك اليومي بالترتيب الزمني'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Badge variant="primary">{stats.todayCount}</Badge>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={openQuickAdd}
                leftIcon={<Plus className="h-3.5 w-3.5" />}
              >
                إضافة
              </Button>
            </div>
          </div>

          {isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-28 w-full rounded-2xl" />
              <Skeleton className="h-28 w-full rounded-2xl" />
            </div>
          ) : stats.todayLectures.length === 0 ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-dashed border-primary/20 bg-background/70 px-5 py-8 text-center dark:border-white/10 dark:bg-dark-bg/50">
                <Sparkles className="mx-auto mb-2.5 h-8 w-8 text-primary/75 dark:text-lavender" />
                <h4 className="text-sm font-extrabold text-dark dark:text-white">
                  لا توجد محاضرات مجدولة اليوم
                </h4>
                <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-dark/60 dark:text-white/60">
                  يومك متاح حالياً للراحة أو المراجعة. يمكنك إضافة محاضرة سريعة أو الاطلاع على
                  أقرب يوم دراسي قادم.
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={openQuickAdd}
                    leftIcon={<Plus className="h-4 w-4" />}
                  >
                    إضافة محاضرة
                  </Button>
                  <Link to="/calendar">
                    <Button type="button" variant="outline" size="sm">
                      فتح الجدول الأسبوعي
                    </Button>
                  </Link>
                </div>
              </div>

              {/* Next Scheduled Day Smart Preview */}
              {stats.nextScheduledDay && (
                <div className="space-y-2.5 rounded-2xl border border-primary/15 bg-primary-50/40 p-4 dark:border-white/[0.08] dark:bg-dark-elevated/50">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-primary dark:text-lavender">
                      أقرب يوم مجدول: {formatArabicDateFromDateStr(stats.nextScheduledDay.dateStr)}
                    </span>
                    <Badge variant="neutral">
                      {stats.nextScheduledDay.lectures.length}{' '}
                      {stats.nextScheduledDay.lectures.length === 1 ? 'محاضرة' : 'محاضرات'}
                    </Badge>
                  </div>
                  <div className="space-y-2">
                    {stats.nextScheduledDay.lectures
                      .slice(0, 3)
                      .map((lec) => renderTimelineCard(lec, false))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {stats.todayLectures.map((lecture) => renderTimelineCard(lecture, false))}
            </div>
          )}
        </Card>

        {/* Upcoming Chronological Timeline */}
        <Card padding="lg" className="lg:col-span-5 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-accent-soft text-dark dark:bg-accent/15 dark:text-accent">
                <Clock3 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-dark dark:text-white">
                  الخط الزمني القادم
                </h3>
                <p className="text-xs text-dark/55 dark:text-white/55">
                  أقرب المحاضرات حسب الترتيب الزمني
                </p>
              </div>
            </div>

            <Link
              to="/lectures"
              className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline dark:text-lavender"
            >
              <span>كل المواد</span>
              <ArrowLeft className="h-3.5 w-3.5" />
            </Link>
          </div>

          {isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-24 w-full rounded-2xl" />
              <Skeleton className="h-24 w-full rounded-2xl" />
              <Skeleton className="h-24 w-full rounded-2xl" />
            </div>
          ) : stats.upcomingLectures.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-primary/20 bg-background/70 px-5 py-10 text-center dark:border-white/10 dark:bg-dark-bg/50">
              <CalendarDays className="mx-auto mb-3 h-8 w-8 text-primary/70 dark:text-lavender" />
              <h4 className="text-sm font-extrabold text-dark dark:text-white">
                لا توجد محاضرات قادمة مجدولة
              </h4>
              <p className="mt-1 text-xs text-dark/60 dark:text-white/60">
                أضف محاضراتك أو جدولك الأسبوعي المتكرر لتصلك التذكيرات في موعدها.
              </p>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={openQuickAdd}
                leftIcon={<Plus className="h-4 w-4" />}
                className="mt-4"
              >
                إضافة أول محاضرة
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {stats.upcomingLectures
                .slice(0, 5)
                .map((lecture) => renderTimelineCard(lecture, true))}
            </div>
          )}
        </Card>
      </div>

      {/* Optional PWA Install Card */}
      {canInstall && (
        <Card
          padding="md"
          className="flex flex-col items-start justify-between gap-4 border-primary/20 bg-primary-50/60 sm:flex-row sm:items-center dark:border-lavender/25 dark:bg-dark-elevated/60"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-gradient text-white">
              <Download className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-dark dark:text-white">
                ثبّت تطبيق تذكير على جهازك
              </h3>
              <p className="text-xs text-dark/65 dark:text-white/65">
                وصول أسرع بضغطة واحدة من الشاشة الرئيسية وتجربة تطبيق أصلية.
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => void promptInstall()}
            leftIcon={<Download className="h-4 w-4" />}
          >
            تثبيت الآن
          </Button>
        </Card>
      )}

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
