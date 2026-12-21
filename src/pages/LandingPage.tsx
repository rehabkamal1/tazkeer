import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BellRing,
  BookOpen,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Download,
  ExternalLink,
  Layers,
  Repeat,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserCheck,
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

const QUICK_HIGHLIGHTS = [
  { value: '4 أوضاع', label: 'أسبوعي • يومي • شهري • أجندة' },
  { value: '5 تذكيرات', label: 'قبل 60 و30 و10 د وعند البداية وبعدها' },
  { value: 'كشف تلقائي', label: 'لتعارض الأوقات وتكرار الجداول' },
  { value: 'PWA متكامل', label: 'قابل للتثبيت على الموبايل والكمبيوتر' },
];

const FEATURES = [
  {
    icon: BookOpen,
    title: 'تنظيم ذكي بالمواد الدراسية',
    description:
      'أنشئ موادك بلون موحّد واسم المحاضر والوصف، وتابع عدد المحاضرات القادمة وموعد المحاضرة التالية مع إمكانية الأرشفة الآمنة.',
  },
  {
    icon: Repeat,
    title: 'تكرار متقدم بمواعيد مختلفة لكل يوم',
    description:
      'حدّد محاضراتك اليومية أو الأسبوعية أو الشهرية، واختر عدة أيام أسبوع بأوقات بداية ونهاية مختلفة لكل يوم مع معاينة عربية فورية.',
  },
  {
    icon: CalendarDays,
    title: 'جدول أسبوعي وأجندة احترافية',
    description:
      'تنقّل بسلاسة بين العرض الأسبوعي واليومي والشهري والأجندة، وصفِّ المحاضرات حسب المادة أو المحاضر أو الحالة دون تمرير أفقي مزعج.',
  },
  {
    icon: BellRing,
    title: 'تذكيرات فورية عبر Web Push',
    description:
      'تنبيهات مجدولة من الخادم تصلك قبل المحاضرة بـ 60 أو 30 أو 10 دقائق وعند البداية، مع زر الانضمام المباشر أو التأجيل 10 دقائق.',
  },
  {
    icon: AlertTriangle,
    title: 'كشف ذكي لتعارض المواعيد',
    description:
      'ينبّهك تذكير فوراً عند تداخل محاضرتين أو إنشاء جدول متكرر مكرر، ويعرض المحاضرات المتعارضة لتعدّل الوقت أو تؤكد الحفظ بوعي.',
  },
  {
    icon: ShieldCheck,
    title: 'أمان وخصوصية لكل حساب (RLS)',
    description:
      'مصادقة حقيقية وعزل كامل للبيانات على مستوى قاعدة البيانات، مع دعم كامل لتوقيت مصر والمنطقة الزمنية الخاصة بكل مستخدم.',
  },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'أنشئ حسابك وحدّد موادك',
    description:
      'سجّل في أقل من دقيقة، أضف موادك الدراسية واختر لوناً مميزاً واسم المحاضر لكل مادة ليكون جدولك مقروءاً بلمحة عين.',
  },
  {
    step: '02',
    title: 'جدوِل محاضراتك أو جدولك المتكرر',
    description:
      'أضف محاضرة لمرة واحدة أو سلسلة متكررة بأيام وأوقات مخصصة، وسيقوم تذكير بفحص التعارضات وتجهيز الجدول الأسبوعي تلقائياً.',
  },
  {
    step: '03',
    title: 'فعّل الإشعارات وانضم بضغطة واحدة',
    description:
      'استقبل التذكيرات الذكية على هاتفك أو متصفحك قبل كل محاضرة، وافتح رابط الاجتماع مباشرة من التنبيه أو من أجندة اليوم.',
  },
];

const REMINDER_TIMINGS = [
  { label: 'قبل 60 دقيقة', desc: 'للاستعداد ومراجعة ملفات المحاضرة', active: true },
  { label: 'قبل 30 دقيقة', desc: 'لتنبيهك قبل انشغالك بمهام أخرى', active: true },
  { label: 'قبل 10 دقائق', desc: 'لتجهيز رابط الاجتماع والانضمام', active: true },
  { label: 'عند بدء المحاضرة', desc: 'إشعار فوري مع زر «انضم الآن»', active: true },
  { label: 'بعد 10 دقائق (متابعة)', desc: 'تذكير اختياري إن فاتك بدء المحاضرة', active: false },
];

