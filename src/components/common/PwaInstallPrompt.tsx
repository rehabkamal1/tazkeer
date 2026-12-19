import { useEffect, useState } from 'react';
import { Download, MoreVertical, PlusSquare, Share, Sparkles, X } from 'lucide-react';
import logoPng from '@/assets/tazkeer-logo.png';
import { Button } from '@/components/ui/Button';
import { usePwaInstall } from '@/hooks/usePwaInstall';

const DISMISS_STORAGE_KEY = 'tazkeer-pwa-install-dismissed-at';
const DISMISS_COOLDOWN_MS = 1000 * 60 * 60 * 12; // 12 hours

function wasRecentlyDismissed(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(DISMISS_STORAGE_KEY);
    if (!raw) return false;
    const ts = Number(raw);
    return Number.isFinite(ts) && Date.now() - ts < DISMISS_COOLDOWN_MS;
  } catch {
    return false;
  }
}

export function PwaInstallPrompt() {
  const { canInstall, isInstalled, isIos, isMobile, promptInstall } = usePwaInstall();
  const [dismissed, setDismissed] = useState<boolean>(() => wasRecentlyDismissed());
  const [readyToShow, setReadyToShow] = useState(false);
  const [isInstalling, setIsInstalling] = useState(false);
  const [showManualHint, setShowManualHint] = useState(false);

  // Small gentle delay right after opening the site so the prompt feels smooth and intentional
  useEffect(() => {
    if (isInstalled || dismissed) return;
    const timer = window.setTimeout(() => {
      setReadyToShow(true);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [isInstalled, dismissed]);

  const shouldRender =
    readyToShow && !isInstalled && !dismissed && (canInstall || isIos || isMobile);

  if (!shouldRender) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()));
    } catch {
      // ignore storage errors
    }
  };

  const handleInstallClick = async () => {
    if (canInstall) {
      setIsInstalling(true);
      try {
        const accepted = await promptInstall();
        if (accepted) {
          setDismissed(true);
        }
      } finally {
        setIsInstalling(false);
      }
      return;
    }
    setShowManualHint(true);
  };

  return (
    <div
      role="dialog"
      aria-label="تثبيت تطبيق تذكير"
      className="fixed inset-x-3 bottom-20 z-50 mx-auto max-w-md sm:bottom-6 sm:left-6 sm:right-auto"
    >
      <div className="relative overflow-hidden rounded-3xl border border-primary/20 bg-surface/95 p-4 shadow-2xl backdrop-blur-xl dark:border-lavender/25 dark:bg-dark-surface/95">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-brand-gradient"
        />

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="إغلاق نافذة التثبيت"
          className="absolute left-3 top-3 flex h-8 w-8 items-center justify-center rounded-xl text-dark/50 transition-colors hover:bg-primary-50 hover:text-dark dark:text-white/50 dark:hover:bg-white/10 dark:hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-start gap-3.5 pl-8">
          <img
            src={logoPng}
            alt="شعار تذكير"
            className="h-12 w-12 shrink-0 object-contain drop-shadow-sm"
          />

          <div className="min-w-0 space-y-1">
            <div className="inline-flex items-center gap-1 rounded-full bg-primary-50 px-2.5 py-0.5 text-[10px] font-extrabold text-primary dark:bg-primary/20 dark:text-lavender">
              <Sparkles className="h-3 w-3 text-accent" />
              <span>تطبيق ويب سريع (PWA)</span>
            </div>
            <h2 className="text-sm font-extrabold text-dark dark:text-white">
              هل تريد تثبيت تطبيق «تذكير» على جهازك؟
            </h2>
            <p className="text-xs leading-relaxed text-dark/65 dark:text-white/65">
              افتح جدول محاضراتك بضغطة واحدة من الشاشة الرئيسية واستقبل التذكيرات بسهولة.
            </p>
          </div>
        </div>

        {isIos ? (
          <div className="mt-3.5 space-y-2 rounded-2xl border border-primary/10 bg-background/80 p-3 text-xs text-dark/80 dark:border-white/[0.07] dark:bg-dark-bg/70 dark:text-white/80">
            <p className="flex items-center gap-2 font-bold">
              <Share className="h-4 w-4 shrink-0 text-primary dark:text-lavender" />
              <span>1. اضغط على زر المشاركة (Share) أسفل متصفح Safari.</span>
            </p>
            <p className="flex items-center gap-2 font-bold">
              <PlusSquare className="h-4 w-4 shrink-0 text-primary dark:text-lavender" />
              <span>2. اختر «إضافة إلى الشاشة الرئيسية» ثم اضغط «إضافة».</span>
            </p>
            <div className="pt-1 text-left">
              <Button type="button" size="sm" variant="primary" onClick={handleDismiss}>
                فهمت
              </Button>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-2.5">
            {showManualHint && !canInstall && (
              <p className="flex items-start gap-2 rounded-2xl bg-primary-50/70 p-2.5 text-[11px] font-semibold text-primary dark:bg-primary/15 dark:text-lavender">
                <MoreVertical className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  اضغط على قائمة المتصفح (⋮) بالأعلى ثم اختر «تثبيت التطبيق» أو «إضافة إلى
                  الشاشة الرئيسية».
                </span>
              </p>
            )}

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="primary"
                size="sm"
                fullWidth
                isLoading={isInstalling}
                onClick={() => void handleInstallClick()}
                leftIcon={<Download className="h-4 w-4" />}
              >
                تثبيت التطبيق الآن
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDismiss}
              >
                لاحقاً
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
