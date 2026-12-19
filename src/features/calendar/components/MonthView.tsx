import { CheckCircle2, Plus } from 'lucide-react';
import type { LectureWithSubject } from '@/types/database';
import { cn } from '@/utils/cn';
import { resolveLectureColor } from '@/utils/colors';
import {
  ARABIC_WEEKDAYS_FULL,
  ARABIC_WEEKDAYS_SHORT,
  CALENDAR_WEEKDAY_ORDER,
  formatArabicTime,
  getDisplayLectureStatus,
} from '@/utils/dateTime';

interface MonthViewProps {
  dates: string[];
  anchorDateStr: string;
  todayDateStr: string;
  lecturesByDate: Record<string, LectureWithSubject[]>;
  timezone: string;
  onSelectLecture: (lecture: LectureWithSubject) => void;
  onCreateAtDate: (dateStr: string) => void;
  onFocusDay: (dateStr: string) => void;
}

const MAX_VISIBLE_PER_CELL = 3;

export function MonthView({
  dates,
  anchorDateStr,
  todayDateStr,
  lecturesByDate,
  timezone,
  onSelectLecture,
  onCreateAtDate,
  onFocusDay,
}: MonthViewProps) {
  const activeMonthPrefix = anchorDateStr.slice(0, 7);

  return (
    <div className="overflow-hidden rounded-3xl border border-primary/10 bg-surface shadow-card dark:border-dark-border dark:bg-dark-surface">
      {/* Weekday Header */}
      <div className="grid grid-cols-7 border-b border-primary/10 bg-primary-50/50 dark:border-dark-border dark:bg-dark-elevated/60">
        {CALENDAR_WEEKDAY_ORDER.map((dayIndex) => (
          <div
            key={dayIndex}
            className="min-w-0 truncate py-2.5 text-center text-[11px] font-extrabold text-dark/75 sm:py-3 sm:text-xs dark:text-white/80"
          >
            <span className="sm:hidden">{ARABIC_WEEKDAYS_SHORT[dayIndex]}</span>
            <span className="hidden sm:inline">{ARABIC_WEEKDAYS_FULL[dayIndex]}</span>
          </div>
        ))}
      </div>

      {/* Month Grid */}
      <div className="grid grid-cols-7 divide-x divide-x-reverse divide-primary/10 dark:divide-dark-border">
        {dates.map((dateStr) => {
          const isCurrentMonth = dateStr.startsWith(activeMonthPrefix);
          const isToday = dateStr === todayDateStr;
          const dayNumber = Number(dateStr.split('-')[2]);
          const dayLectures = lecturesByDate[dateStr] ?? [];
          const visible = dayLectures.slice(0, MAX_VISIBLE_PER_CELL);
          const remaining = dayLectures.length - visible.length;

          return (
            <div
              key={dateStr}
              onClick={() => onCreateAtDate(dateStr)}
              role="button"
              tabIndex={0}
              aria-label={`إضافة محاضرة في ${dateStr}`}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onCreateAtDate(dateStr);
                }
              }}
              className={cn(
                'group relative min-h-[86px] min-w-0 cursor-pointer overflow-hidden border-b border-primary/10 p-1 transition-colors hover:bg-primary-50/35 sm:min-h-[124px] sm:p-2 dark:border-dark-border dark:hover:bg-dark-elevated/40',
                !isCurrentMonth && 'bg-background/60 opacity-55 dark:bg-dark-bg/40',
                isToday && 'bg-primary-50/45 dark:bg-primary/10',
              )}
            >
              <div className="mb-1.5 flex items-center justify-between">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onFocusDay(dateStr);
                  }}
                  title="عرض محاضرات هذا اليوم"
                  aria-label={`عرض محاضرات ${dateStr}`}
                  className={cn(
                    'flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold transition-colors',
                    isToday
                      ? 'bg-primary text-white shadow-soft'
                      : 'text-dark/80 hover:bg-primary/15 hover:text-primary dark:text-white/85 dark:hover:bg-primary/25 dark:hover:text-lavender',
                  )}
                >
                  {dayNumber}
                </button>

                <span
                  aria-hidden="true"
                  className="hidden h-6 w-6 items-center justify-center rounded-lg text-primary/70 opacity-0 transition-opacity group-hover:opacity-100 sm:flex dark:text-secondary"
                >
                  <Plus className="h-3.5 w-3.5" />
                </span>
              </div>

              <div className="space-y-1">
                {visible.map((lecture) => {
                  const color = resolveLectureColor(
                    lecture.color,
                    lecture.subject?.color,
                  );
                  const displayStatus = getDisplayLectureStatus(lecture);
                  const isPast =
                    displayStatus === 'completed' || displayStatus === 'cancelled';

                  return (
                    <button
                      key={lecture.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectLecture(lecture);
                      }}
                      title={`${lecture.title} — ${formatArabicTime(lecture.start_at, timezone)}`}
                      className={cn(
                        'flex w-full items-center gap-1 truncate rounded-lg px-1.5 py-1 text-right text-[11px] font-bold text-white shadow-sm transition-opacity hover:opacity-90',
                        isPast && 'opacity-60 saturate-75',
                        displayStatus === 'cancelled' && 'line-through',
                      )}
                      style={{ backgroundColor: color }}
                    >
                      {displayStatus === 'completed' && (
                        <CheckCircle2 className="h-3 w-3 shrink-0 opacity-90" />
                      )}
                      <span className="hidden shrink-0 opacity-90 sm:inline">
                        {formatArabicTime(lecture.start_at, timezone)}
                      </span>
                      <span className="truncate">{lecture.title}</span>
                    </button>
                  );
                })}

                {remaining > 0 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onFocusDay(dateStr);
                    }}
                    className="w-full rounded-lg bg-primary-50 px-1.5 py-0.5 text-center text-[10px] font-extrabold text-primary hover:bg-primary-100 dark:bg-dark-elevated dark:text-secondary"
                  >
                    +{remaining} محاضرات أخرى
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
