import { CalendarDays, Globe2, Plus, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { getArabicTimeGreeting, getTimezoneLabel } from '@/utils/timezones';

interface WelcomeBannerProps {
  fullName: string;
  timezone: string;
  todayCount: number;
  onQuickAdd: () => void;
}

export function WelcomeBanner({
  fullName,
  timezone,
  todayCount,
  onQuickAdd,
}: WelcomeBannerProps) {
  const greeting = getArabicTimeGreeting();

  return (
    <section className="relative overflow-hidden rounded-3xl bg-brand-gradient p-6 text-white shadow-glow sm:p-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-20 right-1/4 h-48 w-48 rounded-full bg-accent/20 blur-3xl"
      />

      <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-bold backdrop-blur-sm">
            <Sparkles className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>جدولك.. في موعده</span>
          </div>

          <h2 className="text-2xl font-extrabold sm:text-3xl">
            {greeting}، {fullName} 👋
          </h2>

          <p className="max-w-xl text-sm leading-relaxed text-white/85">
            {todayCount > 0
              ? `لديك ${todayCount} ${
                  todayCount === 1 ? 'محاضرة' : todayCount === 2 ? 'محاضرتان' : 'محاضرات'
                } مجدولة اليوم. تابع جدولك واستعد لكل موعد بسهولة.`
              : 'لا توجد محاضرات مجدولة لليوم. يمكنك إضافة محاضرة جديدة أو تصفح تقويمك الأسبوعي.'}
          </p>

          <div className="inline-flex items-center gap-2 text-xs font-semibold text-white/80">
            <Globe2 className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>المنطقة الزمنية: {getTimezoneLabel(timezone)}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="secondary"
            size="lg"
            onClick={onQuickAdd}
            leftIcon={<Plus className="h-5 w-5" />}
            className="bg-white text-primary shadow-card hover:bg-primary-50 dark:bg-white dark:text-primary dark:hover:bg-primary-50"
          >
            إضافة محاضرة سريعة
          </Button>
          <Link to="/calendar">
            <Button
              type="button"
              variant="ghost"
              size="lg"
              leftIcon={<CalendarDays className="h-4 w-4" />}
              className="border border-white/30 text-white hover:bg-white/15 hover:text-white"
            >
              عرض التقويم
            </Button>
          </Link>
        </div>
      </div>
    </section>
  );
}
