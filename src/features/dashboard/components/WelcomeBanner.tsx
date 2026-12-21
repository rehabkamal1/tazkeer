import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Globe2,
  Plus,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import type { LectureWithSubject } from '@/types/database';
import { cn } from '@/utils/cn';
import { resolveLectureColor } from '@/utils/colors';
import { formatArabicTime, getDisplayLectureStatus } from '@/utils/dateTime';
import { getArabicTimeGreeting, getTimezoneLabel } from '@/utils/timezones';

interface WelcomeBannerProps {
  fullName: string;
  timezone: string;
  todayCount: number;
  todayLectures?: LectureWithSubject[];
  nowMs?: number;
  onQuickAdd: () => void;
  onSelectLecture?: (lecture: LectureWithSubject) => void;
  onViewAllToday?: () => void;
}

export function WelcomeBanner({
  fullName,
  timezone,
  todayCount,
  todayLectures = [],
  nowMs = Date.now(),
  onQuickAdd,
  onSelectLecture,
  onViewAllToday,
}: WelcomeBannerProps) {
  const greeting = getArabicTimeGreeting();

  return (
    <section className="relative overflow-hidden rounded-3xl bg-brand-gradient p-5 text-white shadow-glow sm:p-7">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-20 right-1/4 h-48 w-48 rounded-full bg-accent/20 blur-3xl"
      />

      <div className="relative space-y-5">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-bold backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>جدولك.. في موعده</span>
            </div>

            <h2 className="text-xl font-extrabold sm:text-3xl">
              {greeting}، {fullName} 👋
            </h2>

            <p className="max-w-xl text-sm leading-relaxed text-white/85">
              {todayCount > 0
                ? `لديك اليوم ${todayCount} ${
                    todayCount === 1 ? 'محاضرة' : todayCount === 2 ? 'محاضرتان' : 'محاضرات'
                  } مرتّبة حسب الميعاد. اضغط على أي محاضرة لعرض تفاصيلها الكاملة.`
                : 'لا توجد محاضرات مجدولة لليوم. يمكنك إضافة محاضرة جديدة أو تصفح تقويمك الأسبوعي.'}
            </p>

            <div className="inline-flex items-center gap-2 text-xs font-semibold text-white/80">
              <Globe2 className="h-4 w-4 text-accent" aria-hidden="true" />
              <span>المنطقة الزمنية: {getTimezoneLabel(timezone)}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={onQuickAdd}
              leftIcon={<Plus className="h-4 w-4" />}
              className="bg-white text-primary shadow-card hover:bg-primary-50 dark:bg-white dark:text-primary dark:hover:bg-primary-50"
            >
              إضافة محاضرة سريعة
            </Button>
            <Link to="/calendar">
              <Button
                type="button"
                variant="ghost"
                size="md"
                leftIcon={<CalendarDays className="h-4 w-4" />}
                className="border border-white/30 text-white hover:bg-white/15 hover:text-white"
              >
                عرض التقويم
              </Button>
            </Link>
          </div>
        </div>

        {/* Immediate Today's Lectures Sorted by Time */}
        {todayLectures.length > 0 && (
          <div className="rounded-2xl border border-white/20 bg-white/12 p-3.5 backdrop-blur-md">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-white">
                <Clock3 className="h-3.5 w-3.5 text-accent" />
                <span>محاضراتك اليوم (مرتّبة حسب الميعاد)</span>
              </span>
              {onViewAllToday && (
                <button
                  type="button"
                  onClick={onViewAllToday}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-white/90 hover:text-white hover:underline"
                >
                  <span>عرض الكل ({todayLectures.length})</span>
                  <ArrowLeft className="h-3 w-3" />
                </button>
              )}
            </div>

            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {todayLectures.slice(0, 6).map((lecture) => {
                const status = getDisplayLectureStatus(lecture, nowMs);
                const isDone = status === 'completed';
                const isOngoing = status === 'ongoing';
                const dotColor = resolveLectureColor(lecture.color, lecture.subject?.color);

                return (
                  <button
                    key={lecture.id}
                    type="button"
                    onClick={() => onSelectLecture?.(lecture)}
                    className={cn(
                      'flex min-w-0 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-right transition-all hover:bg-white/25',
                      isOngoing
                        ? 'border-accent/80 bg-white/25 ring-1 ring-accent/50'
                        : 'border-white/15 bg-white/15',
                      isDone && 'opacity-70',
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-white/50"
                        style={{ backgroundColor: dotColor }}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold text-white">
                          {lecture.title}
                        </p>
                        <p className="truncate text-[11px] font-semibold text-white/80">
                          {formatArabicTime(lecture.start_at, timezone)} —{' '}
                          {formatArabicTime(lecture.end_at, timezone)}
                        </p>
                      </div>
                    </div>

                    {isOngoing ? (
                      <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[10px] font-extrabold text-dark">
                        الآن
                      </span>
                    ) : isDone ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" />
                    ) : (
                      <ArrowLeft className="h-3.5 w-3.5 shrink-0 text-white/75" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
