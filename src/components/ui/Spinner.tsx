import { Loader2 } from 'lucide-react';
import { BrandLogo } from '@/components/common/BrandLogo';

interface FullPageLoaderProps {
  message?: string;
}

export function FullPageLoader({ message = 'جاري تحميل تذكير...' }: FullPageLoaderProps) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-background px-6 text-center dark:bg-dark-bg">
      <BrandLogo size="lg" showTagline />
      <div className="inline-flex items-center gap-2.5 rounded-full border border-primary/15 bg-surface px-4 py-2 text-sm font-semibold text-dark/75 shadow-soft dark:border-dark-border dark:bg-dark-surface dark:text-white/80">
        <Loader2 className="h-4 w-4 animate-spin text-primary dark:text-secondary" />
        <span>{message}</span>
      </div>
    </div>
  );
}
