import { useMemo } from 'react';
import { BellRing, ChevronLeft, ChevronRight, Clock3 } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { useSubjectsQuery } from '@/features/subjects/hooks/useSubjects';
import type { LectureWithSubject } from '@/types/database';
import { cn } from '@/utils/cn';
import {
  ARABIC_WEEKDAYS_SHORT,
  CALENDAR_WEEKDAY_ORDER,
  addMonthsToDateStr,
  formatArabicCountdown,
  formatArabicMonthYear,
  formatArabicTime,
  getMonthGridDates,
} from '@/utils/dateTime';

interface CalendarSideRailProps {
  anchorDateStr: string;
  todayDateStr: string;
  lecturesByDate: Record<string, LectureWithSubject[]>;
  allLectures: LectureWithSubject[];
  nextLecture: LectureWithSubject | null;
  timezone: string;
  selectedSubjectId?: string;
  onSelectSubject?: (subjectId: string) => void;
  onSelectDate: (dateStr: string) => void;
  onSelectLecture: (lecture: LectureWithSubject) => void;
  onSnoozeLecture: (lecture: LectureWithSubject) => void;
  isSnoozing?: boolean;
}

export function CalendarSideRail({
  anchorDateStr,
  todayDateStr,
  lecturesByDate,
  allLectures,
  nextLecture,
  timezone,
  selectedSubjectId = 'all',
  onSelectSubject,
  onSelectDate,
  onSelectLecture,
  onSnoozeLecture,
  isSnoozing = false,
}: CalendarSideRailProps) {
  const { data: subjects = [] } = useSubjectsQuery();
  const miniDates = useMemo(() => getMonthGridDates(anchorDateStr), [anchorDateStr]);
  const activeMonthPrefix = anchorDateStr.slice(0, 7);

  const activeSubjects = useMemo(
    () => subjects.filter((s) => s.is_active !== false),
    [subjects],
  );

  const subjectStats = useMemo(() => {
    const counts = new Map<string, number>();
    for (const lec of allLectures) {
      if (lec.subject_id) {
        counts.set(lec.subject_id, (counts.get(lec.subject_id) ?? 0) + 1);
      }
    }
    const maxCount = Math.max(1, ...Array.from(counts.values()));
    return activeSubjects.slice(0, 8).map((sub) => {
      const count = counts.get(sub.id) ?? 0;
      return {
        ...sub,
        count,
        percent: Math.max(12, Math.round((count / maxCount) * 100)),
      };
    });
  }, [activeSubjects, allLectures]);

  return (
    <aside className="space-y-4">
      {/* Mini Calendar */}
      <Card padding="sm" className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-sm font-extrabold text-dark dark:text-white">
            {formatArabicMonthYear(anchorDateStr)}
          </h3>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="الشهر السابق"
              onClick={() => onSelectDate(addMonthsToDateStr(anchorDateStr, -1))}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-dark/65 hover:bg-primary-50 hover:text-primary dark:text-white/65 dark:hover:bg-white/[0.06]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="الشهر التالي"
              onClick={() => onSelectDate(addMonthsToDateStr(anchorDateStr, 1))}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-dark/65 hover:bg-primary-50 hover:text-primary dark:text-white/65 dark:hover:bg-white/[0.06]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center">
          {CALENDAR_WEEKDAY_ORDER.map((dayIdx) => (
            <span
              key={dayIdx}
              className="py-1 text-[10px] font-bold text-dark/45 dark:text-white/45"
            >
              {ARABIC_WEEKDAYS_SHORT[dayIdx]}
            </span>
          ))}

          {miniDates.map((dateStr) => {
            const inMonth = dateStr.startsWith(activeMonthPrefix);
            const isSelected = dateStr === anchorDateStr;
            const isToday = dateStr === todayDateStr;
            const hasLectures = (lecturesByDate[dateStr]?.length ?? 0) > 0;
            const dayNum = Number(dateStr.split('-')[2]);

            return (
              <button
                key={dateStr}
                type="button"
                onClick={() => onSelectDate(dateStr)}
                className={cn(
                  'relative mx-auto flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition-all',
                  !inMonth && 'text-dark/25 dark:text-white/20',
                  inMonth &&
                    !isSelected &&
                    !isToday &&
                    'text-dark/80 hover:bg-primary-50 hover:text-primary dark:text-white/80 dark:hover:bg-white/[0.08]',
                  isToday &&
                    !isSelected &&
                    'bg-primary-50 text-primary ring-1 ring-primary/40 dark:bg-primary/20 dark:text-lavender',
                  isSelected && 'bg-primary text-white shadow-soft',
                )}
              >
                {dayNum}
                {hasLectures && !isSelected && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0.5 h-1 w-1 rounded-full bg-primary dark:bg-accent"
                  />
                )}
              </button>
            );
          })}
        </div>
      </Card>

      {/* Subject Categories Color Legend & Quick Filter */}
      <Card padding="sm" className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-sm font-extrabold text-dark dark:text-white">
            دليل ألوان المواد
          </h3>
          {selectedSubjectId !== 'all' && onSelectSubject ? (
            <button
              type="button"
              onClick={() => onSelectSubject('all')}
              className="text-[11px] font-bold text-primary hover:underline dark:text-lavender"
            >
              عرض الكل
            </button>
          ) : (
            <span className="text-[11px] font-semibold text-dark/50 dark:text-white/50">
              {activeSubjects.length} مادة
            </span>
          )}
        </div>

        {subjectStats.length === 0 ? (
          <p className="rounded-2xl bg-background/70 px-3 py-4 text-center text-xs text-dark/55 dark:bg-dark-bg/50 dark:text-white/55">
            أضف موادك الدراسية لتمييز المحاضرات بألوان واضحة.
          </p>
        ) : (
          <div className="space-y-1.5">
            {subjectStats.map((sub) => {
              const isSelected = selectedSubjectId === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() =>
                    onSelectSubject?.(isSelected ? 'all' : sub.id)
                  }
                  className={cn(
                    'w-full space-y-1 rounded-xl px-2 py-1.5 text-right transition-colors',
                    isSelected
                      ? 'bg-primary-50 ring-1 ring-primary/35 dark:bg-primary/20 dark:ring-lavender/40'
                      : 'hover:bg-background/80 dark:hover:bg-white/[0.04]',
                  )}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex min-w-0 items-center gap-2 font-bold text-dark/85 dark:text-white/85">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: sub.color }}
                      />
                      <span className="truncate">{sub.name}</span>
                    </span>
                    <span className="shrink-0 text-[11px] font-semibold text-dark/50 dark:text-white/50">
                      {sub.count}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-dark/5 dark:bg-white/[0.08]">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${sub.percent}%`,
                        backgroundColor: sub.color,
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </Card>

      {/* Up Next Spotlight Card (inspired by reference bottom-left card) */}
      <Card
        padding="sm"
        className="relative overflow-hidden border-primary/15 bg-gradient-to-br from-surface via-primary-50/40 to-lavender/15 dark:border-white/[0.08] dark:from-dark-surface dark:via-dark-elevated dark:to-primary/20"
      >
        {nextLecture ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-dark/60 dark:text-white/60">
                {formatArabicTime(nextLecture.start_at, timezone)} —{' '}
                {formatArabicTime(nextLecture.end_at, timezone)}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/12 px-2.5 py-0.5 text-[10px] font-extrabold text-primary dark:bg-lavender/20 dark:text-lavender">
                <Clock3 className="h-3 w-3" />
                <span>{formatArabicCountdown(nextLecture.start_at)}</span>
              </span>
            </div>

            <div>
              <p className="text-sm font-extrabold leading-snug text-dark dark:text-white">
                {nextLecture.title}
              </p>
              {nextLecture.instructor && (
                <p className="mt-0.5 text-xs text-dark/60 dark:text-white/60">
                  {nextLecture.instructor}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                disabled={isSnoozing}
                onClick={() => onSnoozeLecture(nextLecture)}
                className="rounded-xl border border-primary/20 bg-surface/80 px-3 py-2 text-xs font-bold text-dark transition-colors hover:border-primary/40 hover:bg-primary-50 disabled:opacity-60 dark:border-white/10 dark:bg-dark-bg/70 dark:text-white dark:hover:bg-white/10"
              >
                {isSnoozing ? 'جاري التأجيل...' : 'تأجيل 10 د'}
              </button>
              <button
                type="button"
                onClick={() => onSelectLecture(nextLecture)}
                className="rounded-xl bg-brand-gradient px-3 py-2 text-xs font-bold text-white shadow-soft transition-opacity hover:opacity-95"
              >
                التفاصيل
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3 py-2">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary-50 text-primary dark:bg-primary/20 dark:text-lavender">
              <BellRing className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-extrabold text-dark dark:text-white">
                لا توجد محاضرات قادمة
              </p>
              <p className="text-[11px] text-dark/55 dark:text-white/55">
                أضف محاضرة لتظهر هنا مع عدّها التنازلي.
              </p>
            </div>
          </div>
        )}
      </Card>
    </aside>
  );
}
