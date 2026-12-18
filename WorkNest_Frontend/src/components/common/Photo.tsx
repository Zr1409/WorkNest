import { useState } from 'react';
import { photoSources } from '@/config/assets';
import type { PhotoName } from '@/config/assets';
import { cn } from '@/lib/utils';

interface PhotoProps {
  name: PhotoName;
  /** Để trống khi ảnh chỉ trang trí và chữ bên cạnh đã nói đủ. */
  alt?: string;
  sizes: string;
  /** Chỉ dùng cho ảnh đầu trang chủ: tải ngay thay vì tải trễ. */
  priority?: boolean;
  className?: string;
  imgClassName?: string;
  /** Vị trí cắt riêng cho khung có tỉ lệ khác thường (vd. banner dẹt); mặc định lấy từ danh mục ảnh. */
  position?: string;
}

/** Ảnh minh họa: khung giữ chỗ bằng nền màu, ảnh lỗi thì còn lại đúng nền đó, không hiện biểu tượng ảnh vỡ. */
export function Photo({ name, alt = '', sizes, priority = false, className, imgClassName, position: override }: PhotoProps) {
  const { position: preset, ...source } = photoSources(name);
  const position = override ?? preset;
  const [failed, setFailed] = useState<PhotoName>();

  return (
    <span className={cn('block overflow-hidden bg-ink-2', className)}>
      {failed !== name && (
        <img
          {...source}
          sizes={sizes}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setFailed(name)}
          style={{ objectPosition: position }}
          className={cn('h-full w-full object-cover', imgClassName)}
        />
      )}
    </span>
  );
}

export default Photo;
