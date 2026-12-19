import { Home } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '@/components/common/BrandLogo';
import { Button } from '@/components/ui/Button';

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background bg-soft-hero px-4 text-center dark:bg-dark-bg">
      <BrandLogo size="md" showTagline linkTo="/" />
      <p className="mt-8 text-6xl font-extrabold text-primary dark:text-secondary">404</p>
      <h1 className="mt-3 text-2xl font-extrabold text-dark dark:text-white">
        الصفحة غير موجودة
      </h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-dark/65 dark:text-white/65">
        عذراً، الرابط الذي حاولت الوصول إليه غير متوفر أو تم نقله.
      </p>
      <Link to="/" className="mt-6">
        <Button variant="primary" size="lg" leftIcon={<Home className="h-4 w-4" />}>
          العودة إلى الصفحة الرئيسية
        </Button>
      </Link>
    </div>
  );
}
