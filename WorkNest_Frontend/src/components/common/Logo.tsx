import * as React from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';

/** Tên thương hiệu hiển thị. Đổi ở đây để đổi toàn bộ wordmark. */
export const BRAND_NAME = 'WorkNest';
/** Khẩu hiệu thương hiệu chính thức. */
export const BRAND_TAGLINE = 'Kết nối tài năng • Kiến tạo giá trị';
/** Biểu tượng WorkNest phẳng (màu thương hiệu đặc: Navy #14284B + Blue #2457C5, không gradient). */
export const BRAND_MARK_SRC = '/assets/worknest/brand/worknest-mark.webp';
export const BRAND_MARK_DARK_SRC = '/assets/worknest/brand/worknest-mark-dark.webp';
/** Logo ngang đầy đủ (nền sáng / nền tối). */
export const BRAND_LOGO_SRC = '/assets/worknest/brand/worknest-logo.webp';
export const BRAND_LOGO_DARK_SRC = '/assets/worknest/brand/worknest-logo-dark.webp';

export interface LogoMarkProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src' | 'alt'> {
  /** Kích thước cạnh vuông (px). */
  size?: number;
  /** Biến thể cho nền tối (footer, header tối): tự dùng bản màu sáng cho nổi bật. */
  inverted?: boolean;
}

/** Biểu tượng WorkNest phẳng đồng bộ bảng màu giao diện (Navy + WorkNest Blue). */
export function LogoMark({ size = 36, inverted = false, className, style, ...props }: LogoMarkProps) {
  const dimStyle = { width: size, height: size, ...style };
  if (inverted) {
    return (
      <img
        src={BRAND_MARK_DARK_SRC}
        alt=""
        aria-hidden="true"
        width={size}
        height={size}
        decoding="async"
        className={cn('object-contain select-none', className)}
        style={dimStyle}
        {...props}
      />
    );
  }
  return (
    <>
      <img
        src={BRAND_MARK_SRC}
        alt=""
        aria-hidden="true"
        width={size}
        height={size}
        decoding="async"
        className={cn(className, 'block object-contain select-none dark:hidden')}
        style={dimStyle}
        {...props}
      />
      <img
        src={BRAND_MARK_DARK_SRC}
        alt=""
        aria-hidden="true"
        width={size}
        height={size}
        decoding="async"
        className={cn(className, 'hidden object-contain select-none dark:block')}
        style={dimStyle}
        {...props}
      />
    </>
  );
}

export interface LogoProps extends React.HTMLAttributes<HTMLAnchorElement> {
  to?: string;
  showWordmark?: boolean;
  /** Hiển thị thêm khẩu hiệu "Kết nối tài năng • Kiến tạo giá trị" bên dưới wordmark. */
  showTagline?: boolean;
  size?: 'sm' | 'md' | 'lg';
  /** Nền tối (footer, sidebar tối): chữ "Work" trắng, "Nest" xanh sáng đặc. */
  inverted?: boolean;
}

const MARK_SIZE = {
  sm: 32,
  md: 40,
  lg: 48,
} as const;

const TEXT_SIZE = {
  sm: 'text-[19px] leading-none',
  md: 'text-[22px] leading-none',
  lg: 'text-[26px] leading-none',
} as const;

const TAGLINE_SIZE = {
  sm: 'text-[9.5px]',
  md: 'text-[10.5px]',
  lg: 'text-[12px]',
} as const;

export function Logo({
  to = '/',
  showWordmark = true,
  showTagline = false,
  size = 'md',
  inverted = false,
  className,
  onClick,
  ...props
}: LogoProps) {
  const { t } = useLanguage();
  const { faceStep, logout } = useAuth();
  const exitFace = Boolean(faceStep && to === '/');
  const markSize = MARK_SIZE[size];
  return (
    <Link
      to={to}
      replace={exitFace}
      onClick={(event) => {
        onClick?.(event);
        if (exitFace && !event.defaultPrevented && event.button === 0
            && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) logout();
      }}
      aria-label={BRAND_NAME}
      className={cn(
        'wn-logo group inline-flex items-center gap-2.5 font-display font-extrabold tracking-[-0.03em] transition-opacity hover:opacity-90',
        inverted ? 'text-white' : 'text-[#14284B] dark:text-white',
        className,
      )}
      {...props}
    >
      <span
        className="relative inline-flex shrink-0 items-center justify-center"
        style={{ width: markSize, height: markSize }}
      >
        <LogoMark size={markSize} inverted={inverted} className="wn-logo-mark" />
      </span>
      {showWordmark && (
        <span className="inline-flex flex-col">
          <span className={cn(TEXT_SIZE[size])}>
            <span>Work</span>
            <span className={inverted ? 'text-[#60A5FA]' : 'text-[#2457C5] dark:text-[#60A5FA]'}>Nest</span>
          </span>
          {showTagline && (
            <span
              className={cn(
                'mt-1 font-sans font-medium tracking-[0.01em]',
                TAGLINE_SIZE[size],
                inverted ? 'text-slate-300' : 'text-muted-foreground',
              )}
            >
              {t('brand.tag1')}{' '}
              <span className={inverted ? 'text-[#60A5FA]' : 'text-[#2457C5] dark:text-[#60A5FA]'} aria-hidden="true">
                •
              </span>{' '}
              {t('brand.tag2')}
            </span>
          )}
        </span>
      )}
    </Link>
  );
}

export default Logo;
