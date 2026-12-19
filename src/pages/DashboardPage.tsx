import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Download,
  ExternalLink,
  History,
  Plus,
  Timer,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { WelcomeBanner } from '@/features/dashboard/components/WelcomeBanner';
import { computeDashboardStatistics } from '@/features/dashboard/utils/dashboardStats';
import { DeleteLectureDialog } from '@/features/lectures/components/DeleteLectureDialog';
import { LectureCard } from '@/features/lectures/components/LectureCard';
import { LectureDetailsModal } from '@/features/lectures/components/LectureDetailsModal';
import { LectureFormModal } from '@/features/lectures/components/LectureFormModal';
import { useDashboardLecturesQuery } from '@/features/lectures/hooks/useLectures';
import { usePwaInstall } from '@/hooks/usePwaInstall';
import type { LectureWithSubject } from '@/types/database';
import {
  formatArabicCountdown,
  formatArabicShortDate,
  formatArabicTime,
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
            <span>تحقّق من الاتصال بـ Supabase ومن تطبيق ترحيل المرحلة الثانية.</span>
            <Button type="button" size="sm" variant="outline" onClick={() => void refetch()}>
              إعادة المحاولة
            </Button>
          </div>
        </Alert>
      )}

      {/* Real Statistics Grid */}
      {isLoading ? (
        <section aria-label="جاري تحميل الإحصائيات" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} padding="md" className="space-y-3">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-8 w-16" />
              <Skeleton className="h-3 w-32" />
            </Card>
          ))}
        </section>
      ) : (
        <section aria-label="إحصائيات المحاضرات" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card padding="md" className="flex items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-dark/60 dark:text-white/60">
                محاضرات اليوم
              </p>
              <p className="text-3xl font-extrabold text-dark dark:text-white">
                {stats.todayCount}
              </p>
              <p className="text-[11px] text-dark/50 dark:text-white/50">
                وفق توقيتك الحالي
              </p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-primary dark:bg-dark-elevated dark:text-secondary">
              <CalendarClock className="h-6 w-6" aria-hidden="true" />
            </div>
          </Card>

          <Card padding="md" className="flex items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-dark/60 dark:text-white/60">
                إجمالي المحاضرات القادمة
              </p>
              <p className="text-3xl font-extrabold text-dark dark:text-white">
                {stats.totalUpcomingCount}
              </p>
              <Link
                to="/lectures"
                className="inline-block text-[11px] font-bold text-primary hover:underline dark:text-secondary"
              >
                عرض كل المحاضرات
              </Link>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-dark dark:bg-accent/15 dark:text-accent">
              <Clock3 className="h-6 w-6" aria-hidden="true" />
            </div>
          </Card>

          <Card padding="md" className="flex items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-dark/60 dark:text-white/60">
                المحاضرات المكتملة
              </p>
              <p className="text-3xl font-extrabold text-dark dark:text-white">
                {stats.completedCount}
              </p>
              <p className="text-[11px] text-dark/50 dark:text-white/50">
                من إجمالي {lectures.length} محاضرة
              </p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>
          </Card>

          {/* Next Lecture Countdown Card */}
          <Card padding="md" className="flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-dark/60 dark:text-white/60">
                المحاضرة القادمة
              </p>
              <Timer className="h-4 w-4 text-primary dark:text-secondary" aria-hidden="true" />
            </div>

            {stats.nextLecture ? (
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => setSelectedLecture(stats.nextLecture)}
                  className="block max-w-full truncate text-right text-sm font-extrabold text-dark hover:text-primary dark:text-white dark:hover:text-secondary"
                >
                  {stats.nextLecture.title}
                </button>
                <p className="text-base font-extrabold text-primary dark:text-accent">
                  {nextStatus === 'ongoing'
                    ? 'جارية الآن'
                    : formatArabicCountdown(stats.nextLecture.start_at, nowMs)}
                </p>
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span className="text-[11px] text-dark/55 dark:text-white/55">
                    {formatArabicTime(stats.nextLecture.start_at, timezone)}
                  </span>
                  {stats.nextLecture.meeting_url && (
                    <a
                      href={stats.nextLecture.meeting_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline dark:text-secondary"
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
                  className="text-xs font-bold text-primary hover:underline dark:text-secondary"
                >
                  + جدولة محاضرة الآن
                </button>
              </div>
            )}
          </Card>
        </section>
      )}

      {/* Main Content Grid: Today's Lectures + Upcoming Lectures */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Today's Lectures */}
        <Card padding="lg" className="lg:col-span-6 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary-50 text-primary dark:bg-dark-elevated dark:text-secondary">
                <CalendarDays className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-dark dark:text-white">
                  محاضرات اليوم
                </h3>
                <p className="text-xs text-dark/55 dark:text-white/55">
                  مواعيدك المجدولة لهذا اليوم
                </p>
              </div>
            </div>
            <Badge variant="primary">{stats.todayCount}</Badge>
          </div>

          {isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-24 w-full rounded-2xl" />
              <Skeleton className="h-24 w-full rounded-2xl" />
            </div>
          ) : stats.todayLectures.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-primary/20 bg-background/70 px-5 py-10 text-center dark:border-dark-border dark:bg-dark-bg/50">
              <Clock3 className="mx-auto mb-3 h-8 w-8 text-primary/70 dark:text-secondary" />
              <h4 className="text-sm font-bold text-dark dark:text-white">
                لا توجد محاضرات اليوم
              </h4>
              <p className="mt-1 text-xs text-dark/60 dark:text-white/60">
                يومك متاح حالياً. أضف محاضرة جديدة أو راجع بقية أيام الأسبوع في التقويم.
              </p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={openQuickAdd}
                leftIcon={<Plus className="h-4 w-4" />}
                className="mt-4"
              >
                إضافة محاضرة
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {stats.todayLectures.map((lecture) => (
                <LectureCard
                  key={lecture.id}
                  lecture={lecture}
                  timezone={timezone}
                  compact
                  onSelect={setSelectedLecture}
                />
              ))}
            </div>
          )}
        </Card>

        {/* Upcoming Lectures */}
        <Card padding="lg" className="lg:col-span-6 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-accent-soft text-dark dark:bg-accent/15 dark:text-accent">
                <Clock3 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-dark dark:text-white">
                  المحاضرات القادمة
                </h3>
                <p className="text-xs text-dark/55 dark:text-white/55">
                  أقرب المحاضرات في جدولك
                </p>
              </div>
            </div>
            <Link
              to="/calendar"
              className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline dark:text-secondary"
            >
              <span>التقويم</span>
              <ArrowLeft className="h-3.5 w-3.5" />
            </Link>
          </div>

          {isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-24 w-full rounded-2xl" />
              <Skeleton className="h-24 w-full rounded-2xl" />
            </div>
          ) : stats.upcomingLectures.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-primary/20 bg-background/70 px-5 py-10 text-center dark:border-dark-border dark:bg-dark-bg/50">
              <CalendarDays className="mx-auto mb-3 h-8 w-8 text-primary/70 dark:text-secondary" />
              <h4 className="text-sm font-bold text-dark dark:text-white">
                لا توجد محاضرات قادمة مجدولة
              </h4>
              <p className="mt-1 text-xs text-dark/60 dark:text-white/60">
                أضف محاضراتك القادمة لتتابعها هنا ومعرفة الوقت المتبقي لكل محاضرة.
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
              {stats.upcomingLectures.slice(0, 4).map((lecture) => (
                <LectureCard
                  key={lecture.id}
                  lecture={lecture}
                  timezone={timezone}
                  compact
                  onSelect={setSelectedLecture}
                />
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Recent Lectures */}
      <Card padding="lg" className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-50 text-primary dark:bg-dark-elevated dark:text-secondary">
              <History className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-dark dark:text-white">
                أحدث المحاضرات المضافة
              </h3>
              <p className="text-xs text-dark/55 dark:text-white/55">
                آخر المحاضرات التي قمت بجدولتها
              </p>
            </div>
          </div>

          <Link
            to="/lectures"
            className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline dark:text-secondary"
          >
            <span>إدارة الكل</span>
            <ArrowLeft className="h-3.5 w-3.5" />
          </Link>
        </div>

        {isLoading ? (
          <div className="space-y-2.5">
            <Skeleton className="h-14 w-full rounded-xl" />
            <Skeleton className="h-14 w-full rounded-xl" />
          </div>
        ) : stats.recentLectures.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-primary/15 bg-background/60 py-6 text-center text-xs text-dark/60 dark:border-dark-border dark:bg-dark-bg/50 dark:text-white/60">
            ستظهر هنا أحدث المحاضرات فور إضافتها إلى حسابك.
          </p>
        ) : (
          <div className="divide-y divide-primary/10 dark:divide-dark-border">
            {stats.recentLectures.map((lecture) => (
              <button
                key={lecture.id}
                type="button"
                onClick={() => setSelectedLecture(lecture)}
                className="flex w-full items-center justify-between gap-4 py-3 text-right transition-colors hover:bg-primary-50/40 px-2 rounded-xl dark:hover:bg-dark-elevated/40"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full"
                    style={{
                      backgroundColor:
                        lecture.color || lecture.subject?.color || '#7657E8',
                    }}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-dark dark:text-white">
                      {lecture.title}
                    </p>
                    <p className="truncate text-xs text-dark/55 dark:text-white/55">
                      {formatArabicShortDate(lecture.start_at, timezone)} •{' '}
                      {formatArabicTime(lecture.start_at, timezone)}
                      {lecture.subject ? ` • ${lecture.subject.name}` : ''}
                    </p>
                  </div>
                </div>
                <ArrowLeft className="h-4 w-4 shrink-0 text-dark/40 dark:text-white/40" />
              </button>
            ))}
          </div>
        )}
      </Card>

      {/* Optional PWA Install Card */}
      {canInstall && (
        <Card
          padding="md"
          className="flex flex-col items-start justify-between gap-4 border-primary/20 bg-primary-50/60 sm:flex-row sm:items-center dark:border-secondary/25 dark:bg-dark-elevated/60"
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
