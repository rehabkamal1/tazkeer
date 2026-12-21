import type { ReactNode } from 'react';
import {
  ArrowRight,
  BellRing,
  CalendarDays,
  CheckCircle2,
  Clock3,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '@/components/common/BrandLogo';
import { OfflineBanner } from '@/components/common/OfflineBanner';
import { SupabaseConfigBanner } from '@/components/common/SupabaseConfigBanner';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { Card } from '@/components/ui/Card';
import { cn } from '@/utils/cn';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  activeTab?: 'login' | 'register';
  children: ReactNode;
  footer?: ReactNode;
}

const SHOWCASE_HIGHLIGHTS = [
  {
    icon: CalendarDays,
    title: 'جدول أسبوعي وأجندة ذكية',
    desc: 'نظّم موادك ومحاضراتك المتكررة بمواعيد مخصصة لكل يوم.',
  },
  {
    icon: BellRing,
    title: 'تذكيرات فورية قبل المحاضرة',
    desc: 'تنبيهات دقيقة قبل 60 و30 و10 دقائق وعند بدء المحاضرة.',
  },
  {
    icon: ShieldCheck,
    title: 'حماية وخصوصية كاملة',
    desc: 'حسابك وجدولك محميان بالكامل ولا يطّلع عليهما غيرك.',
  },
];

