import { useEffect, useRef, useState } from 'react';
import {
  AlarmClock,
  ArrowRight,
  Bell,
  Calendar,
  CheckCircle2,
  Clock3,
  ExternalLink,
  FileText,
  Pencil,
  Repeat,
  RotateCcw,
  Trash2,
  User,
} from 'lucide-react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { DeleteLectureDialog } from '@/features/lectures/components/DeleteLectureDialog';
import { LectureFormModal } from '@/features/lectures/components/LectureFormModal';
import {
  useLectureByIdQuery,
  useUpdateLectureStatusMutation,
} from '@/features/lectures/hooks/useLectures';
import { formatRecurrenceSummary } from '@/features/lectures/utils/recurrence';
import {
  useLectureNotificationJobsQuery,
  useSnoozeReminderMutation,
} from '@/features/notifications/hooks/useNotifications';
import { formatReminderTypeLabel } from '@/features/notifications/utils/pushBrowser';
import { useToast } from '@/hooks/useToast';
import { resolveLectureColor } from '@/utils/colors';
import {
  formatArabicDateFromDateStr,
  formatArabicShortDate,
  formatArabicTime,
  formatDurationMinutes,
  getDisplayLectureStatus,
  utcIsoToZonedParts,
} from '@/utils/dateTime';
import { DEFAULT_TIMEZONE } from '@/utils/timezones';

const JOB_STATUS_LABELS: Record<string, { label: string; variant: 'primary' | 'success' | 'neutral' | 'accent' }> = {
  pending: { label: 'مجدول', variant: 'primary' },
  processing: { label: 'جاري الإرسال', variant: 'accent' },
  sent: { label: 'تم الإرسال', variant: 'success' },
  cancelled: { label: 'ملغى', variant: 'neutral' },
  skipped: { label: 'تم تخطيه', variant: 'neutral' },
  failed: { label: 'فشل الإرسال', variant: 'neutral' },
};

