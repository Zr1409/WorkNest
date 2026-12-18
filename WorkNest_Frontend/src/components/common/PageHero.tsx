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
  /** Ô tìm kiếm hoặc hành động của trang, chạy hết bề ngang. */
  children?: ReactNode;
  compact?: boolean;
  /** Ảnh minh họa ở nửa phải (ẩn trên điện thoại), mờ dần vào nền xanh nhạt để chữ bên trái luôn dễ đọc. */
  photo?: PhotoName;
  /** Vị trí cắt ảnh trong banner dẹt, để mặt người không bị cắt ngang. */
  photoPosition?: string;
  className?: string;
}

/** Đầu trang danh bạ: khi có ảnh thì ảnh phủ nền lồng phía dưới với lớp phủ Navy giống trang chủ. */
export function PageHero({ title, lead, crumb, children, compact = false, photo, photoPosition, className }: PageHeroProps) {
  const { t } = useLanguage();

  if (photo) {
    return (
      <header className={cn('bg-card pb-4 pt-4', className)}>
        {/* Banner nằm trong khung giữa, thẳng hàng với ô tìm kiếm, bộ lọc và nội dung bên dưới */}
        <div className="container">
          <div className="relative isolate overflow-hidden rounded-3xl bg-ink text-white">
            <div aria-hidden="true" className="hero-photo-settle absolute inset-0 -z-10">
              <Photo
                name={photo}
                position={photoPosition}
                sizes="(min-width: 1536px) 1472px, 100vw"
                priority
                className="absolute inset-0 h-full w-full"
              />
              <div className="absolute inset-0 bg-ink/65" />
            </div>
            <div className={cn('px-5 sm:px-8 lg:px-12', compact ? 'py-8 lg:py-11' : 'py-10 lg:py-16')}>
              {crumb && (
                <nav aria-label={t('jobs.breadcrumb')} className="mb-2.5 text-caption text-white/75">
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
                  'text-reveal max-w-[22ch] font-display text-[32px] font-bold leading-[1.1] tracking-[-.03em] text-white sm:text-[40px] lg:text-[48px]',
                  compact && 'lg:text-[40px]',
                )}
                style={{ '--i': 0 } as CSSProperties}
              >
                {title}
              </h1>
              {lead && (
                <p className="text-reveal mt-3 max-w-[64ch] text-[15px] leading-7 text-white/85" style={{ '--i': 1 } as CSSProperties}>
                  {lead}
                </p>
              )}
              {children && (
                <div className="text-foreground [&_form]:shadow-lg [&_form]:ring-1 [&_form]:ring-white/15">
                  {children}
                </div>
              )}
            </div>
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
