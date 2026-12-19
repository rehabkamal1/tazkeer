import { forwardRef, useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { Input, type InputProps } from './Input';

export type PasswordInputProps = Omit<InputProps, 'type' | 'endElement'>;

export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(
  ({ startIcon, ...props }, ref) => {
    const [visible, setVisible] = useState(false);

    return (
      <Input
        ref={ref}
        type={visible ? 'text' : 'password'}
        dir="ltr"
        className="text-right"
        startIcon={startIcon ?? <Lock className="h-4 w-4" />}
        endElement={
          <button
            type="button"
            onClick={() => setVisible((prev) => !prev)}
            aria-label={visible ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
            title={visible ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-dark/50 transition-colors hover:bg-primary-50 hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 dark:text-white/50 dark:hover:bg-dark-elevated dark:hover:text-secondary"
          >
            {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        }
        {...props}
      />
    );
  },
);

PasswordInput.displayName = 'PasswordInput';
