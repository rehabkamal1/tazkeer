import { evaluatePasswordStrength } from '@/features/auth/schemas/authSchemas';
import { cn } from '@/utils/cn';

interface PasswordStrengthMeterProps {
  password: string;
}

export function PasswordStrengthMeter({ password }: PasswordStrengthMeterProps) {
  const { score, label } = evaluatePasswordStrength(password);

  if (!password) return null;

  const activeColor =
    score === 1
      ? 'bg-rose-500'
      : score === 2
        ? 'bg-amber-500'
        : 'bg-emerald-500';

  const textColor =
    score === 1
      ? 'text-rose-600 dark:text-rose-400'
      : score === 2
        ? 'text-amber-600 dark:text-amber-400'
        : 'text-emerald-600 dark:text-emerald-400';

  return (
    <div className="space-y-1.5 pt-1" aria-live="polite">
      <div className="flex items-center justify-between text-xs">
        <span className="text-dark/60 dark:text-white/60">قوة كلمة المرور</span>
        <span className={cn('font-bold', textColor)}>{label}</span>
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {[1, 2, 3].map((segment) => (
          <div
            key={segment}
            className={cn(
              'h-1.5 rounded-full transition-colors duration-200',
              score >= segment ? activeColor : 'bg-dark/10 dark:bg-white/10',
            )}
          />
        ))}
      </div>
    </div>
  );
}
