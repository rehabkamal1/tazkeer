import type { HTMLAttributes } from 'react';
import { cn } from '@/utils/cn';

type BadgeVariant = 'primary' | 'accent' | 'neutral' | 'success';

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const badgeStyles: Record<BadgeVariant, string> = {
  primary:
    'bg-primary-50 text-primary border border-primary/15 dark:bg-primary/20 dark:text-secondary dark:border-secondary/25',
  accent:
    'bg-accent-soft text-dark border border-accent/40 dark:bg-accent/20 dark:text-accent dark:border-accent/30',
  neutral:
    'bg-dark/5 text-dark/70 border border-dark/10 dark:bg-white/10 dark:text-white/75 dark:border-white/10',
  success:
    'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/25',
};

export function Badge({ variant = 'primary', className, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold',
        badgeStyles[variant],
        className,
      )}
      {...props}
    />
  );
}