const PREVIEW_ITEMS = [
  {
    subject: 'هندسة البرمجيات',
    color: '#7251E8',
    title: 'معمارية التطبيقات الحديثة',
    instructor: 'د. كريم سامي',
    time: '09:00 ص – 10:30 ص',
    status: 'بعد 15 دقيقة',
    reminder: 'تذكير مفعّل',
    hasLink: true,
    highlight: true,
  },
  {
    subject: 'قواعد البيانات',
    color: '#10B981',
    title: 'تحسين الاستعلامات والفهارس',
    instructor: 'د. سارة علي',
    time: '11:30 ص – 01:00 م',
    status: 'اليوم • متكررة',
    reminder: 'تذكير قبل 30 د',
    hasLink: false,
    highlight: false,
  },
  {
    subject: 'تصميم الواجهات',
    color: '#F59E0B',
    title: 'تجربة المستخدم وتطبيقات الويب',
    instructor: 'م. أحمد طارق',
    time: '02:00 م – 03:30 م',
    status: 'اليوم',
    reminder: 'تذكير مفعّل',
    hasLink: true,
    highlight: false,
  },
];

const FAQ_ITEMS = [
  {
    q: 'هل استخدام تطبيق تذكير مجاني؟',
    a: 'نعم، يمكنك إنشاء حسابك وتنظيم جميع موادك ومحاضراتك المتكررة واستقبال التذكيرات الذكية مجاناً بالكامل.',
  },
  {
    q: 'هل يمكنني تثبيت تذكير كتطبيق على الموبايل؟',
    a: 'نعم، تذكير تطبيق ويب تقدمي (PWA) قابل للتثبيت بضغطة واحدة على أندرويد (Chrome) وكمبيوتر، وعلى آيفون (Safari) عبر «مشاركة ← إضافة إلى الشاشة الرئيسية».',
  },
  {
    q: 'هل تصل الإشعارات حتى لو كان المتصفح مغلقاً؟',
    a: 'على الأجهزة والمتصفحات الداعمة لـ Web Push (مثل Chrome وEdge على أندرويد وسطح المكتب، وتطبيق الشاشة الرئيسية على iOS 16.4+) يتم إرسال التذكيرات تلقائياً من الخادم حتى مع إغلاق التطبيق.',
  },
  {
    q: 'كيف أتعامل مع تعديل موعد محاضرة واحدة داخل جدول أسبوعي متكرر؟',
    a: 'عند تعديل أو حذف أي محاضرة متكررة يخيّرك تذكير بين: هذه المحاضرة فقط (كاستثناء)، أو هذه المحاضرة والتالية لها، أو السلسلة بالكامل — مع تحديث التذكيرات تلقائياً.',
  },
  {
    q: 'هل يطّلع أي مستخدم آخر على جدولي أو روابط محاضراتي؟',
    a: 'لا إطلاقاً. كل مستخدم معزول تماماً بفضل سياسات أمان الصفوف (Row Level Security) في Supabase ولا يمكن لأي حساب آخر الوصول إلى بياناتك.',
  },
];

