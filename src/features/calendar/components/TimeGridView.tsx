import { useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { computeDayOverlapLayout } from '@/features/calendar/utils/calendarLayout';
import type { LectureWithSubject } from '@/types/database';
import { cn } from '@/utils/cn';
import { resolveLectureColor } from '@/utils/colors';
import {
  ARABIC_WEEKDAYS_SHORT,
  formatArabicTime,
  getDayOfWeekFromDateStr,
  utcIsoToZonedParts,
} from '@/utils/dateTime';

interface TimeGridViewProps {
  dates: string[];
  todayDateStr: string;
  lecturesByDate: Record<string, LectureWithSubject[]>;
  timezone: string;
  onSelectLecture: (lecture: LectureWithSubject) => void;
  onCreateAtSlot: (dateStr: string, startTime: string, endTime: string) => void;
}

const HOUR_HEIGHT_PX = 68;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatHourLabel(hour: number): string {
  if (hour === 0) return '12 ص';
  if (hour < 12) return `${hour} ص`;
  if (hour === 12) return '12 م';
  return `${hour - 12} م`;
}

export function TimeGridView({
  dates,
  todayDateStr,
  lecturesByDate,
  timezone,
  onSelectLecture,
  onCreateAtSlot,
}: TimeGridViewProps) {
  const isDayView = dates.length === 1;

  // On small screens, Week view displays a clean 7-day tap selector + full-width selected day column (zero horizontal scroll!)
  const [mobileSelectedDate, setMobileSelectedDate] = useState<string>(() =>
    dates.includes(todayDateStr) ? todayDateStr : dates[0],
  );

  useEffect(() => {
    if (!dates.includes(mobileSelectedDate)) {
      setMobileSelectedDate(dates.includes(todayDateStr) ? todayDateStr : dates[0]);
    }
  }, [dates, todayDateStr, mobileSelectedDate]);

  const startHour = useMemo(() => {
    for (const dateStr of dates) {
      for (const lecture of lecturesByDate[dateStr] ?? []) {
        const parts = utcIsoToZonedParts(lecture.start_at, timezone);
        if (parts.hour < 6) return 0;
      }
    }
    return 6;
  }, [dates, lecturesByDate, timezone]);

  const hours = useMemo(
    () => Array.from({ length: 24 - startHour }, (_, i) => startHour + i),
    [startHour],
  );

  const totalHeightPx = hours.length * HOUR_HEIGHT_PX;
  const startMinOffset = startHour * 60;

  const nowParts = utcIsoToZonedParts(new Date(), timezone);
  const nowTopPx =
    ((nowParts.minutesFromMidnight - startMinOffset) / 60) * HOUR_HEIGHT_PX;

  const renderDayColumn = (dateStr: string, showExtraDetails: boolean) => {
    const isToday = dateStr === todayDateStr;
    const positioned = computeDayOverlapLayout(lecturesByDate[dateStr] ?? [], timezone);

    return (
      <div
        key={dateStr}
        className={cn(
          'relative min-w-0 border-l border-primary/[0.07] last:border-l-0 dark:border-white/[0.05]',
          isToday && 'bg-primary/[0.03] dark:bg-primary/[0.07]',
        )}
        style={{ height: totalHeightPx }}
      >
        {hours.map((hour, idx) => {
          const slotStart = `${pad2(hour)}:00`;
          const slotEnd = hour < 23 ? `${pad2(hour + 1)}:00` : '23:59';
          return (
            <button
              key={hour}
              type="button"
              aria-label={`إضافة محاضرة في ${dateStr} الساعة ${slotStart}`}
              onClick={() => onCreateAtSlot(dateStr, slotStart, slotEnd)}
              className="group/slot absolute inset-x-0 flex items-center justify-center border-b border-primary/[0.07] transition-colors hover:bg-primary/[0.05] focus:outline-none dark:border-white/[0.05] dark:hover:bg-white/[0.04]"
              style={{ top: idx * HOUR_HEIGHT_PX, height: HOUR_HEIGHT_PX }}
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full border border-dashed border-primary/35 text-primary/60 opacity-0 transition-opacity group-hover/slot:opacity-100 dark:border-lavender/40 dark:text-lavender">
                <Plus className="h-3.5 w-3.5" />
              </span>
            </button>
          );
        })}

        {isToday && nowTopPx >= 0 && nowTopPx <= totalHeightPx && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 z-20 flex items-center"
            style={{ top: nowTopPx }}
          >
            <span className="-mr-1 h-2.5 w-2.5 rounded-full bg-accent ring-2 ring-primary" />
            <div className="h-0.5 flex-1 bg-primary dark:bg-accent" />
          </div>
        )}

        {positioned.map(({ lecture, startMin, endMin, column, totalColumns }) => {
          const topPx = Math.max(2, ((startMin - startMinOffset) / 60) * HOUR_HEIGHT_PX + 2);
          const heightPx = Math.max(40, ((endMin - startMin) / 60) * HOUR_HEIGHT_PX - 6);
          const widthPct = 100 / totalColumns;
          const rightPct = column * widthPct;
          const color = resolveLectureColor(lecture.color, lecture.subject?.color);

          return (
            <button
              key={lecture.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectLecture(lecture);
              }}
              style={{
                top: `${topPx}px`,
                height: `${heightPx}px`,
                width: `calc(${widthPct}% - 4px)`,
                right: `calc(${rightPct}% + 2px)`,
                backgroundColor: color,
              }}
              className="absolute z-10 overflow-hidden rounded-2xl border border-white/25 px-2 py-1.5 text-right text-white shadow-soft transition-all duration-150 hover:z-30 hover:-translate-y-0.5 hover:shadow-card focus:outline-none focus-visible:ring-2 focus-visible:ring-dark dark:focus-visible:ring-white"
            >
              <p className="truncate text-[10px] font-semibold text-white/90">
                {formatArabicTime(lecture.start_at, timezone)} -{' '}
                {formatArabicTime(lecture.end_at, timezone)}
              </p>
              <p className="mt-0.5 truncate text-xs font-extrabold leading-snug">
                {lecture.title}
              </p>
              {showExtraDetails && (lecture.subject?.name || lecture.instructor) && (
                <p className="mt-1 truncate text-[11px] text-white/85">
                  {[lecture.subject?.name, lecture.instructor].filter(Boolean).join(' • ')}
                </p>
              )}
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div className="w-full space-y-3 overflow-hidden">
      {/* MOBILE / TABLET (< md): Zero-scroll compact 7-day selector + single full-width day grid */}
      {!isDayView && (
        <div className="space-y-3 md:hidden">
          <div className="grid grid-cols-7 gap-1">
            {dates.map((dateStr) => {
              const isSelected = dateStr === mobileSelectedDate;
              const isToday = dateStr === todayDateStr;
              const dow = getDayOfWeekFromDateStr(dateStr);
              const dayNum = Number(dateStr.split('-')[2]);
              const count = lecturesByDate[dateStr]?.length ?? 0;

              return (
                <button
                  key={dateStr}
                  type="button"
                  onClick={() => setMobileSelectedDate(dateStr)}
                  className={cn(
                    'flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl py-2 transition-all',
                    isSelected
                      ? 'bg-white text-dark shadow-soft dark:bg-dark-surface dark:text-white'
                      : isToday
                        ? 'glass-pill text-white ring-1 ring-white/60'
                        : 'glass-pill text-white/90',
                  )}
                >
                  <span className="truncate text-[10px] font-bold">
                    {ARABIC_WEEKDAYS_SHORT[dow]}
                  </span>
                  <span className="text-sm font-extrabold leading-none">{dayNum}</span>
                  <span
                    className={cn(
                      'mt-0.5 h-1.5 w-1.5 rounded-full',
                      count > 0
                        ? isSelected
                          ? 'bg-primary dark:bg-accent'
                          : 'bg-accent'
                        : 'bg-transparent',
                    )}
                  />
                </button>
              );
            })}
          </div>

          <div className="calendar-inner-canvas overflow-hidden rounded-[24px] border border-white/60 shadow-glass dark:border-white/[0.08]">
            <div className="max-h-[62vh] overflow-y-auto overflow-x-hidden">
              <div className="grid w-full grid-cols-[52px_minmax(0,1fr)]">
                <div
                  className="relative border-l border-primary/[0.08] dark:border-white/[0.06]"
                  style={{ height: totalHeightPx }}
                >
                  {hours.map((hour, idx) => (
                    <div
                      key={hour}
                      className="absolute inset-x-0 flex items-start justify-center pt-2 text-[10px] font-semibold text-dark/45 dark:text-white/45"
                      style={{ top: idx * HOUR_HEIGHT_PX, height: HOUR_HEIGHT_PX }}
                    >
                      {formatHourLabel(hour)}
                    </div>
                  ))}
                </div>
                {renderDayColumn(mobileSelectedDate, true)}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DESKTOP (md+) OR DAY VIEW (all screens): Fluid grid with zero horizontal scrollbar */}
      <div className={cn(!isDayView && 'hidden md:block', 'space-y-3')}>
        <div
          className={cn(
            'grid w-full gap-1.5',
            isDayView
              ? 'grid-cols-[52px_minmax(0,1fr)] sm:grid-cols-[60px_minmax(0,1fr)]'
              : 'grid-cols-[56px_repeat(7,minmax(0,1fr))]',
          )}
        >
          <div className="glass-pill flex items-center justify-center rounded-2xl px-1 py-2 text-[10px] font-bold text-white/90">
            {timezone === 'Africa/Cairo' ? 'القاهرة' : 'التوقيت'}
          </div>
          {dates.map((dateStr) => {
            const isToday = dateStr === todayDateStr;
            const dow = getDayOfWeekFromDateStr(dateStr);
            const dayNum = Number(dateStr.split('-')[2]);

            return (
              <div
                key={dateStr}
                className={cn(
                  'flex min-w-0 items-center justify-center gap-1.5 rounded-2xl px-2 py-2 transition-all',
                  isToday
                    ? 'bg-white text-dark shadow-soft dark:bg-dark-surface dark:text-white'
                    : 'glass-pill text-white',
                )}
              >
                <span
                  className={cn(
                    'truncate text-[11px] font-semibold',
                    isToday ? 'text-dark/65 dark:text-white/70' : 'text-white/85',
                  )}
                >
                  {ARABIC_WEEKDAYS_SHORT[dow]}
                </span>
                <span className="text-base font-extrabold leading-none">{dayNum}</span>
              </div>
            );
          })}
        </div>

        <div className="calendar-inner-canvas overflow-hidden rounded-[26px] border border-white/60 shadow-glass dark:border-white/[0.08]">
          <div className="max-h-[64vh] overflow-y-auto overflow-x-hidden">
            <div
              className={cn(
                'grid w-full',
                isDayView
                  ? 'grid-cols-[52px_minmax(0,1fr)] sm:grid-cols-[60px_minmax(0,1fr)]'
                  : 'grid-cols-[56px_repeat(7,minmax(0,1fr))]',
              )}
            >
              <div
                className="relative border-l border-primary/[0.08] dark:border-white/[0.06]"
                style={{ height: totalHeightPx }}
              >
                {hours.map((hour, idx) => (
                  <div
                    key={hour}
                    className="absolute inset-x-0 flex items-start justify-center pt-2 text-[10px] font-semibold text-dark/45 dark:text-white/45"
                    style={{ top: idx * HOUR_HEIGHT_PX, height: HOUR_HEIGHT_PX }}
                  >
                    {formatHourLabel(hour)}
                  </div>
                ))}
              </div>

              {dates.map((dateStr) => renderDayColumn(dateStr, isDayView))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
