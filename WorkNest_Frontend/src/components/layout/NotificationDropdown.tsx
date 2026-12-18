import { notificationTarget } from '@/lib/notificationTarget';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCheck, Inbox } from 'lucide-react';
import { IconNotification } from '@/components/icons';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/lib/utils';
import { formatDateTime } from "@/lib/currency";

import { useNotifications, type NotificationItem } from "@/hooks/useNotifications";
import { ErrorState } from "@/components/common/ErrorState";

const NotificationDropdown = () => {
  const { t } = useLanguage();
  const { notices, busy, markAsRead, markAllAsRead, retry } = useNotifications();
  const notifications = notices.data ?? [];
  const unreadCount = notifications.filter(item => !item.read).length;
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'all' | 'unread'>('all');
  const navigate = useNavigate();

  const handleNotificationClick = (item: NotificationItem) => {
    if (!item.read) {
      markAsRead(item.id);
    }
    const target = notificationTarget(item.url);
    if (target) {
      setOpen(false);
      navigate(target);
    }
  };

  const filteredNotifications =
    activeTab === 'unread'
      ? notifications.filter((n) => !n.read)
      : notifications;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative rounded-xl text-muted-foreground hover:text-foreground [&_svg]:size-[22px]"
          aria-label={t('nav.notifications')}
        >
          <IconNotification size={22} className="h-[22px] w-[22px]" />
          {unreadCount > 0 && (
            <Badge
              variant="destructive"
              className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-transparent bg-destructive px-1 py-0 text-xs font-bold text-destructive-foreground shadow-xs tabular-nums"
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent aria-label={t("nav.notifications")} align="end" className="max-h-[var(--radix-popover-content-available-height)] overflow-y-auto rounded-2xl w-80 max-w-[calc(100vw-1rem)] sm:w-96 p-0">
        <div className="flex flex-wrap items-center justify-between border-b border-border/60 px-4 py-3">
          <div className="flex items-center gap-2">
            <h3 className="font-display text-sm font-semibold text-foreground">
              {t('nav.notifications')}
            </h3>
            {unreadCount > 0 && (
              <Badge variant="soft" size="sm" className="tabular-nums">
                {unreadCount}
              </Badge>
            )}
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              disabled={busy} onClick={markAllAsRead}
              className="inline-flex min-h-11 items-center gap-1 text-xs font-medium text-primary-text transition-colors hover:text-primary"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              <span>{t('nav.markAllRead')}</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 border-b border-border/60 bg-muted/30 px-3 py-1.5">
          <button
            type="button"
            aria-pressed={activeTab === 'all'} onClick={() => setActiveTab('all')}
            className={cn(
              'min-h-11 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors',
              activeTab === 'all'
                ? 'bg-card text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {t('nav.all')}
          </button>
          <button
            type="button"
            aria-pressed={activeTab === 'unread'} onClick={() => setActiveTab('unread')}
            className={cn(
              'min-h-11 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors',
              activeTab === 'unread'
                ? 'bg-card text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {t('nav.unread')}
          </button>
        </div>

        <ScrollArea className="h-[min(340px,45dvh)]">
          {notices.state === "loading" ? (
            <div aria-busy="true" className="skeleton m-3 h-24 rounded-xl" />
          ) : notices.state === "error" ? (
            <ErrorState onRetry={retry} />
          ) : filteredNotifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                <Inbox className="h-5 w-5" />
              </div>
              <p className="text-xs font-medium text-muted-foreground">
                {t('nav.noNotifications')}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border/50 p-1.5">
              {filteredNotifications.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNotificationClick(item)}
                  className={cn(
                    'flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-accent',
                    !item.read && 'bg-primary/5'
                  )}
                >
                  <span
                    className={cn(
                      'mt-1.5 h-2 w-2 shrink-0 rounded-full',
                      !item.read ? 'bg-primary' : 'bg-transparent'
                    )}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        'text-sm leading-snug [overflow-wrap:anywhere]',
                        !item.read
                          ? 'font-semibold text-foreground'
                          : 'font-normal text-foreground/85'
                      )}
                    >
                      {item.title || item.message}
                    </p>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {item.time ||
                        (item.createdAt
                          ? formatDateTime(item.createdAt)
                          : '')}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </ScrollArea>
        <button type="button" onClick={() => { setOpen(false); navigate('/notifications'); }} className="flex min-h-11 w-full justify-center border-t border-border py-2.5 text-sm text-primary-text">
          {t('common.viewAll')}
        </button>
      </PopoverContent>
    </Popover>
  );
};

export default NotificationDropdown;
