import {
  ArrowLeft,
  BellRing,
  CalendarClock,
  CheckCircle2,
  Clock3,
  Download,
  ShieldCheck,
  Smartphone,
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

const FEATURES = [
  {
    icon: CalendarClock,
    title: 'تنظيم ذكي لجدول المحاضرات',
    description:
      'رتّب محاضراتك اليومية والأسبوعية في مكان واحد بواجهة عربية واضحة ومريحة للعين.',
  },
  {
    icon: BellRing,
    title: 'جاهزية لتنبيهات دقيقة في موعدها',
    description:
      'بنية متكاملة مصممة لدعم التذكيرات المجدولة للمحاضرات بحيث لا يفوتك أي موعد مهم.',
  },
  {
    icon: Smartphone,
    title: 'تطبيق ويب متكامل (PWA)',
    description:
      'ثبّت «تذكير» مباشرة على هاتفك أو جهازك اللوحي أو حاسوبك لتجربة سريعة وسلسة.',
  },
  {
    icon: ShieldCheck,
    title: 'حساب شخصي آمن ومستقل',
    description:
      'مصادقة حقيقية وحماية كاملة لبياناتك عبر سياسات أمان الصفوف (RLS) لكل مستخدم.',
  },
];

const PREVIEW_ITEMS = [
  {
    title: 'مقدمة في هندسة البرمجيات',
    time: '09:00 صباحاً',
    location: 'القاعة B-204',
    status: 'بعد 15 دقيقة',
    highlight: true,
  },
  {
    title: 'قواعد البيانات المتقدمة',
    time: '11:30 صباحاً',
    location: 'معمل الحاسوب 3',
    status: 'اليوم',
    highlight: false,
  },
  {
    title: 'تصميم واجهات المستخدم',
    time: '02:00 مساءً',
    location: 'مدرج 1',
    status: 'اليوم',
    highlight: false,
  },
];

export function LandingPage() {
  const { isAuthenticated } = useAuth();
  const { canInstall, promptInstall } = usePwaInstall();

  return (
    <div className="min-h-screen bg-background text-dark dark:bg-dark-bg dark:text-white flex flex-col">
      <OfflineBanner />
      <SupabaseConfigBanner />

      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-primary/10 bg-surface/85 backdrop-blur-md dark:border-dark-border dark:bg-dark-surface/85">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:h-20 sm:px-6">
          <BrandLogo size="sm" showTagline linkTo="/" />

          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle />

            {isAuthenticated ? (
              <Link to="/dashboard">
                <Button variant="primary" size="sm" rightIcon={<ArrowLeft className="h-4 w-4" />}>
                  لوحة التحكم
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
        {/* Hero Section */}
        <section className="relative overflow-hidden bg-soft-hero py-14 sm:py-20 lg:py-24">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12">
            {/* Hero Copy */}
            <div className="space-y-6 text-center lg:col-span-6 lg:text-right">
              <Badge variant="primary" className="mx-auto lg:mx-0">
                <Sparkles className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                <span>جدولك.. في موعده</span>
              </Badge>

              <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-dark sm:text-5xl dark:text-white">
                نظّم محاضراتك بسهولة
                <span className="mt-2 block bg-gradient-to-l from-primary via-primary-600 to-secondary bg-clip-text text-transparent">
                  وكن دائماً في الموعد
                </span>
              </h1>

              <p className="mx-auto max-w-xl text-base leading-8 text-dark/70 sm:text-lg lg:mx-0 dark:text-white/70">
                <strong className="font-bold text-dark dark:text-white">تذكير</strong> هو تطبيق
                حديث لجدولة المحاضرات والتذكير بها، صُمم بواجهة عربية أنيقة وتجربة سلسة تساعد
                الطلاب والمحاضرين على متابعة جداولهم اليومية بكل راحة ووضوح.
              </p>

              <div className="flex flex-col items-center justify-center gap-3 pt-2 sm:flex-row lg:justify-start">
                {isAuthenticated ? (
                  <Link to="/dashboard" className="w-full sm:w-auto">
                    <Button
                      variant="primary"
                      size="lg"
                      fullWidth
                      rightIcon={<ArrowLeft className="h-5 w-5" />}
                    >
                      الانتقال إلى لوحة التحكم
                    </Button>
                  </Link>
                ) : (
                  <>
                    <Link to="/register" className="w-full sm:w-auto">
                      <Button
                        variant="primary"
                        size="lg"
                        fullWidth
                        rightIcon={<ArrowLeft className="h-5 w-5" />}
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

              <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 pt-2 text-xs font-semibold text-dark/60 lg:justify-start dark:text-white/60">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-primary dark:text-secondary" />
                  دعم كامل للغة العربية RTL
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-primary dark:text-secondary" />
                  وضع فاتح وداكن مريح
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-primary dark:text-secondary" />
                  يعمل كتطبيق قابل للتثبيت
                </span>
              </div>
            </div>

            {/* Hero Preview Mock Card */}
            <div className="min-w-0 lg:col-span-6">
              <div className="relative mx-auto max-w-lg overflow-hidden rounded-[2rem] p-1">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-[2rem] bg-gradient-to-tr from-primary/20 via-secondary/15 to-accent/20 blur-2xl"
                />

                <Card padding="lg" className="relative overflow-hidden">
                  <div className="mb-5 flex items-center justify-between border-b border-primary/10 pb-4 dark:border-dark-border">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-gradient text-white shadow-soft">
                        <Clock3 className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-sm font-extrabold text-dark dark:text-white">
                          نظرة على جدول اليوم
                        </p>
                        <p className="text-xs text-dark/55 dark:text-white/55">
                          معاينة توضيحية لتجربة تذكير
                        </p>
                      </div>
                    </div>
                    <Badge variant="accent">معاينة</Badge>
                  </div>

                  <div className="space-y-3">
                    {PREVIEW_ITEMS.map((item) => (
                      <div
                        key={item.title}
                        className={
                          item.highlight
                            ? 'rounded-2xl border border-primary/25 bg-primary-50/75 p-4 transition-transform duration-200 hover:-translate-y-0.5 dark:border-secondary/35 dark:bg-primary/15'
                            : 'rounded-2xl border border-primary/10 bg-background/70 p-4 transition-transform duration-200 hover:-translate-y-0.5 dark:border-dark-border dark:bg-dark-elevated/60'
                        }
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1">
                            <p className="text-sm font-extrabold text-dark dark:text-white">
                              {item.title}
                            </p>
                            <p className="text-xs text-dark/60 dark:text-white/60">
                              {item.time} • {item.location}
                            </p>
                          </div>
                          <Badge variant={item.highlight ? 'primary' : 'neutral'}>
                            {item.status}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section className="py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center space-y-3">
              <Badge variant="primary">لماذا تذكير؟</Badge>
              <h2 className="text-2xl font-extrabold text-dark sm:text-3xl dark:text-white">
                كل ما تحتاجه لتبقى منظماً ومستعداً لمحاضراتك
              </h2>
              <p className="text-sm leading-relaxed text-dark/65 sm:text-base dark:text-white/65">
                صممنا تذكير بعناية ليجمع بين البساطة والسرعة والأمان في تجربة يومية مريحة على
                جميع أجهزتك.
              </p>
            </div>

            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <Card
                    key={feature.title}
                    padding="md"
                    className="group transition-all duration-200 hover:-translate-y-1 hover:border-primary/25 dark:hover:border-secondary/35"
                  >
                    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-primary transition-colors group-hover:bg-brand-gradient group-hover:text-white dark:bg-dark-elevated dark:text-secondary">
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <h3 className="mb-2 text-base font-extrabold text-dark dark:text-white">
                      {feature.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-dark/65 dark:text-white/65">
                      {feature.description}
                    </p>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="pb-16 sm:pb-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="relative overflow-hidden rounded-3xl bg-brand-gradient px-6 py-12 text-center text-white shadow-glow sm:px-12">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -left-12 -top-12 h-44 w-44 rounded-full bg-white/10 blur-2xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-12 -right-12 h-44 w-44 rounded-full bg-accent/25 blur-2xl"
              />

              <div className="relative mx-auto max-w-2xl space-y-4">
                <h2 className="text-2xl font-extrabold sm:text-3xl">
                  جاهز لتجربة تذكير؟
                </h2>
                <p className="text-sm leading-relaxed text-white/85 sm:text-base">
                  أنشئ حسابك الآن في أقل من دقيقة وابدأ بتجهيز ملفك الشخصي ومنطقتك الزمنية
                  استعداداً لجدول محاضراتك.
                </p>
                <div className="flex flex-col items-center justify-center gap-3 pt-2 sm:flex-row">
                  <Link to={isAuthenticated ? '/dashboard' : '/register'}>
                    <Button
                      variant="secondary"
                      size="lg"
                      className="bg-white text-primary hover:bg-primary-50 dark:bg-white dark:text-primary dark:hover:bg-primary-50"
                    >
                      {isAuthenticated ? 'الانتقال إلى لوحة التحكم' : 'إنشاء حساب مجاني'}
                    </Button>
                  </Link>
                  {!isAuthenticated && (
                    <Link to="/login">
                      <Button
                        variant="ghost"
                        size="lg"
                        className="border border-white/30 text-white hover:bg-white/10 hover:text-white"
                      >
                        لدي حساب بالفعل
                      </Button>
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-primary/10 bg-surface py-8 dark:border-dark-border dark:bg-dark-surface">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6">
          <BrandLogo size="sm" showTagline />
          <p className="text-xs font-medium text-dark/55 dark:text-white/55">
            © {new Date().getFullYear()} تذكير — جميع الحقوق محفوظة.
          </p>
        </div>
      </footer>
    </div>
  );
}
