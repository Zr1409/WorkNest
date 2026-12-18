import { useState } from 'react';
import type { CompanyImage } from '@/config/companyAssets';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/lib/utils';

interface CompanyPhotoProps {
  image: CompanyImage;
  sizes: string;
  priority?: boolean;
  className?: string;
}

/** Ảnh thật của doanh nghiệp. Ảnh lỗi thì còn nền màu, không hiện biểu tượng ảnh vỡ. */
export function CompanyPhoto({ image, sizes, priority = false, className }: CompanyPhotoProps) {
  const { t } = useLanguage();
  const [failed, setFailed] = useState<string>();

  return (
    <span className={cn('block overflow-hidden bg-ink-2', className)}>
      {failed !== image.path && (
        <img
          src={`${image.path}-1280.webp`}
          srcSet={`${image.path}-480.webp 480w, ${image.path}-1280.webp ${image.width}w`}
          sizes={sizes}
          width={image.width}
          height={image.height}
          alt={`${t(`brands.kind.${image.kind}`)}: ${image.place}`}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setFailed(image.path)}
          className="h-full w-full object-cover"
        />
      )}
    </span>
  );
}

/** Giấy phép CC yêu cầu ghi tác giả, giấy phép và việc ảnh đã chỉnh sửa. */
export function PhotoCredit({ image, className }: { image: CompanyImage; className?: string }) {
  const { t } = useLanguage();
  return (
    <span className={cn('block break-words text-caption text-muted-foreground', className)}>
      <span className="text-foreground/80">
        {t(`brands.kind.${image.kind}`)}: {image.place}
        {image.year && ` (${image.year})`}.
      </span>{' '}
      {t('brands.photoBy').replace('{author}', image.author)},{' '}
      <a href={image.licenseUrl || image.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
        {image.license}
      </a>
      ,{' '}
      <a href={image.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
        {t('brands.source')}
      </a>
      . {t('brands.resized')}
    </span>
  );
}

export default CompanyPhoto;
