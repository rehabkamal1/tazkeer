import type { ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '@/components/common/BrandLogo';
import { OfflineBanner } from '@/components/common/OfflineBanner';
import { SupabaseConfigBanner } from '@/components/common/SupabaseConfigBanner';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { Card } from '@/components/ui/Card';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <div className="min-h-screen bg-background bg-soft-hero dark:bg-dark-bg flex flex-col">
      <OfflineBanner />
      <SupabaseConfigBanner />

      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <BrandLogo size="sm" showTagline linkTo="/" />
        <div className="flex items-center gap-2.5">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-dark/70 transition-colors hover:bg-primary-50 hover:text-primary dark:text-white/75 dark:hover:bg-dark-elevated dark:hover:text-secondary"
          >
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
            <span>الرئيسية</span>
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 pb-12 pt-4 sm:px-6">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center space-y-2">
            <h1 className="text-2xl font-extrabold tracking-tight text-dark sm:text-3xl dark:text-white">
              {title}
            </h1>
            <p className="text-sm leading-relaxed text-dark/65 dark:text-white/65">
              {subtitle}
            </p>
          </div>

          <Card padding="lg" className="relative overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-brand-gradient"
            />
            {children}
          </Card>

          {footer && (
            <div className="text-center text-sm text-dark/70 dark:text-white/70">{footer}</div>
          )}
        </div>
      </main>
    </div>
  );
}