export function AuthLayout({
  title,
  subtitle,
  activeTab,
  children,
  footer,
}: AuthLayoutProps) {
  const isRegister = activeTab === 'register';

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-background bg-soft-hero text-dark dark:bg-dark-bg dark:text-white">
      <OfflineBanner />
      <SupabaseConfigBanner />

      {/* Top Navigation */}
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4 sm:px-6 sm:py-5">
        <BrandLogo size="sm" showTagline linkTo="/" />
        <div className="flex items-center gap-2 sm:gap-2.5">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-primary/10 bg-surface/80 px-3 py-2 text-xs font-bold text-dark/75 backdrop-blur-sm transition-colors hover:border-primary/30 hover:text-primary dark:border-white/10 dark:bg-dark-surface/80 dark:text-white/80 dark:hover:text-lavender"
          >
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
            <span>الرئيسية</span>
          </Link>
          <ThemeToggle />
        </div>
      </header>

      {/* Main Split-Screen Workspace */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-4 pb-12 pt-2 sm:px-6 lg:py-6">
        <div className="grid w-full items-stretch gap-8 lg:grid-cols-12">
          {/* Form Column */}
          <div className="flex flex-col justify-center lg:col-span-6 xl:col-span-5">
            <div className="mx-auto w-full max-w-md space-y-5">
              {/* Segmented Quick Switcher for Login / Register */}
              {activeTab && (
                <div className="grid grid-cols-2 rounded-2xl border border-primary/15 bg-surface/90 p-1.5 shadow-soft dark:border-white/10 dark:bg-dark-surface/90">
                  <Link
                    to="/login"
                    className={cn(
                      'rounded-xl py-2.5 text-center text-xs font-extrabold transition-all',
                      activeTab === 'login'
                        ? 'bg-brand-gradient text-white shadow-soft'
                        : 'text-dark/65 hover:text-primary dark:text-white/65 dark:hover:text-lavender',
                    )}
                  >
                    تسجيل الدخول
                  </Link>
                  <Link
                    to="/register"
                    className={cn(
                      'rounded-xl py-2.5 text-center text-xs font-extrabold transition-all',
                      activeTab === 'register'
                        ? 'bg-brand-gradient text-white shadow-soft'
                        : 'text-dark/65 hover:text-primary dark:text-white/65 dark:hover:text-lavender',
                    )}
                  >
                    حساب جديد
                  </Link>
                </div>
              )}

              <Card
                padding="lg"
                className="relative overflow-hidden border-primary/15 shadow-card dark:border-white/[0.08]"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-brand-gradient"
                />

                <div className="mb-5 space-y-1 text-right sm:mb-6 sm:space-y-1.5">
                  <h1 className="text-xl font-extrabold tracking-tight text-dark sm:text-[1.7rem] dark:text-white">
                    {title}
                  </h1>
                  <p className="text-xs leading-relaxed text-dark/65 sm:text-sm dark:text-white/65">
                    {subtitle}
                  </p>
                </div>

                {children}
              </Card>

              {footer && (
                <div className="text-center text-sm text-dark/70 dark:text-white/70">
                  {footer}
                </div>
              )}
            </div>
          </div>

          {/* Premium Brand Showcase Panel (Desktop) */}
          <aside className="hidden lg:col-span-6 lg:flex xl:col-span-7">
            <div className="relative flex w-full flex-col justify-between overflow-hidden rounded-[32px] bg-gradient-to-br from-deep-purple via-primary to-[#8B6EF3] p-8 text-white shadow-glow xl:p-10">
              {/* Decorative soft orbs */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -left-20 -top-20 h-72 w-72 rounded-full bg-white/15 blur-3xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-24 -right-16 h-72 w-72 rounded-full bg-accent/25 blur-3xl"
              />

              {/* Top Brand Story */}
              <div className="relative space-y-5">
                <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/15 px-3.5 py-1.5 text-xs font-extrabold backdrop-blur-md">
                  <Sparkles className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  <span>جدولك.. في موعده</span>
                </div>

                <div className="space-y-2.5">
                  <h2 className="text-3xl font-extrabold leading-snug xl:text-4xl">
                    {isRegister
                      ? 'ابدأ رحلتك الدراسية المنظّمة في أقل من دقيقة'
                      : 'كل محاضراتك وتنبيهاتك في مكان واحد أنيق'}
                  </h2>
                  <p className="max-w-lg text-sm leading-relaxed text-white/85">
                    تذكير يجمع بين الجدول الأسبوعي الاحترافي، التكرار الذكي، وكشف التعارضات مع
                    تنبيهات فورية تصل إلى جهازك في الوقت المناسب تماماً.
                  </p>
                </div>
              </div>

              {/* Glassmorphic Mini Schedule Preview */}
              <div className="relative my-6 rounded-3xl border border-white/20 bg-white/12 p-4 backdrop-blur-md">
                <div className="mb-3 flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-extrabold text-white">
                    <Clock3 className="h-3.5 w-3.5 text-accent" />
                    <span>معاينة أجندة اليوم</span>
                  </span>
                  <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold">
                    بتوقيت القاهرة
                  </span>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-3 rounded-2xl bg-white/95 p-3 text-dark shadow-soft dark:bg-dark-surface/95 dark:text-white">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="h-9 w-1.5 shrink-0 rounded-full bg-primary" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold">
                          هندسة البرمجيات المتقدمة
                        </p>
                        <p className="text-[11px] text-dark/60 dark:text-white/60">
                          10:00 ص – 12:00 م • د. كريم سامي
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-primary-50 px-2.5 py-1 text-[10px] font-extrabold text-primary dark:bg-primary/25 dark:text-lavender">
                      تذكير قبل 10 د
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded-2xl bg-white/85 p-3 text-dark dark:bg-dark-surface/80 dark:text-white">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="h-9 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold">
                          تصميم قواعد البيانات
                        </p>
                        <p className="text-[11px] text-dark/60 dark:text-white/60">
                          02:00 م – 03:30 م • متكررة كل ثلاثاء وخميس
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" />
                      <span>بدون تعارض</span>
                    </span>
                  </div>
                </div>
              </div>

              {/* Bottom Feature Highlights */}
              <div className="relative grid gap-3 sm:grid-cols-3">
                {SHOWCASE_HIGHLIGHTS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="rounded-2xl border border-white/15 bg-white/10 p-3 backdrop-blur-sm"
                    >
                      <Icon className="mb-2 h-4 w-4 text-accent" aria-hidden="true" />
                      <p className="text-xs font-extrabold text-white">{item.title}</p>
                      <p className="mt-1 text-[11px] leading-relaxed text-white/75">
                        {item.desc}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
