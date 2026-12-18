import * as React from 'react';
import { IconNotification } from '@/components/icons';
import { cn } from '@/lib/utils';

export interface NotificationCardProps extends React.HTMLAttributes<HTMLDivElement> {
  title?: string;
  message?: string;
  time?: string;
  read?: boolean;
  icon?: React.ReactNode;
  onSelect?: () => void;
}

/**
 * Thẻ thông báo chuẩn WorkNest Solid Blue: phân biệt rõ trạng thái chưa đọc (nền tint nhẹ + chấm xanh #2457C5).
 */
export function NotificationCard({
  title,
  message,
  time,
  read = true,
  icon,
  onSelect,
  className,
  ...props
}: NotificationCardProps) {
  const interactive = Boolean(onSelect);
  return (
    <div
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      onClick={onSelect}
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelect?.();
              }
            }
          : undefined
      }
      className={cn(
        'flex items-start gap-3.5 rounded-2xl border border-border p-4 transition-colors duration-150',
        read ? 'bg-card hover:bg-background/80' : 'border-primary/25 bg-primary-50/60 hover:bg-primary-50',
        interactive && 'cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        className,
      )}
      {...props}
    >
      <span
        className={cn(
          'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
          read ? 'bg-muted text-muted-foreground' : 'bg-primary-100 text-foreground',
        )}
      >
        {icon ?? <IconNotification size={20} accent={!read} className="h-5 w-5" aria-hidden="true" />}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          {title && (
            <p className={cn('text-sm leading-snug text-foreground', !read ? 'font-semibold' : 'font-medium')}>
              {title}
            </p>
          )}
          {!read && (
            <span
              className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary"
              aria-hidden="true"
            />
          )}
        </div>
        {message && (
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground break-words">{message}</p>
        )}
        {time && (
          <p className="mt-1.5 text-xs tabular-nums text-muted-foreground">{time}</p>
        )}
      </div>
    </div>
  );
}

export default NotificationCard;
