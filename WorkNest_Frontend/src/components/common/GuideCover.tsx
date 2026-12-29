import { useState, type ComponentProps } from 'react';
import { Photo } from './Photo';
import { COVER_PRESETS } from '@/config/guides';
import { cn } from '@/lib/utils';

type Props = Omit<ComponentProps<typeof Photo>, 'name'> & { cover: string };

export function GuideCover({ cover, ...props }: Props) {
  const [failed, setFailed] = useState<string>();
  const preset = COVER_PRESETS.find((name) => name === cover);
  if (preset || failed === cover || !/^(https:\/\/res\.cloudinary\.com\/|blob:)/.test(cover)) {
    return <Photo name={preset ?? 'guideApply'} {...props} />;
  }
  return (
    <span className={cn('block overflow-hidden bg-muted', props.className)}>
      <img src={cover} alt={props.alt ?? ''} loading={props.priority ? 'eager' : 'lazy'} decoding="async"
        onError={() => setFailed(cover)} className={cn('h-full w-full object-cover', props.imgClassName)} />
    </span>
  );
}
