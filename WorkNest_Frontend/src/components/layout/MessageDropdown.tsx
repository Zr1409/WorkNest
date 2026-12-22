import { useState } from 'react';
import { Inbox, ExternalLink, ChevronDown, ChevronUp } from 'lucide-react';
import { IconMessages } from '@/components/icons';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import MessagePreview from '@/pages/ChatComponents/MessagePreview';
import { useMessages } from '@/pages/ChatComponents/MessageContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/lib/utils';

const MessageDropdown = () => {
  const { t } = useLanguage();
  const { conversations, setActiveConversationId, markAsRead } = useMessages();
  const [activeTab, setActiveTab] = useState<'all' | 'unread'>('all');
  const [showAllConversations, setShowAllConversations] = useState(false);
  const unreadCount = conversations.reduce((count, conv) => count + (conv.unread || 0), 0);

  const filteredConversations =
    activeTab === 'unread'
      ? conversations.filter((c) => c.unread > 0)
      : conversations;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative rounded-xl text-muted-foreground hover:text-foreground [&_svg]:size-[22px]"
          aria-label={t('nav.messages')}
        >
          <IconMessages size={22} className="h-[22px] w-[22px]" />
          {unreadCount > 0 && (
            <Badge
              variant="destructive"
              className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-transparent bg-destructive px-1 py-0 text-xs font-bold text-destructive-foreground shadow-xs tabular-nums"
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </Badge>
          )}
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-80 max-w-[calc(100vw-1rem)] p-0 sm:w-96">
        <div className="flex items-center justify-between border-b border-border/60 px-4 py-3">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-sm font-semibold text-foreground">
              {t('nav.messages')}
            </h2>
            {unreadCount > 0 && (
              <Badge variant="soft" size="sm" className="tabular-nums">
                {unreadCount}
              </Badge>
            )}
          </div>
          <a
            href="/messaging"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-primary-text transition-colors hover:text-primary"
          >
            <span>{t('nav.viewAll')}</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>

        <div className="flex items-center gap-1 border-b border-border/60 bg-muted/30 px-3 py-1.5">
          <button
            type="button"
            onClick={() => {
              setActiveTab('all');
              setShowAllConversations(false);
            }}
            className={cn(
              'rounded-lg px-2.5 py-1 text-xs font-medium transition-colors',
              activeTab === 'all'
                ? 'bg-card text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {t('nav.all')}
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('unread');
              setShowAllConversations(false);
            }}
            className={cn(
              'rounded-lg px-2.5 py-1 text-xs font-medium transition-colors',
              activeTab === 'unread'
                ? 'bg-card text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {t('nav.unread')}
          </button>
        </div>

        <div className="message-dropdown-scroll max-h-[min(340px,calc(100dvh-12rem))]">
          {filteredConversations.length > 0 ? (
            <div className="divide-y divide-border/50 p-1.5">
              {filteredConversations
                .slice(0, showAllConversations ? undefined : 8)
                .map((conv) => (
                  <a
                    key={conv.id}
                    href="/messaging"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(
                      'grid w-full min-w-0 grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-3 overflow-hidden rounded-xl px-3 py-2.5 transition-colors hover:bg-accent',
                      conv.unread > 0 && 'bg-primary/5'
                    )}
                    onClick={(e) => {
                      e.preventDefault();
                      setActiveConversationId(conv.id);
                      markAsRead(conv.id);
                      window.open(`/messaging?contactId=${conv.id}`, '_blank');
                    }}
                  >
                    <Avatar size="sm" online={conv.isOnline}>
                      <AvatarImage src={conv.avatar} alt={conv.name} />
                      <AvatarFallback seed={conv.name}>
                        {conv.name.slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>

                    <div className="flex min-w-0 flex-col overflow-hidden">
                      <div className="flex w-full min-w-0 items-baseline gap-2 overflow-hidden">
                        <h3
                          className={cn(
                            'min-w-0 flex-1 truncate text-sm',
                            conv.unread > 0
                              ? 'font-semibold text-foreground'
                              : 'font-medium text-foreground/90'
                          )}
                        >
                          {conv.name}
                        </h3>
                        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                          {conv.timestamp
                            ? format(new Date(conv.timestamp), 'HH:mm')
                            : ''}
                        </span>
                      </div>
                      <p className="mt-0.5 block w-full min-w-0 truncate text-xs text-muted-foreground">
                        <MessagePreview
                          content={conv.lastMessage}
                          timestamp={conv.timestamp}
                          contactId={conv.id}
                          isMe={conv.lastMessageIsMe}
                        />
                      </p>
                    </div>

                    {conv.unread > 0 && (
                      <Badge
                        variant="default"
                        className="ml-1 flex h-5 min-w-5 shrink-0 py-0 items-center justify-center rounded-full px-1.5 text-xs font-bold tabular-nums"
                      >
                        {conv.unread}
                      </Badge>
                    )}
                  </a>
                ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                <Inbox className="h-5 w-5" />
              </div>
              <p className="text-xs font-medium text-muted-foreground">
                {t('nav.noMessages')}
              </p>
            </div>
          )}
        </div>
        {filteredConversations.length > 8 && (
          <button
            type="button"
            onClick={() => setShowAllConversations((showAll) => !showAll)}
            className="flex h-10 w-full items-center justify-center gap-1 border-t border-border/60 text-xs font-medium text-primary-text transition-colors hover:bg-accent"
          >
            {showAllConversations ? (
              <>
                {t("common.showLess")} <ChevronUp className="h-3.5 w-3.5" />
              </>
            ) : (
              <>
                {t("common.showMoreCount").replace("{count}", String(filteredConversations.length - 8))}
                <ChevronDown className="h-3.5 w-3.5" />
              </>
            )}
          </button>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default MessageDropdown;
