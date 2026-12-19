import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';

export function OfflineBanner() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="sticky top-0 z-50 flex items-center justify-center gap-2 bg-dark px-4 py-2.5 text-center text-xs font-semibold text-white shadow-md dark:bg-accent dark:text-dark"
    >
      <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>أنت حالياً غير متصل بالإنترنت. ستعود جميع خدمات الحساب للعمل فور عودة الاتصال.</span>
    </div>
  );
}