export function LectureDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const toast = useToast();
  const timezone = profile?.timezone || DEFAULT_TIMEZONE;

  const { data: lecture, isLoading, isError } = useLectureByIdQuery(id);
  const { data: jobs = [] } = useLectureNotificationJobsQuery(id);
  const statusMutation = useUpdateLectureStatusMutation();
  const snoozeMutation = useSnoozeReminderMutation();

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const handledPushSnoozeRef = useRef(false);

  // Handle deep-link snooze action triggered from Web Push notification button
  useEffect(() => {
    if (
      !lecture ||
      handledPushSnoozeRef.current ||
      searchParams.get('action') !== 'snooze'
    ) {
      return;
    }

    handledPushSnoozeRef.current = true;
    void snoozeMutation
      .mutateAsync({ lectureId: lecture.id, minutes: 10 })
      .then(() => {
        toast.success(
          'تم تأجيل التذكير 10 دقائق',
          `سيصلك تذكير جديد لمحاضرة «${lecture.title}» بعد 10 دقائق.`,
        );
        setSearchParams({}, { replace: true });
      })
      .catch(() => {
        toast.error('تعذّر تنفيذ التأجيل التلقائي');
      });
  }, [lecture, searchParams, setSearchParams, snoozeMutation, toast]);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-5">
        <Skeleton className="h-8 w-40" />
        <Card padding="lg" className="space-y-4">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-12 w-full rounded-2xl" />
          <Skeleton className="h-32 w-full rounded-2xl" />
        </Card>
      </div>
    );
  }

  if (isError || !lecture) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <Alert variant="error" title="تعذّر العثور على المحاضرة">
          قد تكون هذه المحاضرة قد حُذفت أو ليس لديك صلاحية الوصول إليها.
        </Alert>
        <Link to="/lectures">
          <Button variant="primary" leftIcon={<ArrowRight className="h-4 w-4" />}>
            العودة إلى المحاضرات
          </Button>
        </Link>
      </div>
    );
  }

  const color = resolveLectureColor(lecture.color, lecture.subject?.color);
  const startParts = utcIsoToZonedParts(lecture.start_at, timezone);
  const displayStatus = getDisplayLectureStatus(lecture);
  const isCompleted = lecture.status === 'completed';

  const handleToggleComplete = async () => {
    const nextStatus = isCompleted ? 'upcoming' : 'completed';
    try {
      await statusMutation.mutateAsync({ lectureId: lecture.id, status: nextStatus });
      toast.success(
        nextStatus === 'completed'
          ? 'تم تحديد المحاضرة كمكتملة وإلغاء التذكيرات المعلقة'
          : 'تمت إعادة المحاضرة إلى القادمة',
      );
    } catch {
      toast.error('تعذّر تحديث حالة المحاضرة');
    }
  };

  const handleSnooze = async (minutes: number) => {
    try {
      await snoozeMutation.mutateAsync({ lectureId: lecture.id, minutes });
      toast.success(`تم جدولة تذكير جديد بعد ${minutes} دقائق`);
    } catch {
      toast.error('تعذّر تأجيل التذكير');
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/calendar"
          className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-dark/70 transition-colors hover:bg-primary-50 hover:text-primary dark:text-white/75 dark:hover:bg-white/[0.06] dark:hover:text-lavender"
        >
          <ArrowRight className="h-4 w-4" />
          <span>العودة إلى التقويم</span>
        </Link>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsEditOpen(true)}
            leftIcon={<Pencil className="h-4 w-4" />}
          >
            تعديل
          </Button>
          <Button
            type="button"
            variant="danger"
            size="sm"
            onClick={() => setIsDeleteOpen(true)}
            leftIcon={<Trash2 className="h-4 w-4" />}
          >
            حذف
          </Button>
        </div>
      </div>

      {/* Main Hero Card */}
      <Card padding="lg" className="relative overflow-hidden space-y-6">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-2"
          style={{ backgroundColor: color }}
        />

        <div className="space-y-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={
                displayStatus === 'completed'
                  ? 'success'
                  : displayStatus === 'ongoing'
                    ? 'accent'
                    : displayStatus === 'cancelled'
                      ? 'neutral'
                      : 'primary'
              }
            >
              {displayStatus === 'completed'
                ? 'مكتملة'
                : displayStatus === 'ongoing'
                  ? 'جارية الآن'
                  : displayStatus === 'cancelled'
                    ? 'ملغاة'
                    : 'قادمة'}
            </Badge>
            {lecture.subject && (
              <span
                className="inline-flex items-center rounded-full px-3 py-1 text-xs font-bold text-white"
                style={{ backgroundColor: lecture.subject.color }}
              >
                {lecture.subject.name}
              </span>
            )}
            {lecture.recurrence_group_id && (
              <Badge variant="neutral">
                <Repeat className="h-3 w-3" />
                <span>سلسلة متكررة</span>
              </Badge>
            )}
          </div>

          <h2 className="text-2xl font-extrabold text-dark sm:text-3xl dark:text-white">
            {lecture.title}
          </h2>
        </div>

        {/* Action Row: Join + Snooze + Complete */}
        <div className="flex flex-wrap items-center gap-3">
          {lecture.meeting_url && (
            <a
              href={lecture.meeting_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-2xl bg-brand-gradient px-6 py-3 text-sm font-extrabold text-white shadow-glow transition-opacity hover:opacity-95"
            >
              <ExternalLink className="h-4 w-4" />
              <span>انضم إلى المحاضرة الآن</span>
            </a>
          )}

          {lecture.status === 'upcoming' && (
            <>
              <Link to={`/alarm/${lecture.id}`}>
                <Button
                  type="button"
                  variant="secondary"
                  leftIcon={<Bell className="h-4 w-4" />}
                >
                  فتح شاشة المنبّه
                </Button>
              </Link>

              <Button
                type="button"
                variant="secondary"
                isLoading={snoozeMutation.isPending}
                onClick={() => void handleSnooze(10)}
                leftIcon={<AlarmClock className="h-4 w-4" />}
              >
                تأجيل التذكير 10 دقائق
              </Button>
            </>
          )}

          <Button
            type="button"
            variant="outline"
            isLoading={statusMutation.isPending}
            onClick={() => void handleToggleComplete()}
            leftIcon={
              isCompleted ? (
                <RotateCcw className="h-4 w-4" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )
            }
          >
            {isCompleted ? 'إعادة كقادمة' : 'تحديد كمكتملة'}
          </Button>
        </div>

        {/* Details Grid */}
        <div className="grid gap-4 rounded-2xl border border-primary/10 bg-background/60 p-5 sm:grid-cols-2 dark:border-white/[0.06] dark:bg-dark-bg/50">
          <div className="flex items-start gap-3">
            <Calendar className="mt-0.5 h-5 w-5 text-primary dark:text-lavender" />
            <div>
              <p className="text-xs text-dark/55 dark:text-white/55">التاريخ</p>
              <p className="text-sm font-bold text-dark dark:text-white">
                {formatArabicDateFromDateStr(startParts.dateStr)}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Clock3 className="mt-0.5 h-5 w-5 text-primary dark:text-lavender" />
            <div>
              <p className="text-xs text-dark/55 dark:text-white/55">الوقت والمدة</p>
              <p className="text-sm font-bold text-dark dark:text-white">
                {formatArabicTime(lecture.start_at, timezone)} —{' '}
                {formatArabicTime(lecture.end_at, timezone)} (
                {formatDurationMinutes(lecture.start_at, lecture.end_at)})
              </p>
            </div>
          </div>

          {lecture.instructor && (
            <div className="flex items-start gap-3">
              <User className="mt-0.5 h-5 w-5 text-primary dark:text-lavender" />
              <div>
                <p className="text-xs text-dark/55 dark:text-white/55">المحاضر</p>
                <p className="text-sm font-bold text-dark dark:text-white">
                  {lecture.instructor}
                </p>
              </div>
            </div>
          )}

          {lecture.recurrence_rule && (
            <div className="flex items-start gap-3">
              <Repeat className="mt-0.5 h-5 w-5 text-primary dark:text-lavender" />
              <div>
                <p className="text-xs text-dark/55 dark:text-white/55">التكرار</p>
                <p className="text-sm font-bold text-dark dark:text-white">
                  {formatRecurrenceSummary(lecture.recurrence_rule)}
                </p>
              </div>
            </div>
          )}

          {lecture.description && (
            <div className="flex items-start gap-3 sm:col-span-2 border-t border-primary/10 pt-3 dark:border-white/[0.06]">
              <FileText className="mt-0.5 h-5 w-5 text-primary dark:text-lavender" />
              <div className="min-w-0 flex-1">
                <p className="text-xs text-dark/55 dark:text-white/55">الوصف والملاحظات</p>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-dark/85 dark:text-white/85">
                  {lecture.description}
                </p>
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* Scheduled Notification Jobs Overview (Read-Only Server Queue) */}
      <Card padding="lg" className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-50 text-primary dark:bg-primary/20 dark:text-lavender">
              <Bell className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-dark dark:text-white">
                تذكيرات هذه المحاضرة المجدولة
              </h3>
              <p className="text-xs text-dark/55 dark:text-white/55">
                تُدار تلقائياً من الخادم وتُحدّث فور تعديل موعد المحاضرة أو إلغائها
              </p>
            </div>
          </div>
          <Link
            to="/notifications"
            className="text-xs font-bold text-primary hover:underline dark:text-lavender"
          >
            تعديل الإعدادات
          </Link>
        </div>

        {jobs.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-primary/15 bg-background/60 p-4 text-center text-xs text-dark/60 dark:border-white/10 dark:bg-dark-bg/50 dark:text-white/60">
            لا توجد مهام تذكير مجدولة لهذه المحاضرة حالياً.
          </p>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2">
            {jobs.map((job) => {
              const meta = JOB_STATUS_LABELS[job.status] ?? {
                label: job.status,
                variant: 'neutral' as const,
              };
              return (
                <div
                  key={job.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-primary/10 bg-background/60 px-4 py-3 dark:border-white/[0.06] dark:bg-dark-bg/50"
                >
                  <div>
                    <p className="text-xs font-extrabold text-dark dark:text-white">
                      {formatReminderTypeLabel(job.reminder_type)}
                    </p>
                    <p className="text-[11px] text-dark/55 dark:text-white/55">
                      {formatArabicShortDate(job.scheduled_at, timezone)} •{' '}
                      {formatArabicTime(job.scheduled_at, timezone)}
                    </p>
                  </div>
                  <Badge variant={meta.variant}>{meta.label}</Badge>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <LectureFormModal
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        editingLecture={lecture}
      />

      <DeleteLectureDialog
        lecture={isDeleteOpen ? lecture : null}
        onClose={() => {
          setIsDeleteOpen(false);
          navigate('/lectures');
        }}
      />
    </div>
  );
}
