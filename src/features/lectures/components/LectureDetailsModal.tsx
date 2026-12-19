import {
  AlarmClock,
  ArrowUpLeft,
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
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useUpdateLectureStatusMutation } from '@/features/lectures/hooks/useLectures';
import { formatRecurrenceSummary } from '@/features/lectures/utils/recurrence';
import { useSnoozeReminderMutation } from '@/features/notifications/hooks/useNotifications';
import { useToast } from '@/hooks/useToast';
import type { LectureWithSubject } from '@/types/database';
import { resolveLectureColor } from '@/utils/colors';
import {
  formatArabicDateFromDateStr,
  formatArabicTime,
  formatDurationMinutes,
  getDisplayLectureStatus,
  utcIsoToZonedParts,
} from '@/utils/dateTime';
import { DEFAULT_TIMEZONE } from '@/utils/timezones';

interface LectureDetailsModalProps {
  lecture: LectureWithSubject | null;
  onClose: () => void;
  onEdit: (lecture: LectureWithSubject) => void;
  onDelete: (lecture: LectureWithSubject) => void;
}

const STATUS_LABELS = {
  upcoming: { label: 'قادمة', variant: 'primary' as const },
  ongoing: { label: 'جارية الآن', variant: 'accent' as const },
  completed: { label: 'مكتملة', variant: 'success' as const },
  cancelled: { label: 'ملغاة', variant: 'neutral' as const },
};

export function LectureDetailsModal({
  lecture,
  onClose,
  onEdit,
  onDelete,
}: LectureDetailsModalProps) {
  const { profile } = useAuth();
  const toast = useToast();
  const statusMutation = useUpdateLectureStatusMutation();
  const snoozeMutation = useSnoozeReminderMutation();
  const timezone = profile?.timezone || DEFAULT_TIMEZONE;

  if (!lecture) return null;

  const color = resolveLectureColor(lecture.color, lecture.subject?.color);
  const startParts = utcIsoToZonedParts(lecture.start_at, timezone);
  const displayStatus = getDisplayLectureStatus(lecture);
  const statusMeta = STATUS_LABELS[displayStatus];
  const isCompleted = lecture.status === 'completed';

  const handleToggleComplete = async () => {
    const nextStatus = isCompleted ? 'upcoming' : 'completed';
    try {
      await statusMutation.mutateAsync({ lectureId: lecture.id, status: nextStatus });
      toast.success(
        nextStatus === 'completed'
          ? 'تم تحديد المحاضرة كمكتملة'
          : 'تم إعادة المحاضرة إلى القادمة',
      );
      onClose();
    } catch {
      toast.error('تعذّر تحديث حالة المحاضرة');
    }
  };

  return (
    <Modal isOpen={Boolean(lecture)} onClose={onClose} title="تفاصيل المحاضرة" size="md">
      <div className="space-y-5">
        {/* Colored Top Header Card */}
        <div className="relative overflow-hidden rounded-2xl border border-primary/10 bg-background/80 p-4 dark:border-dark-border dark:bg-dark-bg/60">
          <div
            aria-hidden="true"
            className="absolute inset-y-0 right-0 w-1.5"
            style={{ backgroundColor: color }}
          />

          <div className="space-y-2.5 pr-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
              {lecture.subject && (
                <span
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold text-white"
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

            <h3 className="text-xl font-extrabold text-dark dark:text-white">
              {lecture.title}
            </h3>
          </div>
        </div>

        {/* Prominent Join Lecture Button */}
        {lecture.meeting_url && (
          <a
            href={lecture.meeting_url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-brand-gradient px-5 py-3.5 text-base font-extrabold text-white shadow-glow transition-all hover:opacity-95 active:scale-[0.99]"
          >
            <ExternalLink className="h-5 w-5" aria-hidden="true" />
            <span>انضم إلى المحاضرة</span>
          </a>
        )}

        {/* Meta Information */}
        <div className="space-y-3 rounded-2xl border border-primary/10 bg-surface p-4 text-sm dark:border-dark-border dark:bg-dark-elevated/40">
          <div className="flex items-start gap-3">
            <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-primary dark:text-secondary" />
            <div>
              <p className="text-xs text-dark/55 dark:text-white/55">التاريخ</p>
              <p className="font-bold text-dark dark:text-white">
                {formatArabicDateFromDateStr(startParts.dateStr)}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-primary dark:text-secondary" />
            <div>
              <p className="text-xs text-dark/55 dark:text-white/55">الوقت والمدة</p>
              <p className="font-bold text-dark dark:text-white">
                {formatArabicTime(lecture.start_at, timezone)} —{' '}
                {formatArabicTime(lecture.end_at, timezone)}{' '}
                <span className="text-xs font-medium text-dark/60 dark:text-white/60">
                  ({formatDurationMinutes(lecture.start_at, lecture.end_at)})
                </span>
              </p>
            </div>
          </div>

          {lecture.instructor && (
            <div className="flex items-start gap-3">
              <User className="mt-0.5 h-4 w-4 shrink-0 text-primary dark:text-secondary" />
              <div>
                <p className="text-xs text-dark/55 dark:text-white/55">المحاضر</p>
                <p className="font-bold text-dark dark:text-white">{lecture.instructor}</p>
              </div>
            </div>
          )}

          {lecture.recurrence_rule && (
            <div className="flex items-start gap-3">
              <Repeat className="mt-0.5 h-4 w-4 shrink-0 text-primary dark:text-secondary" />
              <div>
                <p className="text-xs text-dark/55 dark:text-white/55">التكرار</p>
                <p className="font-bold text-dark dark:text-white">
                  {formatRecurrenceSummary(lecture.recurrence_rule)}
                </p>
              </div>
            </div>
          )}

          {lecture.description && (
            <div className="flex items-start gap-3 border-t border-primary/10 pt-3 dark:border-dark-border">
              <FileText className="mt-0.5 h-4 w-4 shrink-0 text-primary dark:text-secondary" />
              <div className="min-w-0 flex-1">
                <p className="text-xs text-dark/55 dark:text-white/55">الوصف والملاحظات</p>
                <p className="mt-0.5 whitespace-pre-wrap leading-relaxed text-dark/85 dark:text-white/85">
                  {lecture.description}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-primary/10 pt-4 dark:border-dark-border">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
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

            {lecture.status === 'upcoming' && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                isLoading={snoozeMutation.isPending}
                onClick={async () => {
                  try {
                    await snoozeMutation.mutateAsync({ lectureId: lecture.id, minutes: 10 });
                    toast.success('تم تأجيل التذكير 10 دقائق');
                  } catch {
                    toast.error('تعذّر تأجيل التذكير');
                  }
                }}
                leftIcon={<AlarmClock className="h-4 w-4" />}
              >
                تأجيل 10 د
              </Button>
            )}

            <Link
              to={`/lectures/${lecture.id}`}
              onClick={onClose}
              className="inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-bold text-primary hover:bg-primary-50 dark:text-lavender dark:hover:bg-white/[0.06]"
            >
              <span>الصفحة الكاملة</span>
              <ArrowUpLeft className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                onClose();
                onEdit(lecture);
              }}
              leftIcon={<Pencil className="h-4 w-4" />}
            >
              تعديل
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={() => {
                onClose();
                onDelete(lecture);
              }}
              leftIcon={<Trash2 className="h-4 w-4" />}
            >
              حذف
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
