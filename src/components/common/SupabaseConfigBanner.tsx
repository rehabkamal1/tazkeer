import { AlertTriangle } from 'lucide-react';
import { isSupabaseConfigured, supabaseConfigError } from '@/lib/supabase/client';

export function SupabaseConfigBanner() {
  if (isSupabaseConfigured) return null;

  return (
    <div
      role="alert"
      className="border-b border-amber-300/60 bg-amber-50 px-4 py-3 text-xs text-amber-950 dark:border-amber-500/30 dark:bg-amber-950/50 dark:text-amber-100"
    >
      <div className="mx-auto flex max-w-6xl items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-accent" />
        <p className="leading-relaxed">
          <strong className="font-bold">تنبيه الإعداد: </strong>
          {supabaseConfigError}
        </p>
      </div>
    </div>
  );
}
