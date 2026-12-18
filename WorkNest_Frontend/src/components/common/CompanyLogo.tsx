import * as React from 'react';
import { Building2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLanguage } from "@/contexts/LanguageContext";
import { useEmployerDirectory } from '@/hooks/useEmployerDirectory';

export interface CompanyLogoProps extends React.HTMLAttributes<HTMLDivElement> {
  src?: string | null;
  name?: string;
  size?: 'sm' | 'md' | 'lg';
  /** cover cho ảnh chân dung; logo luôn giữ nguyên tỷ lệ. */
  fit?: 'contain' | 'cover';
}

const SIZE_MAP = {
  sm: 'h-9 w-9 rounded-md text-xs',
  md: 'h-12 w-12 rounded-md text-sm',
  lg: 'h-16 w-16 rounded-lg text-base',
} as const;

export function CompanyLogo({
  src: rawSrc,
  name,
  size = 'md',
  fit = 'contain',
  className,
  ...props
}: CompanyLogoProps) {
  const { t } = useLanguage();
  const { status, sampleCompany } = useEmployerDirectory();
  // Ảnh đại diện luôn là ảnh trong database. Logo mẫu sai được thay theo bảng sample_media;
  // chờ danh bạ để không nháy logo sai, danh bạ lỗi thì dùng URL trong database.
  const local = !rawSrc || rawSrc.startsWith('/');
  const src =
    fit === 'cover' || local
      ? rawSrc ?? undefined
      : status === 'loading'
        ? undefined
        : sampleCompany(rawSrc)?.displayUrl ?? rawSrc;
  const [imgError, setImgError] = React.useState(false);
  const [loaded, setLoaded] = React.useState(false);
  const imgRef = React.useRef<HTMLImageElement>(null);
  // Ảnh gốc có tấm 2333×3500: tải xong vẫn mất thời gian giải mã, lúc đó giữ chữ viết tắt thay vì ô trống.
  const showWhenDecoded = React.useCallback((img: HTMLImageElement) => {
    const show = () => setLoaded(true);
    img.decode().then(show, show);
  }, []);
  React.useEffect(() => {
    setImgError(false);
    setLoaded(false);
    const img = imgRef.current;
    if (img?.complete && img.naturalWidth > 0) showWhenDecoded(img);
  }, [src, showWhenDecoded]);
  const initials = React.useMemo(() => {
    if (!name) return '';
    return name
      .trim()
      .split(/\s+/)
      // Bỏ từ chỉ có ký hiệu; Array.from để không cắt đôi một ký tự
      .filter((word) => /[\p{L}\p{N}]/u.test(word))
      .slice(0, 2)
      .map((word) => Array.from(word.replace(/^[^\p{L}\p{N}]+/u, ''))[0]?.toUpperCase())
      .join('');
  }, [name]);

  return (
    <div
      className={cn(
        'relative flex shrink-0 items-center justify-center overflow-hidden border border-border bg-muted font-display font-bold text-primary-text',
        SIZE_MAP[size],
        className
      )}
      {...props}
    >
      {/* Chữ viết tắt giữ chỗ tới khi ảnh tải xong */}
      {!(src && !imgError && loaded) &&
        (initials ? <span>{initials}</span> : <Building2 className="h-5 w-5 text-muted-foreground" />)}
      {src && !imgError && (
        <img
          src={src}
          alt={name || t("company.logoAlt")}
          loading="lazy"
          decoding="async"
          ref={imgRef}
          onLoad={(event) => showWhenDecoded(event.currentTarget)}
          onError={() => setImgError(true)}
          className={cn(
            'absolute inset-0 h-full w-full transition-opacity duration-150',
            fit === 'cover' ? 'object-cover' : 'bg-white object-contain p-1',
            loaded ? 'opacity-100' : 'opacity-0',
          )}
        />
      )}
    </div>
  );
}
export default CompanyLogo;
