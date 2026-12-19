import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/utils/cn';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  startIcon?: ReactNode;
  endElement?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, startIcon, endElement, className, id, ...props }, ref) => {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const errorId = `${inputId}-error`;
    const hintId = `${inputId}-hint`;

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-sm font-semibold text-dark dark:text-white/90"
          >
            {label}
          </label>
        )}

        <div className="relative">
          {startIcon && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-dark/45 dark:text-white/45"
            >
              {startIcon}
            </span>
          )}

          <input
            ref={ref}
            id={inputId}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : hint ? hintId : undefined}
            className={cn(
              'h-12 w-full rounded-xl border bg-surface px-4 text-sm text-dark placeholder:text-dark/40 transition-all duration-200 focus:outline-none focus:ring-2 dark:bg-dark-bg/70 dark:text-white dark:placeholder:text-white/35',
              error
                ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20 dark:border-rose-500/70'
                : 'border-primary/20 hover:border-primary/35 focus:border-primary focus:ring-primary/20 dark:border-dark-border dark:hover:border-secondary/40 dark:focus:border-secondary',
              Boolean(startIcon) && 'pr-11',
              Boolean(endElement) && 'pl-11',
              'disabled:cursor-not-allowed disabled:bg-background/80 disabled:opacity-70 dark:disabled:bg-dark-elevated/40',
              className,
            )}
            {...props}
          />

          {endElement && (
            <div className="absolute inset-y-0 left-2.5 flex items-center">{endElement}</div>
          )}
        </div>

        {error ? (
          <p id={errorId} role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
            {error}
          </p>
        ) : hint ? (
          <p id={hintId} className="text-xs text-dark/55 dark:text-white/55">
            {hint}
          </p>
        ) : null}
      </div>
    );
  },
);

Input.displayName = 'Input';
