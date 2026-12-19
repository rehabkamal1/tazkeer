import {
  CalendarPlus,
  CheckCircle2,
  Clock3,
  ExternalLink,
  Pencil,
  Repeat,
  User,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import type { LectureWithSubject } from '@/types/database';
import { cn } from '@/utils/cn';
import { resolveLectureColor } from '@/utils/colors';
import {
  formatArabicDateFromDateStr,
  formatArabicTime,
  formatDurationMinutes,
  getDisplayLectureStatus,
} from '@/utils/dateTime';

interface AgendaViewProps {
  dates: string[];
  todayDateStr: string;
  lecturesByDate: Record<string, LectureWithSubject[]>;
  timezone: string;
  onSelectLecture: (lecture: LectureWithSubject) => void;
  onEditLecture: (lecture: LectureWithSubject) => void;
  onCreateAtDate: (dateStr: string) => void;
}

export function AgendaView({
  dates,
  todayDateStr,
  lecturesByDate,
  timezone,
  onSelectLecture,
  onEditLecture,
  onCreateAtDate,
}: AgendaViewProps) {
  const daysWithLectures = dates.filter((d) => (lecturesByDate[d]?.length ?? 0) > 0);

  if (daysWithLectures.length === 0) {
    return (
      <div className="rounded-[26px] border border-white/60 bg-surface/95 px-6 py-12 text-center shadow-glass dark:border-white/[0.08] dark:bg-dark-surface/95">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-primary dark:bg-primary/20 dark:text-lavender">
          <CalendarPlus className="h-6 w-6" />
        </div>
        <h3 className="text-base font-extrabold text-dark dark:text-white">
          لا توجد محاضرات في هذه الفترة
        </h3>
        <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-dark/60 dark:text-white/60">
          يمكنك التنقّل للفترة التالية، تعديل عوامل التصفية، أو إضافة محاضرة جديدة في جدولك.
        </p>
        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={() => onCreateAtDate(dates[0] ?? todayDateStr)}
          className="mt-4"
        >
          إضافة محاضرة في هذه الفترة
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {daysWithLectures.map((dateStr) => {
        const isToday = dateStr === todayDateStr;
        const isPastDay = dateStr < todayDateStr;
        const dayLectures = lecturesByDate[dateStr] ?? [];

        return (
          <section
            key={dateStr}
            className="overflow-hidden rounded-[24px] border border-white/60 bg-surface/95 shadow-glass dark:border-white/[0.08] dark:bg-dark-surface/95"
          >
            {/* Day Header */}
            <header
              className={cn(
                'flex flex-wrap items-center justify-between gap-2 border-b border-primary/10 px-4 py-3 dark:border-white/[0.06]',
                isToday
                  ? 'bg-primary-50/75 dark:bg-primary/15'
                  : 'bg-background/60 dark:bg-dark-bg/50',
              )}
            >
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <h3 className="text-sm font-extrabold text-dark dark:text-white">
                  {formatArabicDateFromDateStr(dateStr)}
                </h3>
                {isToday && <Badge variant="primary">اليوم</Badge>}
                {isPastDay && <Badge variant="neutral">سابق</Badge>}
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-dark/55 dark:text-white/55">
                  {dayLectures.length}{' '}
                  {dayLectures.length === 1
                    ? 'محاضرة'
                    : dayLectures.length === 2
                      ? 'محاضرتان'
                      : 'محاضرات'}
                </span>
                <button
                  type="button"
                  onClick={() => onCreateAtDate(dateStr)}
                  className="rounded-lg border border-primary/20 bg-surface px-2 py-1 text-[11px] font-bold text-primary transition-colors hover:bg-primary-50 dark:border-white/10 dark:bg-dark-elevated dark:text-lavender dark:hover:bg-white/10"
                >
                  + إضافة
                </button>
              </div>
            </header>

            {/* Day Lectures */}
            <div className="divide-y divide-primary/10 dark:divide-white/[0.06]">
              {dayLectures.map((lecture) => {
                const color = resolveLectureColor(lecture.color, lecture.subject?.color);
                const displayStatus = getDisplayLectureStatus(lecture);
                const isPastOrCompleted =
                  displayStatus === 'completed' || displayStatus === 'cancelled';

                return (
                  <div
                    key={lecture.id}
                    className={cn(
                      'group flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-primary-50/35 sm:flex-row sm:items-center sm:justify-between dark:hover:bg-white/[0.03]',
                      isPastOrCompleted && 'opacity-70',
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectLecture(lecture)}
                      className="flex min-w-0 flex-1 items-start gap-3 text-right focus:outline-none"
                    >
                      <span
                        aria-hidden="true"
                        className="mt-0.5 h-11 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: color }}
                      />

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 text-xs font-extrabold text-primary dark:text-lavender">
                            <Clock3 className="h-3.5 w-3.5" />
                            <span>
                              {formatArabicTime(lecture.start_at, timezone)} —{' '}
                              {formatArabicTime(lecture.end_at, timezone)}
                            </span>
                          </span>
                          <span className="text-[11px] text-dark/45 dark:text-white/45">
                            ({formatDurationMinutes(lecture.start_at, lecture.end_at)})
                          </span>
                          {lecture.subject && (
                            <span
                              className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                              style={{ backgroundColor: lecture.subject.color }}
                            >
                              {lecture.subject.name}
                            </span>
                          )}
                          {displayStatus === 'ongoing' && (
                            <Badge variant="accent">جارية الآن</Badge>
                          )}
                          {displayStatus === 'completed' && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                              <CheckCircle2 className="h-3 w-3" />
                              <span>مكتملة</span>
                            </span>
                          )}
                          {displayStatus === 'cancelled' && (
                            <Badge variant="neutral">ملغاة</Badge>
                          )}
                        </div>

                        <p
                          className={cn(
                            'truncate text-sm font-extrabold text-dark dark:text-white',
                            displayStatus === 'cancelled' && 'line-through',
                          )}
                        >
                          {lecture.title}
                        </p>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-dark/60 dark:text-white/60">
                          {lecture.instructor && (
                            <span className="inline-flex items-center gap-1">
                              <User className="h-3 w-3" />
                              <span>{lecture.instructor}</span>
                            </span>
                          )}
                          {lecture.recurrence_group_id && (
                            <span className="inline-flex items-center gap-1 text-primary/80 dark:text-lavender">
                              <Repeat className="h-3 w-3" />
                              <span>
                                {lecture.is_recurrence_exception ? 'موعد معدّل من سلسلة' : 'متكررة'}
                              </span>
                            </span>
                          )}
                        </div>
                      </div>
                    </button>

                    {/* Quick Actions */}
                    <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
                      {lecture.meeting_url && !isPastOrCompleted && (
                        <a
                          href={lecture.meeting_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-xl bg-brand-gradient px-3 py-1.5 text-xs font-extrabold text-white shadow-soft transition-opacity hover:opacity-95"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          <span>انضم</span>
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => onEditLecture(lecture)}
                        aria-label={`تعديل ${lecture.title}`}
                        className="inline-flex items-center gap-1 rounded-xl border border-primary/15 bg-background/80 px-2.5 py-1.5 text-xs font-bold text-dark/80 transition-colors hover:border-primary/40 hover:text-primary dark:border-white/10 dark:bg-dark-elevated dark:text-white/80 dark:hover:text-lavender"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>تعديل</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
