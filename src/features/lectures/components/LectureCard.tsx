import {
  Calendar,
  Clock3,
  ExternalLink,
  Pencil,
  Repeat,
  Trash2,
  User,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import type { LectureWithSubject } from '@/types/database';
import { resolveLectureColor } from '@/utils/colors';
import {
  formatArabicShortDate,
  formatArabicTime,
  getDisplayLectureStatus,
} from '@/utils/dateTime';
import { DEFAULT_TIMEZONE } from '@/utils/timezones';

interface LectureCardProps {
  lecture: LectureWithSubject;
  timezone?: string;
  onSelect: (lecture: LectureWithSubject) => void;
  onEdit?: (lecture: LectureWithSubject) => void;
  onDelete?: (lecture: LectureWithSubject) => void;
  compact?: boolean;
}

const STATUS_BADGE = {
  upcoming: { label: 'قادمة', variant: 'primary' as const },
  ongoing: { label: 'جارية الآن', variant: 'accent' as const },
  completed: { label: 'مكتملة', variant: 'success' as const },
  cancelled: { label: 'ملغاة', variant: 'neutral' as const },
};

export function LectureCard({
  lecture,
  timezone = DEFAULT_TIMEZONE,
  onSelect,
  onEdit,
  onDelete,
  compact = false,
}: LectureCardProps) {
  const color = resolveLectureColor(lecture.color, lecture.subject?.color);
  const displayStatus = getDisplayLectureStatus(lecture);
  const badge = STATUS_BADGE[displayStatus];

  return (
    <article
      onClick={() => onSelect(lecture)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(lecture);
        }
      }}
      className="group relative flex cursor-pointer flex-col justify-between gap-3 overflow-hidden rounded-2xl border border-primary/10 bg-surface p-4 pr-5 shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-card focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 dark:border-dark-border dark:bg-dark-surface dark:hover:border-secondary/40"
    >
      <div
        aria-hidden="true"
        className="absolute inset-y-0 right-0 w-1.5"
        style={{ backgroundColor: color }}
      />

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={badge.variant} className="px-2.5 py-0.5 text-[11px]">
              {badge.label}
            </Badge>
            {lecture.subject && (
              <span
                className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
                style={{ backgroundColor: lecture.subject.color }}
              >
                {lecture.subject.name}
              </span>
            )}
            {lecture.recurrence_group_id && (
              <span
                title="محاضرة متكررة"
                className="inline-flex items-center gap-1 rounded-full bg-dark/5 px-2 py-0.5 text-[11px] font-semibold text-dark/65 dark:bg-white/10 dark:text-white/70"
              >
                <Repeat className="h-3 w-3" />
                <span>متكررة</span>
              </span>
            )}
          </div>

          {!compact && (onEdit || onDelete) && (
            <div
              className="flex items-center gap-1"
              onClick={(e) => e.stopPropagation()}
            >
              {onEdit && (
                <button
                  type="button"
                  aria-label={`تعديل ${lecture.title}`}
                  onClick={() => onEdit(lecture)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-dark/55 transition-colors hover:bg-primary-50 hover:text-primary dark:text-white/55 dark:hover:bg-dark-elevated dark:hover:text-secondary"
                >
                  <Pencil className="h-4 w-4" />
                </button>
              )}
              {onDelete && (
                <button
                  type="button"
                  aria-label={`حذف ${lecture.title}`}
                  onClick={() => onDelete(lecture)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-500 transition-colors hover:bg-rose-50 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          )}
        </div>

        <h3 className="text-base font-extrabold text-dark group-hover:text-primary dark:text-white dark:group-hover:text-secondary">
          {lecture.title}
        </h3>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-dark/65 dark:text-white/65">
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-primary dark:text-secondary" />
            <span>{formatArabicShortDate(lecture.start_at, timezone)}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock3 className="h-3.5 w-3.5 text-primary dark:text-secondary" />
            <span>
              {formatArabicTime(lecture.start_at, timezone)} —{' '}
              {formatArabicTime(lecture.end_at, timezone)}
            </span>
          </span>
          {lecture.instructor && (
            <span className="inline-flex items-center gap-1.5">
              <User className="h-3.5 w-3.5 text-primary dark:text-secondary" />
              <span>{lecture.instructor}</span>
            </span>
          )}
        </div>
      </div>

      {lecture.meeting_url && (
        <div className="pt-1" onClick={(e) => e.stopPropagation()}>
          <a
            href={lecture.meeting_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary-50 px-3 py-1.5 text-xs font-bold text-primary transition-colors hover:bg-primary hover:text-white dark:bg-primary/20 dark:text-secondary dark:hover:bg-primary dark:hover:text-white"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>انضم إلى المحاضرة</span>
          </a>
        </div>
      )}
    </article>
  );
}
