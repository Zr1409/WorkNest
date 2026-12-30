import type { CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { Photo } from '@/components/common/Photo';
import type { PhotoName } from '@/config/assets';
import { cn } from '@/lib/utils';

interface PageHeroProps {
  title: ReactNode;
  lead?: ReactNode;
  /** Tên trang hiện tại trong đường dẫn điều hướng. */
  crumb?: string;
  children?: ReactNode;
  compact?: boolean;
  /** Mặc định đặt ảnh cạnh tiêu đề để dành chỗ cho nội dung. */
  photo?: PhotoName;
  photoLayout?: 'side' | 'background';
  className?: string;
}

export function PageHero({
  title, lead, crumb, children, compact = false, photo, photoLayout = 'side', className,
}: PageHeroProps) {
  const { t } = useLanguage();

  if (photo) {
    const backdrop = photoLayout === 'background';
    return (
      <header className={cn('bg-card pb-4 pt-4', className)}>
        <div className="container">
          <div
            className={cn(
              'rounded-2xl bg-ink p-4 text-white',
              backdrop
                ? 'relative isolate overflow-hidden sm:px-6 lg:px-10'
                : 'grid grid-cols-[minmax(0,1fr)_30%] gap-x-4 sm:gap-x-6 sm:pl-8 lg:grid-cols-[minmax(0,1fr)_40%] lg:gap-x-10 lg:pl-10',
            )}
          >
            <div className="min-w-0 self-end py-1 sm:pt-4 lg:pt-6">
              {crumb && (
                <nav aria-label={t('jobs.breadcrumb')} className={cn('mb-2.5 text-caption', backdrop ? 'text-white/90' : 'text-white/75')}>
                  <ol className="flex flex-wrap items-center gap-1.5">
                    <li>
                      <Link to="/" className="transition-colors hover:text-white hover:underline">
                        {t('home')}
                      </Link>
                    </li>
                    <li aria-hidden="true">
                      <ChevronRight className="h-3.5 w-3.5" />
                    </li>
                    <li aria-current="page" className="font-medium text-white">
                      {crumb}
                    </li>
                  </ol>
                </nav>
              )}
              <h1
                className={cn(
                  'text-reveal font-display text-[28px] font-bold leading-[1.15] tracking-[-.03em] text-white [overflow-wrap:anywhere] max-[359px]:text-2xl sm:text-[36px]',
                  compact ? 'lg:text-[40px]' : 'lg:text-[48px]',
                )}
                style={{ '--i': 0 } as CSSProperties}
              >
                {title}
              </h1>
            </div>
            <div
              aria-hidden="true"
              className={cn(
                backdrop
                  ? 'absolute inset-0 -z-10'
                  : 'relative col-start-2 row-start-1 min-h-24 overflow-hidden rounded-xl',
                !backdrop && (lead ? 'sm:row-span-2 lg:row-span-3' : 'lg:row-span-2'),
              )}
            >
              <Photo
                name={photo}
                sizes={backdrop
                  ? '(min-width: 1280px) 1248px, (min-width: 640px) 100vw, 180vw'
                  : '(min-width: 1280px) 475px, (min-width: 1024px) 40vw, 30vw'}
                priority
                className="absolute inset-0"
                imgClassName={backdrop ? 'max-sm:origin-bottom max-sm:scale-[1.8]' : undefined}
              />
              {backdrop && <div className="absolute inset-0 bg-ink/65" />}
            </div>
            {lead && (
              <p className="text-reveal col-span-full mt-2 text-sm leading-6 text-white/85 sm:col-span-1 sm:text-[15px] sm:leading-7" style={{ '--i': 1 } as CSSProperties}>
                {lead}
              </p>
            )}
            {children && (
              <div className="col-span-full min-w-0 text-foreground sm:pb-3 lg:col-span-1 lg:pb-6">
                {children}
              </div>
            )}
          </div>
        </div>
      </header>
    );
  }

  return (
    <header className={cn('relative isolate overflow-hidden border-b border-border bg-surface-sunken text-foreground', className)}>
      <div className={cn('container', compact ? 'py-7 lg:py-9' : 'py-10 lg:py-14')}>
        {crumb && (
          <nav aria-label={t('jobs.breadcrumb')} className="mb-2 text-caption text-muted-foreground">
            <ol className="flex flex-wrap items-center gap-1.5">
              <li>
                <Link to="/" className="hover:text-primary-text hover:underline">
                  {t('home')}
                </Link>
              </li>
              <li aria-hidden="true">
                <ChevronRight className="h-3.5 w-3.5" />
              </li>
              <li aria-current="page" className="font-medium text-foreground">
                {crumb}
              </li>
            </ol>
          </nav>
        )}
        <h1 className={cn('max-w-[22ch] text-title md:max-w-[60%]', compact && 'lg:text-[1.75rem] lg:leading-9')}>{title}</h1>
        {lead && <p className="mt-1.5 max-w-[72ch] text-sm leading-6 text-muted-foreground md:max-w-[50%]">{lead}</p>}
        {children && <div className="[&_form]:shadow-md [&_form]:ring-1 [&_form]:ring-border">{children}</div>}
      </div>
    </header>
  );
}

export default PageHero;
