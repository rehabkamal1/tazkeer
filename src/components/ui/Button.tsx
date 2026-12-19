import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/utils/cn';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  loadingText?: string;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  fullWidth?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-brand-gradient text-white shadow-glow hover:opacity-95 active:scale-[0.99] disabled:opacity-60 disabled:shadow-none',
  secondary:
    'bg-primary-50 text-primary hover:bg-primary-100 dark:bg-dark-elevated dark:text-secondary dark:hover:bg-dark-border/80',
  outline:
    'border border-primary/25 bg-surface text-dark hover:border-primary/50 hover:bg-primary-50/50 dark:border-dark-border dark:bg-dark-surface dark:text-white dark:hover:border-secondary/50 dark:hover:bg-dark-elevated',
  ghost:
    'bg-transparent text-dark/80 hover:bg-primary-50/70 hover:text-primary dark:text-white/80 dark:hover:bg-dark-elevated dark:hover:text-secondary',
  danger:
    'bg-rose-600 text-white hover:bg-rose-700 active:scale-[0.99] dark:bg-rose-600/90 dark:hover:bg-rose-600',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-9 rounded-xl px-3.5 text-xs font-bold gap-1.5',
  md: 'h-11 rounded-xl px-5 text-sm font-bold gap-2',
  lg: 'h-12 rounded-2xl px-6 text-base font-bold gap-2.5',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'md',
      isLoading = false,
      loadingText,
      leftIcon,
      rightIcon,
      fullWidth = false,
      disabled,
      children,
      type = 'button',
      ...props
    },
    ref,
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || isLoading}
        className={cn(
          'inline-flex items-center justify-center whitespace-nowrap transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed dark:focus-visible:ring-offset-dark-bg',
          variantClasses[variant],
          sizeClasses[size],
          fullWidth && 'w-full',
          className,
        )}
        {...props}
      >
        {isLoading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>{loadingText ?? children}</span>
          </>
        ) : (
          <>
            {leftIcon}
            <span>{children}</span>
            {rightIcon}
          </>
        )}
      </button>
    );
  },
);

Button.displayName = 'Button';
