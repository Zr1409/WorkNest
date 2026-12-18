// ChatMessage.tsx - Optimized for responsiveness
import React from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { format } from 'date-fns';
import { CheckCheck, Check, FileText, Pin } from 'lucide-react';
import { getChatAttachmentName } from './chatPrefs';
import { useLanguage } from '@/contexts/LanguageContext';
import { tr } from '@/lib/i18n';

const URL_REGEX = /(https?:\/\/[^\s<>"{}|\\^`[\]]+)/gi;
const IMAGE_URL_REGEX = /\.(png|jpe?g|gif|webp|bmp|svg)(\?.*)?$/i;
const FILE_URL_REGEX = /\.(pdf|docx?|xlsx?|pptx?|zip|rar|7z|csv|txt)([?#].*)?$/i;

function renderMessageBody(content: string, isMe: boolean) {
    const parts = content.split(URL_REGEX);
    if (parts.length === 1) return content;

    return (
        <div className="space-y-2">
            {parts.map((part, idx) => {
                if (!part) return null;
                if (/^https?:\/\//i.test(part)) {
                    if (IMAGE_URL_REGEX.test(part) || part.includes('/image/upload/')) {
                        return (
                            <a
                                key={idx}
                                href={part}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="block overflow-hidden rounded-xl"
                            >
                                <img
                                    src={part}
                                    alt={tr("chat.attachedImage")}
                                    loading="lazy"
                                    className="max-h-64 w-auto max-w-full rounded-xl object-cover"
                                />
                            </a>
                        );
                    }
                    if (FILE_URL_REGEX.test(part)) {
                        const fileName = getChatAttachmentName(part);
                        return (
                            <a
                                key={idx}
                                href={part}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium underline-offset-2 hover:underline ${
                                    isMe ? 'bg-white/15 text-white' : 'bg-card text-foreground border border-border'
                                }`}
                            >
                                <FileText className="h-4 w-4 shrink-0" />
                                <span className="truncate">{fileName}</span>
                            </a>
                        );
                    }
                    return (
                        <a
                            key={idx}
                            href={part}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`break-all underline underline-offset-2 ${isMe ? 'text-white' : 'text-primary-text'}`}
                        >
                            {part}
                        </a>
                    );
                }
                const trimmed = part.trim();
                return trimmed ? <span key={idx}>{part}</span> : null;
            })}
        </div>
    );
}

export interface MessageProps {
    content: string;
    timestamp: Date;
    isMe: boolean;
    isRead?: boolean;
    senderName?: string;
    senderAvatar?: string;
    isHighlighted?: boolean;
    bubbleClass?: string;
    isPinned?: boolean;
    onTogglePin?: () => void;
}

const ChatMessage: React.FC<MessageProps> = ({
    content,
    timestamp,
    isMe,
    isRead = false,
    senderName,
    senderAvatar,
    isHighlighted = false,
    bubbleClass = 'bg-primary text-primary-foreground',
    isPinned = false,
    onTogglePin,
}) => {
    const { t } = useLanguage();
    const timeString = format(timestamp, 'HH:mm');

    return (
        <div
            className={`group relative mb-2.5 flex items-end gap-1.5 ${isMe ? 'justify-end' : 'justify-start'} motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-150`}
        >
            {!isMe && (
                <div className="mr-0.5 flex-shrink-0">
                    <Avatar className="h-7 w-7">
                        <AvatarImage src={senderAvatar} />
                        <AvatarFallback className="bg-primary-50 text-[11px] font-semibold text-primary-text">
                            {senderName?.slice(0, 2).toUpperCase() || 'UN'}
                        </AvatarFallback>
                    </Avatar>
                </div>
            )}

            {isMe && onTogglePin && (
                <button
                    type="button"
                    onClick={onTogglePin}
                    title={isPinned ? t("chat.unpinMessage") : t("chat.pin")}
                    aria-label={isPinned ? t("chat.unpinMessage") : t("chat.pin")}
                    className={`mb-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-opacity ${
                        isPinned
                            ? 'bg-primary-50 text-primary-text opacity-100'
                            : 'text-muted-foreground opacity-0 hover:bg-muted hover:text-foreground group-hover:opacity-100 focus-visible:opacity-100'
                    }`}
                >
                    <Pin className="h-3.5 w-3.5" />
                </button>
            )}

            <div
                className={`max-w-[76%] break-words whitespace-pre-wrap px-3.5 py-2 text-[14.5px] leading-relaxed sm:max-w-[66%] lg:max-w-[60%] ${
                    isMe
                        ? `rounded-[20px] rounded-br-md ${bubbleClass}`
                        : 'rounded-[20px] rounded-bl-md bg-muted text-foreground'
                } ${isHighlighted ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-card' : ''}`}
            >
                {renderMessageBody(content, isMe)}
                <div
                    className={`mt-1 flex items-center justify-end gap-1 text-[11px] tabular-nums ${
                        isMe ? 'text-white/75' : 'text-muted-foreground'
                    }`}
                >
                    {isPinned && <Pin className="h-2.5 w-2.5" aria-hidden="true" />}
                    <span>{timeString}</span>
                    {isMe && (
                        <span className="ml-0.5">
                            {isRead ? (
                                <CheckCheck className="h-3.5 w-3.5 text-white/85" />
                            ) : (
                                <Check className="h-3.5 w-3.5 text-white/70" />
                            )}
                        </span>
                    )}
                </div>
            </div>

            {!isMe && onTogglePin && (
                <button
                    type="button"
                    onClick={onTogglePin}
                    title={isPinned ? t("chat.unpinMessage") : t("chat.pin")}
                    aria-label={isPinned ? t("chat.unpinMessage") : t("chat.pin")}
                    className={`mb-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-opacity ${
                        isPinned
                            ? 'bg-primary-50 text-primary-text opacity-100'
                            : 'text-muted-foreground opacity-0 hover:bg-muted hover:text-foreground group-hover:opacity-100 focus-visible:opacity-100'
                    }`}
                >
                    <Pin className="h-3.5 w-3.5" />
                </button>
            )}
        </div>
    );
};

export default ChatMessage;