export function LandingPage() {
  const { isAuthenticated } = useAuth();
  const { canInstall, promptInstall } = usePwaInstall();
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-background text-dark dark:bg-dark-bg dark:text-white">
      <OfflineBanner />
      <SupabaseConfigBanner />

      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-primary/10 bg-surface/85 backdrop-blur-md dark:border-white/[0.07] dark:bg-dark-surface/85">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:h-20 sm:px-6">
          <BrandLogo size="sm" showTagline linkTo="/" />

          <nav
            aria-label="أقسام الصفحة الرئيسية"
            className="hidden items-center gap-6 text-xs font-extrabold text-dark/70 md:flex dark:text-white/75"
          >
            <a href="#features" className="transition-colors hover:text-primary dark:hover:text-lavender">
              المميزات
            </a>
            <a href="#how-it-works" className="transition-colors hover:text-primary dark:hover:text-lavender">
              كيف يعمل؟
            </a>
            <a href="#reminders" className="transition-colors hover:text-primary dark:hover:text-lavender">
              التذكيرات الذكية
            </a>
            <a href="#faq" className="transition-colors hover:text-primary dark:hover:text-lavender">
              الأسئلة الشائعة
            </a>
          </nav>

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

              <h1 className="text-2xl font-extrabold leading-tight tracking-tight text-dark sm:text-4xl lg:text-5xl dark:text-white">
                نظّم محاضراتك بذكاء
                <span className="mt-1.5 block bg-gradient-to-l from-deep-purple via-primary to-lavender bg-clip-text text-transparent sm:mt-2">
                  وكن دائماً في الموعد
                </span>
              </h1>

              <p className="mx-auto max-w-xl text-sm leading-7 text-dark/70 sm:text-base sm:leading-8 lg:mx-0 lg:text-lg dark:text-white/70">
                <strong className="font-extrabold text-dark dark:text-white">تذكير</strong> هو
                مساعدك الدراسي العربي المتكامل: جدول أسبوعي أنيق، تنظيم بالمواد والألوان،
                محاضرات متكررة بأوقات مخصصة لكل يوم، كشف فوري للتعارضات، وتنبيهات ذكية تصلك قبل
                كل محاضرة.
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

              <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 pt-2 text-xs font-semibold text-dark/65 lg:justify-start dark:text-white/65">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-primary dark:text-lavender" />
                  دعم كامل للعربية RTL وتوقيت مصر
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-primary dark:text-lavender" />
                  وضع فاتح وداكن مريح للعين
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-primary dark:text-lavender" />
                  تطبيق PWA قابل للتثبيت
                </span>
              </div>
            </div>

            {/* Hero Interactive-Style Academic Preview Card */}
            <div className="min-w-0 lg:col-span-6">
              <div className="relative mx-auto max-w-xl overflow-hidden rounded-[2rem] p-1">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-[2rem] bg-gradient-to-tr from-primary/20 via-lavender/20 to-accent/20 blur-2xl"
                />

                <Card
                  padding="lg"
                  className="relative overflow-hidden border-primary/15 shadow-card dark:border-white/[0.08]"
                >
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-primary/10 pb-4 dark:border-white/[0.07]">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-gradient text-white shadow-soft">
                        <CalendarClock className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-sm font-extrabold text-dark dark:text-white">
                          أجندة اليوم — معاينة تذكير
                        </p>
                        <p className="text-xs text-dark/55 dark:text-white/55">
                          3 محاضرات • 0 تعارضات • التذكيرات مفعّلة
                        </p>
                      </div>
                    </div>
                    <Badge variant="accent">معاينة حيّة</Badge>
                  </div>

                  {/* Mini Day Pills Strip */}
                  <div className="mb-4 grid grid-cols-5 gap-1.5 text-center text-[11px] font-bold">
                    {[
                      { day: 'الأحد', num: '20', active: true },
                      { day: 'الإثنين', num: '21', active: false },
                      { day: 'الثلاثاء', num: '22', active: false },
                      { day: 'الأربعاء', num: '23', active: false },
                      { day: 'الخميس', num: '24', active: false },
                    ].map((d) => (
                      <div
                        key={d.day}
                        className={cn(
                          'rounded-xl py-1.5',
                          d.active
                            ? 'bg-brand-gradient text-white shadow-soft'
                            : 'bg-background/80 text-dark/65 dark:bg-dark-elevated/70 dark:text-white/65',
                        )}
                      >
                        <span className="block text-[10px] opacity-85">{d.day}</span>
                        <span className="text-xs font-extrabold">{d.num}</span>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-3">
                    {PREVIEW_ITEMS.map((item) => (
                      <div
                        key={item.title}
                        className={cn(
                          'relative overflow-hidden rounded-2xl border p-3.5 transition-transform duration-200 hover:-translate-y-0.5',
                          item.highlight
                            ? 'border-primary/25 bg-primary-50/75 dark:border-lavender/30 dark:bg-primary/15'
                            : 'border-primary/10 bg-background/75 dark:border-white/[0.07] dark:bg-dark-elevated/60',
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className="absolute inset-y-2.5 right-0 w-1 rounded-l-full"
                          style={{ backgroundColor: item.color }}
                        />

                        <div className="flex items-start justify-between gap-3 pr-2.5">
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className="inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                                style={{ backgroundColor: item.color }}
                              >
                                {item.subject}
                              </span>
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                                <BellRing className="h-3 w-3" />
                                <span>{item.reminder}</span>
                              </span>
                            </div>

                            <p className="truncate text-sm font-extrabold text-dark dark:text-white">
                              {item.title}
                            </p>

                            <p className="text-xs text-dark/60 dark:text-white/60">
                              {item.time} • {item.instructor}
                            </p>
                          </div>

                          <div className="flex shrink-0 flex-col items-end gap-1.5">
                            <Badge variant={item.highlight ? 'primary' : 'neutral'}>
                              {item.status}
                            </Badge>
                            {item.hasLink && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-primary dark:text-lavender">
                                <ExternalLink className="h-3 w-3" />
                                <span>انضم الآن</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            </div>
          </div>

          {/* Quick Platform Highlights Strip */}
          <div className="mx-auto mt-12 max-w-6xl px-4 sm:px-6">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {QUICK_HIGHLIGHTS.map((item) => (
                <div
                  key={item.value}
                  className="rounded-2xl border border-primary/10 bg-surface/90 px-4 py-3.5 shadow-soft backdrop-blur-sm dark:border-white/[0.07] dark:bg-dark-surface/90"
                >
                  <p className="text-base font-extrabold text-primary dark:text-lavender">
                    {item.value}
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-dark/65 dark:text-white/65">
                    {item.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="scroll-mt-20 py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl space-y-3 text-center">
              <Badge variant="primary">مميزات تذكير</Badge>
              <h2 className="text-xl font-extrabold text-dark sm:text-3xl dark:text-white">
                كل ما تحتاجه لإدارة جدولك الدراسي باحترافية
              </h2>
              <p className="text-sm leading-relaxed text-dark/65 sm:text-base dark:text-white/65">
                ليس مجرد تقويم عادي — بل نظام جدولة وتذكير متكامل صُمّم خصيصاً لطبيعة المحاضرات
                والجداول الجامعية والدراسية.
              </p>
            </div>

            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <Card
                    key={feature.title}
                    padding="md"
                    className="group transition-all duration-200 hover:-translate-y-1 hover:border-primary/25 dark:hover:border-lavender/35"
                  >
                    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-primary transition-colors group-hover:bg-brand-gradient group-hover:text-white dark:bg-dark-elevated dark:text-lavender">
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

        {/* How It Works Section */}
        <section
          id="how-it-works"
          className="scroll-mt-20 border-y border-primary/10 bg-surface/65 py-16 sm:py-20 dark:border-white/[0.06] dark:bg-dark-surface/40"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl space-y-3 text-center">
              <Badge variant="accent">بسيط وسريع</Badge>
              <h2 className="text-xl font-extrabold text-dark sm:text-3xl dark:text-white">
                ابدأ تنظيم جدولك في 3 خطوات فقط
              </h2>
              <p className="text-sm leading-relaxed text-dark/65 sm:text-base dark:text-white/65">
                من التسجيل حتى وصول أول تذكير لمحاضرتك القادمة، كل شيء مصمم ليكون سريعاً وواضحاً.
              </p>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {HOW_IT_WORKS.map((item) => (
                <Card key={item.step} padding="lg" className="relative overflow-hidden">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-gradient text-sm font-extrabold text-white shadow-soft">
                    {item.step}
                  </span>
                  <h3 className="mt-4 text-lg font-extrabold text-dark dark:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-dark/65 dark:text-white/65">
                    {item.description}
                  </p>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Smart Reminders & Devices Spotlight */}
        <section id="reminders" className="scroll-mt-20 py-16 sm:py-20">
          <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 sm:px-6 lg:grid-cols-12">
            {/* Reminders Card */}
            <div className="space-y-4 lg:col-span-6">
              <Badge variant="primary">التذكيرات الذكية</Badge>
              <h2 className="text-xl font-extrabold leading-snug text-dark sm:text-3xl dark:text-white">
                تذكير دقيق في الوقت الذي تختاره… وعلى كل أجهزتك
              </h2>
              <p className="text-sm leading-relaxed text-dark/65 sm:text-base dark:text-white/65">
                تحكّم في تفضيلات التنبيهات العامة لحسابك أو خصّص توقيت التذكير لكل محاضرة على
                حدة. وإذا أجّلت محاضرة أو عدّلت وقتها تُحدَّث التذكيرات المجدولة تلقائياً من
                الخادم.
              </p>

              <div className="grid gap-3 pt-2 sm:grid-cols-2">
                <div className="flex items-start gap-3 rounded-2xl border border-primary/10 bg-surface p-3.5 dark:border-white/[0.07] dark:bg-dark-surface">
                  <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-primary dark:text-lavender" />
                  <div>
                    <p className="text-xs font-extrabold text-dark dark:text-white">
                      تجربة موبايل بدون تمرير أفقي
                    </p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-dark/60 dark:text-white/60">
                      تفتح الأجندة اليومية تلقائياً على الهاتف لسهولة التصفح بيد واحدة.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-2xl border border-primary/10 bg-surface p-3.5 dark:border-white/[0.07] dark:bg-dark-surface">
                  <Layers className="mt-0.5 h-5 w-5 shrink-0 text-primary dark:text-lavender" />
                  <div>
                    <p className="text-xs font-extrabold text-dark dark:text-white">
                      تخصيص لكل محاضرة وتأجيل سريع
                    </p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-dark/60 dark:text-white/60">
                      أجّل التذكير 10 دقائق بضغطة واحدة أو افتح رابط المحاضرة مباشرة.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Reminder Timings Visual List */}
            <div className="lg:col-span-6">
              <Card padding="lg" className="space-y-3 border-primary/15 dark:border-white/[0.08]">
                <div className="flex items-center justify-between border-b border-primary/10 pb-3 dark:border-white/[0.07]">
                  <div className="flex items-center gap-2">
                    <Clock3 className="h-4 w-4 text-primary dark:text-lavender" />
                    <span className="text-sm font-extrabold text-dark dark:text-white">
                      توقيتات التذكير القابلة للتخصيص
                    </span>
                  </div>
                  <Badge variant="success">تلقائي من الخادم</Badge>
                </div>

                <div className="space-y-2.5">
                  {REMINDER_TIMINGS.map((item) => (
                    <div
                      key={item.label}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-primary/10 bg-background/70 px-4 py-3 dark:border-white/[0.06] dark:bg-dark-bg/50"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-dark dark:text-white">
                          {item.label}
                        </p>
                        <p className="text-[11px] text-dark/55 dark:text-white/55">
                          {item.desc}
                        </p>
                      </div>
                      <span
                        className={cn(
                          'shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold',
                          item.active
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-dark/10 text-dark/60 dark:bg-white/10 dark:text-white/60',
                        )}
                      >
                        {item.active ? 'مفعّل افتراضياً' : 'اختياري'}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          </div>
        </section>

        {/* FAQ Section */}
        <section id="faq" className="scroll-mt-20 pb-16 sm:pb-20">
          <div className="mx-auto max-w-4xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl space-y-3 text-center">
              <Badge variant="primary">الأسئلة الشائعة</Badge>
              <h2 className="text-xl font-extrabold text-dark sm:text-3xl dark:text-white">
                إجابات سريعة على أكثر ما يهمك
              </h2>
            </div>

            <div className="mt-10 space-y-3">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <Card key={item.q} padding="none" className="overflow-hidden">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-right transition-colors hover:bg-primary-50/40 dark:hover:bg-white/[0.03]"
                    >
                      <span className="text-sm font-extrabold text-dark dark:text-white">
                        {item.q}
                      </span>
                      <ChevronDown
                        className={cn(
                          'h-4 w-4 shrink-0 text-primary transition-transform duration-200 dark:text-lavender',
                          isOpen && 'rotate-180',
                        )}
                      />
                    </button>
                    {isOpen && (
                      <div className="border-t border-primary/10 px-5 py-4 text-sm leading-relaxed text-dark/70 dark:border-white/[0.06] dark:text-white/70">
                        {item.a}
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="pb-16 sm:pb-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="relative overflow-hidden rounded-[32px] bg-brand-gradient px-6 py-12 text-center text-white shadow-glow sm:px-12">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -left-12 -top-12 h-48 w-48 rounded-full bg-white/15 blur-2xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-12 -right-12 h-48 w-48 rounded-full bg-accent/25 blur-2xl"
              />

              <div className="relative mx-auto max-w-2xl space-y-4">
                <div className="mx-auto inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1 text-xs font-extrabold backdrop-blur-sm">
                  <UserCheck className="h-3.5 w-3.5 text-accent" />
                  <span>للطلاب والمحاضرين</span>
                </div>
                <h2 className="text-xl font-extrabold sm:text-3xl">
                  جاهز لتنظيم جدولك الدراسي مع تذكير؟
                </h2>
                <p className="text-sm leading-relaxed text-white/85 sm:text-base">
                  أنشئ حسابك المجاني الآن وأضف موادك ومحاضراتك المتكررة لتصلك التذكيرات في
                  موعدها دائماً.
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

      {/* Rich Footer */}
      <footer className="border-t border-primary/10 bg-surface py-10 dark:border-white/[0.07] dark:bg-dark-surface">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 sm:grid-cols-3 sm:px-6">
          <div className="space-y-3">
            <BrandLogo size="sm" showTagline />
            <p className="max-w-xs text-xs leading-relaxed text-dark/60 dark:text-white/60">
              منصة عربية حديثة لتنظيم الجداول الدراسية والمحاضرات المتكررة وإرسال التذكيرات
              الذكية في موعدها.
            </p>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-extrabold text-dark dark:text-white">روابط سريعة</p>
            <ul className="space-y-2 text-xs font-semibold text-dark/65 dark:text-white/65">
              <li>
                <a href="#features" className="hover:text-primary dark:hover:text-lavender">
                  المميزات
                </a>
              </li>
              <li>
                <a href="#how-it-works" className="hover:text-primary dark:hover:text-lavender">
                  كيف يعمل التطبيق؟
                </a>
              </li>
              <li>
                <a href="#reminders" className="hover:text-primary dark:hover:text-lavender">
                  التذكيرات الذكية
                </a>
              </li>
              <li>
                <a href="#faq" className="hover:text-primary dark:hover:text-lavender">
                  الأسئلة الشائعة
                </a>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-extrabold text-dark dark:text-white">الحساب</p>
            <ul className="space-y-2 text-xs font-semibold text-dark/65 dark:text-white/65">
              <li>
                <Link to="/login" className="hover:text-primary dark:hover:text-lavender">
                  تسجيل الدخول
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-primary dark:hover:text-lavender">
                  إنشاء حساب جديد
                </Link>
              </li>
              <li>
                <Link to="/forgot-password" className="hover:text-primary dark:hover:text-lavender">
                  استعادة كلمة المرور
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mx-auto mt-8 flex max-w-6xl flex-col items-center justify-between gap-2 border-t border-primary/10 px-4 pt-6 text-xs text-dark/55 sm:flex-row sm:px-6 dark:border-white/[0.06] dark:text-white/55">
          <p>© {new Date().getFullYear()} تذكير — جميع الحقوق محفوظة.</p>
          <p>مصمم بدعم كامل للغة العربية (RTL) والوضعين الفاتح والداكن.</p>
        </div>
      </footer>
    </div>
  );
}
