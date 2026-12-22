import React, { useRef, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Message } from './MessageContext';
import ChatMessage from './ChatMessage';
import { useLanguage } from '@/contexts/LanguageContext';

interface ChatContentProps {
    messages: Message[];
    onCallBack?: (video: boolean) => void;
    searchQuery?: string;
    onClearSearch?: () => void;
    bubbleClass?: string;
    pinnedIds?: string[];
    onTogglePin?: (messageId: string) => void;
}

const ChatContent: React.FC<ChatContentProps> = ({
    messages,
    onCallBack,
    searchQuery = '',
    onClearSearch,
    bubbleClass,
    pinnedIds = [],
    onTogglePin,
}) => {
    const { t } = useLanguage();
    const scrollAreaRef = useRef<HTMLDivElement>(null);
    const [viewportHeight, setViewportHeight] = useState(window.innerHeight);

    // Handle viewport height changes (especially important on mobile)
    useEffect(() => {
        const handleResize = () => {
            // Use a slight delay to ensure we get the final height after UI adjustments
            setTimeout(() => {
                setViewportHeight(window.innerHeight);
            }, 100);
        };

        window.addEventListener('resize', handleResize);
        window.addEventListener('orientationchange', handleResize);

        // Also handle when virtual keyboard appears/disappears
        window.visualViewport?.addEventListener('resize', handleResize);

        return () => {
            window.removeEventListener('resize', handleResize);
            window.removeEventListener('orientationchange', handleResize);
            window.visualViewport?.removeEventListener('resize', handleResize);
        };
    }, []);

    // Scroll to bottom whenever messages change or viewport height changes
    useEffect(() => {
        if (scrollAreaRef.current) {
            const scrollableArea = scrollAreaRef.current.querySelector('[data-radix-scroll-area-viewport]');
            if (scrollableArea) {
                scrollableArea.scrollTop = scrollableArea.scrollHeight;
            }
        }
    }, [messages, viewportHeight]);

    // Handle case with no messages
    if (messages.length === 0) {
        return (
            <div className="flex-1 flex flex-col items-center justify-center p-3 md:p-4">
                <div className="text-center text-muted-foreground">
                    <p className="text-sm md:text-base">{t('chat.noMessages')}</p>
                    <p className="text-sm md:text-base">{t('chat.startHint')}</p>
                </div>
            </div>
        );
    }

    // Group messages by date
    const groupedMessages: { [key: string]: Message[] } = messages.reduce((groups, message) => {
        const date = message.timestamp.toDateString();
        if (!groups[date]) {
            groups[date] = [];
        }
        groups[date].push(message);
        return groups;
    }, {} as { [key: string]: Message[] });

    // Format date as a human-readable string
    const formatDateHeader = (dateStr: string) => {
        const date = new Date(dateStr);
        const today = new Date();
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);

        if (date.toDateString() === today.toDateString()) {
            return 'Today';
        } else if (date.toDateString() === yesterday.toDateString()) {
            return 'Yesterday';
        } else {
            return date.toLocaleDateString('vi-VN', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric'
            });
        }
    };

    const needle = searchQuery.trim().toLowerCase();
    const matchCount = needle
        ? messages.filter((m) => m.content.toLowerCase().includes(needle)).length
        : 0;

    return (
        <div className="relative flex h-full w-full flex-col" ref={scrollAreaRef}>
            {needle && (
                <div className="flex items-center justify-between gap-2 border-b border-border bg-primary-50/70 px-4 py-2 text-xs text-foreground">
                    <span>
                        {t("chat.matchCount").replace("{count}", String(matchCount)).replace("{query}", searchQuery.trim())}
                    </span>
                    {onClearSearch && (
                        <button
                            type="button"
                            onClick={onClearSearch}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium text-muted-foreground hover:bg-card hover:text-foreground"
                        >
                            <X className="h-3.5 w-3.5" />
                            {t("chat.close")}
                        </button>
                    )}
                </div>
            )}
            <ScrollArea className="mobile-chat-scroll h-full w-full flex-1 px-4 py-3 md:px-5">
                <div className="mb-2 pb-1">
                    {Object.keys(groupedMessages).map((date) => (
                        <div key={date}>
                            <div className="my-4 flex justify-center">
                                <span className="rounded-full bg-muted/80 px-3 py-0.5 text-[11px] font-medium text-muted-foreground">
                                    {formatDateHeader(date)}
                                </span>
                            </div>

                            {groupedMessages[date].map((message) => (
                                <ChatMessage
                                    key={message.id}
                                    content={message.content}
                                    call={message.call}
                                    onCallBack={onCallBack}
                                    timestamp={message.timestamp}
                                    isMe={message.isMe}
                                    isRead={message.isRead}
                                    senderName={message.senderName}
                                    senderAvatar={message.senderAvatar}
                                    isHighlighted={Boolean(needle && message.content.toLowerCase().includes(needle))}
                                    bubbleClass={bubbleClass}
                                    isPinned={pinnedIds.includes(String(message.id))}
                                    onTogglePin={onTogglePin ? () => onTogglePin(String(message.id)) : undefined}
                                />
                            ))}
                        </div>
                    ))}
                </div>
            </ScrollArea>
        </div>
    );
};

export default ChatContent;