import { Link } from 'react-router-dom';
import logoPng from '@/assets/tazkeer-logo.png';
import { cn } from '@/utils/cn';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  linkTo?: string;
  className?: string;
}

const sizeMap = {
  sm: { icon: 'h-10 w-10', title: 'text-lg', tagline: 'text-[11px]' },
  md: { icon: 'h-12 w-12', title: 'text-xl', tagline: 'text-xs' },
  lg: { icon: 'h-16 w-16', title: 'text-2xl', tagline: 'text-sm' },
};

export function BrandLogo({
  size = 'md',
  showTagline = false,
  linkTo,
  className,
}: BrandLogoProps) {
  const styles = sizeMap[size];

  const content = (
    <div className={cn('inline-flex items-center gap-3 select-none', className)}>
      <img
        src={logoPng}
        alt="شعار تذكير"
        className={cn(styles.icon, 'shrink-0 object-contain drop-shadow-sm')}
      />
      <div className="flex flex-col">
        <span
          className={cn(
            styles.title,
            'font-extrabold tracking-tight text-dark dark:text-white leading-none',
          )}
        >
          تذكير
        </span>
        {showTagline && (
          <span
            className={cn(
              styles.tagline,
              'mt-1 font-medium text-dark/65 dark:text-white/65 leading-none',
            )}
          >
            جدولك.. في موعده
          </span>
        )}
      </div>
    </div>
  );

  if (linkTo) {
    return (
      <Link
        to={linkTo}
        className="inline-flex rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
      >
        {content}
      </Link>
    );
  }

  return content;
}
