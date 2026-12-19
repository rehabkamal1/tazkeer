import type { ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info, AlertTriangle } from 'lucide-react';
import { cn } from '@/utils/cn';

type AlertVariant = 'error' | 'success' | 'info' | 'warning';

interface AlertProps {
  variant?: AlertVariant;
  title?: string;
  children: ReactNode;
  className?: string;
}

const styles: Record<AlertVariant, { container: string; icon: typeof Info }> = {
  error: {
    container:
      'border-rose-200 bg-rose-50/90 text-rose-900 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-200',
    icon: AlertCircle,
  },
  success: {
    container:
      'border-emerald-200 bg-emerald-50/90 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-200',
    icon: CheckCircle2,
  },
  info: {
    container:
      'border-primary/20 bg-primary-50/80 text-dark dark:border-secondary/30 dark:bg-primary/15 dark:text-white',
    icon: Info,
  },
  warning: {
    container:
      'border-amber-200 bg-amber-50/90 text-amber-950 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-100',
    icon: AlertTriangle,
  },
};

export function Alert({ variant = 'info', title, children, className }: AlertProps) {
  const { container, icon: Icon } = styles[variant];

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex items-start gap-3 rounded-2xl border px-4 py-3.5 text-sm leading-relaxed',
        container,
        className,
      )}
    >
      <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
      <div className="space-y-0.5">
        {title && <p className="font-bold">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}
