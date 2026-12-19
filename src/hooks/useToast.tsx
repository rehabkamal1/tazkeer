import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { cn } from '@/utils/cn';

export type ToastVariant = 'success' | 'error' | 'info';

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  showToast: (toast: Omit<ToastItem, 'id'>) => void;
  success: (title: string, description?: string) => void;
  error: (title: string, description?: string) => void;
  info: (title: string, description?: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const variantStyles: Record<ToastVariant, { container: string; icon: typeof Info }> = {
  success: {
    container:
      'border-emerald-200 bg-surface text-dark dark:border-emerald-500/35 dark:bg-dark-surface dark:text-white',
    icon: CheckCircle2,
  },
  error: {
    container:
      'border-rose-200 bg-surface text-dark dark:border-rose-500/35 dark:bg-dark-surface dark:text-white',
    icon: AlertCircle,
  },
  info: {
    container:
      'border-primary/25 bg-surface text-dark dark:border-secondary/35 dark:bg-dark-surface dark:text-white',
    icon: Info,
  },
};

const iconColors: Record<ToastVariant, string> = {
  success: 'text-emerald-600 dark:text-emerald-400',
  error: 'text-rose-600 dark:text-rose-400',
  info: 'text-primary dark:text-secondary',
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (toast: Omit<ToastItem, 'id'>) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);

      window.setTimeout(() => {
        dismiss(id);
      }, 4500);
    },
    [dismiss],
  );

  const value = useMemo<ToastContextValue>(
    () => ({
      showToast,
      success: (title, description) => showToast({ title, description, variant: 'success' }),
      error: (title, description) => showToast({ title, description, variant: 'error' }),
      info: (title, description) => showToast({ title, description, variant: 'info' }),
    }),
    [showToast],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}

      {/* RTL Floating Toast Stack */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed bottom-20 left-4 right-4 z-[60] flex flex-col items-end gap-2.5 sm:bottom-6 sm:left-6 sm:right-auto sm:w-96"
      >
        {toasts.map((toast) => {
          const { container, icon: Icon } = variantStyles[toast.variant];
          return (
            <div
              key={toast.id}
              role="status"
              className={cn(
                'pointer-events-auto flex w-full items-start gap-3 rounded-2xl border p-4 shadow-card transition-all',
                container,
              )}
            >
              <Icon
                className={cn('mt-0.5 h-5 w-5 shrink-0', iconColors[toast.variant])}
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="text-sm font-bold">{toast.title}</p>
                {toast.description && (
                  <p className="text-xs leading-relaxed text-dark/65 dark:text-white/65">
                    {toast.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label="إغلاق الإشعار"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-dark/45 hover:bg-primary-50 hover:text-dark dark:text-white/45 dark:hover:bg-dark-elevated dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('يجب استخدام useToast داخل ToastProvider');
  }
  return ctx;
}
