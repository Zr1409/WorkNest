// ChatMessage.tsx - Optimized for responsiveness
import React from 'react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { format } from 'date-fns';
import { CheckCheck, Check, FileText, Pin, PhoneOutgoing, PhoneIncoming, PhoneMissed, Video, VideoOff } from 'lucide-react';
import { getChatAttachmentName } from './chatPrefs';
import { useLanguage } from '@/contexts/LanguageContext';
import type { CallSummary } from '@/lib/callHistory';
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
    call?: CallSummary;
    onCallBack?: (video: boolean) => void;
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

function CallCard({ call, time, isMe, onCallBack }: {
    isMe: boolean;
    call: CallSummary;
    time: string;
    onCallBack?: MessageProps['onCallBack'];
}) {
    const { t } = useLanguage();
    const answered = call.status === 'ended';
    const missed = call.status === 'unanswered';
    const VoiceIcon = isMe ? PhoneOutgoing : PhoneIncoming;
    const Icon = call.video ? (answered ? Video : VideoOff) : (answered ? VoiceIcon : PhoneMissed);
    const subtitle = isMe || answered ? call.detail : [call.detail, time].filter(Boolean).join(', ');

    return (
        <>
            <div className="flex items-center gap-2.5">
                <span
                    aria-hidden
                    className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${
                        missed ? 'bg-red-500 text-white' : 'bg-foreground/[0.07] dark:bg-foreground/10'
                    }`}
                >
                    {missed && call.video ? (
                        <Video size={24} fill="currentColor" strokeWidth={2.5}>
                            <path d="m6.5 9.5 5 5m0-5-5 5" className="stroke-red-500" strokeWidth={1.8} />
                        </Video>
                    ) : (
                        <Icon size={21} strokeWidth={2.3} fill={missed ? 'currentColor' : 'none'} />
                    )}
                </span>
                <div className="min-w-0">
                    <div className="text-[15px] font-semibold leading-5">{call.title}</div>
                    {isMe && missed ? (
                        <span className="mt-1 block w-fit rounded-md bg-destructive-50 px-2 py-0.5 text-xs font-semibold leading-5 text-destructive-600">
                            {subtitle}
                        </span>
                    ) : (
                        <div className="mt-0.5 text-[13px] leading-[18px] tabular-nums text-muted-foreground">{subtitle}</div>
                    )}
                </div>
            </div>
            {!isMe && (
                <Button
                    type="button"
                    variant="ghost"
                    className="mt-2.5 w-full rounded-lg bg-foreground/[0.07] hover:bg-foreground/[0.12] hover:text-foreground dark:bg-foreground/10 dark:hover:bg-foreground/15"
                    disabled={!onCallBack}
                    aria-label={`${t('chat.callBack')}, ${call.title}`}
                    onClick={() => onCallBack?.(call.video)}
                >
                    {t('chat.callBack')}
                </Button>
            )}
        </>
    );
}

const ChatMessage: React.FC<MessageProps> = ({
    content,
    call,
    onCallBack,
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
    const highlight = isHighlighted ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-card' : '';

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
                className={`${call
                    ? 'w-[224px] min-w-0 max-w-[76%] break-words rounded-[18px] bg-foreground/[0.06] p-3 text-foreground dark:bg-muted'
                    : `max-w-[76%] break-words whitespace-pre-wrap rounded-[20px] px-3.5 py-2 text-[14.5px] leading-relaxed sm:max-w-[66%] lg:max-w-[60%] ${
                        isMe ? `rounded-br-md ${bubbleClass}` : 'rounded-bl-md bg-muted text-foreground'
                    }`
                } ${highlight}`}
                title={call ? timeString : undefined}
            >
                {call ? (
                    <CallCard call={call} time={timeString} isMe={isMe} onCallBack={onCallBack} />
                ) : renderMessageBody(content, isMe)}
                {(!call || isMe) && (
                    <div
                        className={`mt-1 flex items-center justify-end gap-1 text-[11px] tabular-nums ${
                            isMe && !call ? 'text-white/75' : 'text-muted-foreground'
                        }`}
                    >
                        {isPinned && <Pin className="h-2.5 w-2.5" aria-hidden="true" />}
                        <span>{timeString}</span>
                        {isMe && (
                            <span className={`ml-0.5 ${call ? 'text-primary-text' : isRead ? 'text-white/85' : 'text-white/70'}`}>
                                {isRead ? <CheckCheck className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
                            </span>
                        )}
                    </div>
                )}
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
