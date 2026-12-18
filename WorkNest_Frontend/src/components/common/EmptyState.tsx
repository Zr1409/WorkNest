import * as React from 'react';
import { Inbox } from 'lucide-react';
import {
  IconApplications,
  IconBriefcase,
  IconMessages,
  IconNotification,
  IconProjects,
  IconReview,
  IconSaved,
  IconWallet,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import type { PhotoName } from '@/config/assets';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/contexts/LanguageContext';
import type { TranslationType } from '@/locales/types';

export type EmptyStatePreset =
  | 'no-jobs'
  | 'no-projects'
  | 'no-applications'
  | 'no-saved'
  | 'no-messages'
  | 'no-notifications'
  | 'no-reviews'
  | 'no-transactions';

const PRESET_CONFIG: Record<
  EmptyStatePreset,
  {
    icon: React.ComponentType<{ size?: number | string; className?: string }>;
    /** Khóa ngôn ngữ, dịch khi hiển thị. */
    title: keyof TranslationType;
    description: keyof TranslationType;
  }
> = {
  'no-jobs': {
    icon: IconBriefcase,
    title: 'empty.jobs.title',
    description: 'empty.jobs.desc',
  },
  'no-projects': {
    icon: IconProjects,
    title: 'empty.projects.title',
    description: 'empty.projects.desc',
  },
  'no-applications': {
    icon: IconApplications,
    title: 'empty.applications.title',
    description: 'empty.applications.desc',
  },
  'no-saved': {
    icon: IconSaved,
    title: 'empty.saved.title',
    description: 'empty.saved.desc',
  },
  'no-messages': {
    icon: IconMessages,
    title: 'empty.messages.title',
    description: 'empty.messages.desc',
  },
  'no-notifications': {
    icon: IconNotification,
    title: 'empty.notifications.title',
    description: 'empty.notifications.desc',
  },
  'no-reviews': {
    icon: IconReview,
    title: 'empty.reviews.title',
    description: 'empty.reviews.desc',
  },
  'no-transactions': {
    icon: IconWallet,
    title: 'empty.transactions.title',
    description: 'empty.transactions.desc',
  },
};

export interface EmptyStateProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
  preset?: EmptyStatePreset;
  icon?: React.ReactNode;
  title?: React.ReactNode;
  description?: React.ReactNode;
  actionLabel?: React.ReactNode;
  onAction?: () => void;
  action?: React.ReactNode;
  /** Ảnh minh họa thay cho biểu tượng, dùng cho trạng thái rỗng cấp trang. */
  photo?: PhotoName;
}

export function EmptyState({
  preset,
  icon,
  title,
  description,
  actionLabel,
  onAction,
  action,
  photo: _photo,
  className,
  ...props
}: EmptyStateProps) {
  void _photo;
  const { t } = useLanguage();
  const presetData = preset ? PRESET_CONFIG[preset] : null;
  const PresetIcon = presetData?.icon;
  const resolvedIcon =
    icon ?? (PresetIcon ? <PresetIcon size={24} className="h-6 w-6" aria-hidden="true" /> : <Inbox className="h-6 w-6" aria-hidden="true" />);
  const resolvedTitle = title ?? (presetData ? t(presetData.title) : '');
  const resolvedDescription = description ?? (presetData ? t(presetData.description) : undefined);

  return (
    <div
      className={cn(
        'hero-enter flex flex-col items-center justify-center rounded-2xl border border-dashed border-border-strong/70 bg-card/80 px-6 py-12 text-center',
        className
      )}
      {...props}
    >
      <div
        aria-hidden="true"
        className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-50 text-primary-text ring-1 ring-primary/15 [&_svg]:size-6"
      >
        {resolvedIcon}
      </div>
      {resolvedTitle && (
        <h3 className="mt-4 font-display text-base font-semibold text-foreground">
          {resolvedTitle}
        </h3>
      )}
      {resolvedDescription && (
        <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-muted-foreground">
          {resolvedDescription}
        </p>
      )}
      {(action || (actionLabel && onAction)) && (
        <div className="mt-5">
          {action || (
            <Button onClick={onAction} size="md">
              {actionLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
export default EmptyState;
