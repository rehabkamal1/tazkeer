import { Moon, Sun } from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';
import { cn } from '@/utils/cn';

interface ThemeToggleProps {
  className?: string;
  showLabel?: boolean;
}

export function ThemeToggle({ className, showLabel = false }: ThemeToggleProps) {
  const { isDark, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن'}
      title={isDark ? 'الوضع الفاتح' : 'الوضع الداكن'}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-xl border border-primary/15 bg-surface px-3 py-2 text-sm font-semibold text-dark transition-all duration-200 hover:border-primary/35 hover:bg-primary-50/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 dark:border-dark-border dark:bg-dark-surface dark:text-white dark:hover:border-secondary/40 dark:hover:bg-dark-elevated',
        !showLabel && 'h-10 w-10 p-0',
        className,
      )}
    >
      {isDark ? (
        <Sun className="h-4 w-4 text-accent" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4 text-primary" aria-hidden="true" />
      )}
      {showLabel && <span>{isDark ? 'الوضع الفاتح' : 'الوضع الداكن'}</span>}
    </button>
  );
}
