import { useState } from 'react';
import {
  ArrowLeft,
  BellRing,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Download,
  ExternalLink,
  Repeat,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '@/components/common/BrandLogo';
import { OfflineBanner } from '@/components/common/OfflineBanner';
import { SupabaseConfigBanner } from '@/components/common/SupabaseConfigBanner';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { usePwaInstall } from '@/hooks/usePwaInstall';
import { cn } from '@/utils/cn';

const CORE_PILLARS = [
  {
    icon: CalendarDays,
    title: 'جدول واضح ومرتّب',
    description:
      'أجندة يومية وجدول أسبوعي بألوان المواد، مع كشف تلقائي لتعارض الأوقات.',
  },
  {
    icon: Repeat,
    title: 'تكرار ذكي بدون عناء',
    description:
      'أضف جدولك الأسبوعي مرة واحدة بأوقات مختلفة لكل يوم وعدّل أي موعد منفرد بسهولة.',
  },
  {
    icon: BellRing,
    title: 'تذكيرات في موعدها',
    description:
      'تنبيهات فورية قبل المحاضرة بـ 60 و30 و10 دقائق مع زر الانضمام المباشر.',
  },
];

const SIMPLE_STEPS = [
  { num: '1', title: 'أنشئ حسابك', desc: 'تسجيل سريع ومجاني مع حماية كاملة لبياناتك.' },
  { num: '2', title: 'أضف جدولك', desc: 'موادك بألوانها ومحاضراتك الفردية أو المتكررة.' },
  { num: '3', title: 'استلم تذكيرك', desc: 'تنبيهات ذكية قبل كل محاضرة ورابط انضمام فوري.' },
];

const PREVIEW_LECTURES = [
  {
    color: '#7251E8',
    subject: 'هندسة البرمجيات',
    title: 'معمارية التطبيقات الحديثة',
    time: '09:00 ص – 10:30 ص',
    badge: 'بعد 15 د',
    highlight: true,
  },
  {
    color: '#10B981',
    subject: 'قواعد البيانات',
    title: 'تصميم الفهارس والاستعلامات',
    time: '11:30 ص – 01:00 م',
    badge: 'اليوم',
    highlight: false,
  },
];

const FAQ_ITEMS = [
  {
    q: 'هل تطبيق تذكير مجاني؟',
    a: 'نعم، إنشاء الحساب وتنظيم جدولك واستقبال التذكيرات مجاني بالكامل.',
  },
  {
    q: 'هل يعمل كتطبيق على الموبايل؟',
    a: 'نعم، يمكنك تثبيته مباشرة على أندرويد وiPhone والكمبيوتر كـ PWA بضغطة واحدة.',
  },
  {
    q: 'هل تصل التذكيرات عند إغلاق المتصفح؟',
    a: 'نعم على المتصفحات والأجهزة الداعمة لـ Web Push، حيث تُرسل التنبيهات تلقائياً من الخادم.',
  },
  {
    q: 'هل بياناتي وجدولي في أمان؟',
    a: 'بالكامل — كل حساب معزول تماماً عبر سياسات أمان الصفوف (RLS) ولا يطّلع أحد على جدولك.',
  },
];

export function LandingPage() {
  const { isAuthenticated, isAdmin } = useAuth();
  const { canInstall, promptInstall } = usePwaInstall();
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const authenticatedHome = isAdmin ? '/admin' : '/dashboard';

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-background text-dark dark:bg-dark-bg dark:text-white">
      <OfflineBanner />
      <SupabaseConfigBanner />

      {/* Clean Minimal Header */}
      <header className="sticky top-0 z-30 border-b border-primary/[0.08] bg-surface/85 backdrop-blur-md dark:border-white/[0.06] dark:bg-dark-surface/85">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <BrandLogo size="sm" showTagline linkTo="/" />

          <div className="flex items-center gap-2">
            <ThemeToggle />

            {isAuthenticated ? (
              <Link to={authenticatedHome}>
                <Button variant="primary" size="sm" rightIcon={<ArrowLeft className="h-4 w-4" />}>
                  {isAdmin ? 'لوحة الإدارة' : 'لوحة التحكم'}
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost" size="sm">
                    تسجيل الدخول
                  </Button>
                </Link>
                <Link to="/register">
                  <Button variant="primary" size="sm">
                    إنشاء حساب
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Focused, Spacious Hero */}
        <section className="relative bg-soft-hero py-12 sm:py-20">
          <div className="mx-auto grid max-w-5xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12">
            {/* Hero Copy */}
            <div className="space-y-5 text-center lg:col-span-6 lg:text-right">
              <Badge variant="primary" className="mx-auto lg:mx-0">
                <Sparkles className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                <span>جدولك.. في موعده</span>
              </Badge>

              <h1 className="text-2xl font-extrabold leading-tight tracking-tight text-dark sm:text-4xl lg:text-[2.75rem] dark:text-white">
                محاضراتك منظّمة
                <span className="mt-1.5 block bg-gradient-to-l from-deep-purple via-primary to-lavender bg-clip-text text-transparent">
                  وتذكيرك دائماً في وقته
                </span>
              </h1>

              <p className="mx-auto max-w-md text-sm leading-7 text-dark/65 sm:text-base lg:mx-0 dark:text-white/65">
                <strong className="font-bold text-dark dark:text-white">تذكير</strong> يجمع جدولك
                الدراسي ومحاضراتك المتكررة وتنبيهاتك الفورية في تطبيق عربي بسيط وأنيق.
              </p>

              <div className="flex flex-col items-center justify-center gap-2.5 pt-1 sm:flex-row lg:justify-start">
                {isAuthenticated ? (
                  <Link to={authenticatedHome} className="w-full sm:w-auto">
                    <Button
                      variant="primary"
                      size="lg"
                      fullWidth
                      rightIcon={<ArrowLeft className="h-4 w-4" />}
                    >
                      {isAdmin ? 'الانتقال إلى لوحة الإدارة' : 'افتح جدولي'}
                    </Button>
                  </Link>
                ) : (
                  <>
                    <Link to="/register" className="w-full sm:w-auto">
                      <Button
                        variant="primary"
                        size="lg"
                        fullWidth
                        rightIcon={<ArrowLeft className="h-4 w-4" />}
                      >
                        ابدأ الآن مجاناً
                      </Button>
                    </Link>
                    <Link to="/login" className="w-full sm:w-auto">
                      <Button variant="outline" size="lg" fullWidth>
                        تسجيل الدخول
                      </Button>
                    </Link>
                  </>
                )}

                {canInstall && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="lg"
                    onClick={() => void promptInstall()}
                    leftIcon={<Download className="h-4 w-4" />}
                    className="w-full sm:w-auto"
                  >
                    تثبيت التطبيق
                  </Button>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-4 pt-1 text-xs font-semibold text-dark/55 lg:justify-start dark:text-white/55">
                <span className="inline-flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5 text-primary dark:text-lavender" />
                  مجاني بالكامل
                </span>
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-primary dark:text-lavender" />
                  خصوصية وأمان
                </span>
                <span className="inline-flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5 text-primary dark:text-lavender" />
                  يعمل على الموبايل والويب
                </span>
              </div>
            </div>

            {/* Minimalist Clean Preview Card */}
            <div className="min-w-0 lg:col-span-6">
              <Card
                padding="md"
                className="mx-auto max-w-md space-y-3 border-primary/15 shadow-card dark:border-white/[0.08]"
              >
                <div className="flex items-center justify-between border-b border-primary/10 pb-3 dark:border-white/[0.06]">
                  <div>
                    <p className="text-xs font-extrabold text-dark dark:text-white">
                      محاضرات اليوم
                    </p>
                    <p className="text-[11px] text-dark/55 dark:text-white/55">
                      مرتّبة تلقائياً حسب الميعاد
                    </p>
                  </div>
                  <Badge variant="primary">تذكير مفعّل</Badge>
                </div>

                <div className="space-y-2.5">
                  {PREVIEW_LECTURES.map((item) => (
                    <div
                      key={item.title}
                      className={cn(
                        'flex items-center justify-between gap-3 rounded-2xl border p-3.5',
                        item.highlight
                          ? 'border-primary/25 bg-primary-50/70 dark:border-lavender/25 dark:bg-primary/15'
                          : 'border-primary/10 bg-background/70 dark:border-white/[0.06] dark:bg-dark-elevated/60',
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className="h-9 w-1 shrink-0 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-extrabold text-dark dark:text-white">
                            {item.title}
                          </p>
                          <p className="mt-0.5 text-[11px] text-dark/60 dark:text-white/60">
                            {item.time} • {item.subject}
                          </p>
                        </div>
                      </div>

                      {item.highlight ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-primary px-2.5 py-1 text-[11px] font-extrabold text-white">
                          <span>انضم</span>
                          <ExternalLink className="h-3 w-3" />
                        </span>
                      ) : (
                        <Badge variant="neutral">{item.badge}</Badge>
                      )}
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          </div>
        </section>

        {/* 3 Focused Pillars */}
        <section className="py-14 sm:py-16">
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <div className="grid gap-5 md:grid-cols-3">
              {CORE_PILLARS.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <Card
                    key={pillar.title}
                    padding="md"
                    className="space-y-3 border-primary/10 dark:border-white/[0.06]"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary-50 text-primary dark:bg-primary/20 dark:text-lavender">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h2 className="text-base font-extrabold text-dark dark:text-white">
                      {pillar.title}
                    </h2>
                    <p className="text-xs leading-relaxed text-dark/65 sm:text-sm dark:text-white/65">
                      {pillar.description}
                    </p>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* Simple 3-Step Strip */}
        <section className="border-y border-primary/[0.08] bg-surface/60 py-12 dark:border-white/[0.05] dark:bg-dark-surface/40">
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <h2 className="mb-8 text-center text-lg font-extrabold text-dark sm:text-2xl dark:text-white">
              كيف تبدأ مع تذكير؟
            </h2>
            <div className="grid gap-6 sm:grid-cols-3">
              {SIMPLE_STEPS.map((step) => (
                <div key={step.num} className="flex items-start gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-gradient text-xs font-extrabold text-white shadow-soft">
                    {step.num}
                  </span>
                  <div>
                    <h3 className="text-sm font-extrabold text-dark dark:text-white">
                      {step.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-dark/60 dark:text-white/60">
                      {step.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Compact FAQ */}
        <section className="py-14 sm:py-16">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <h2 className="mb-6 text-center text-lg font-extrabold text-dark sm:text-2xl dark:text-white">
              أسئلة سريعة
            </h2>
            <div className="space-y-2.5">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <Card key={item.q} padding="none" className="overflow-hidden">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 px-4 py-3.5 text-right text-xs font-extrabold text-dark transition-colors hover:bg-primary-50/40 sm:text-sm dark:text-white dark:hover:bg-white/[0.03]"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={cn(
                          'h-4 w-4 shrink-0 text-primary transition-transform dark:text-lavender',
                          isOpen && 'rotate-180',
                        )}
                      />
                    </button>
                    {isOpen && (
                      <div className="border-t border-primary/10 px-4 py-3 text-xs leading-relaxed text-dark/70 sm:text-sm dark:border-white/[0.06] dark:text-white/70">
                        {item.a}
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* Clean Footer */}
      <footer className="border-t border-primary/10 bg-surface py-6 dark:border-white/[0.06] dark:bg-dark-surface">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 px-4 sm:flex-row sm:px-6">
          <BrandLogo size="sm" showTagline />
          <p className="text-xs text-dark/55 dark:text-white/55">
            © {new Date().getFullYear()} تذكير — جدولك.. في موعده
          </p>
        </div>
      </footer>
    </div>
  );
}
