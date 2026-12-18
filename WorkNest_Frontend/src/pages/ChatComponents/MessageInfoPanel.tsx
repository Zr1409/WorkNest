import { useMemo, useState } from 'react';
import {
    ArrowLeft,
    Check,
    ChevronDown,
    FileText,
    Image as ImageIcon,
    Info,
    Pin,
    PinOff,
    Search,
    Wifi,
    WifiOff,
    X,
} from 'lucide-react';
import { format } from 'date-fns';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useLanguage } from '@/contexts/LanguageContext';
import CallButton from './CallButton';
import type { Message } from './MessageContext';
import {
    CHAT_THEMES,
    DEFAULT_PREFS,
    QUICK_REACTION_OPTIONS,
    extractSharedItems,
    type ChatThemeId,
    type ConversationPrefs,
} from './chatPrefs';

type PanelSubView = 'main' | 'pinned' | 'media' | 'files';

interface MessageInfoPanelProps {
    contact: {
        id: string;
        name: string;
        avatar?: string;
        isOnline: boolean;
    };
    messages?: Message[];
    isConnected?: boolean;
    searchQuery?: string;
    onSearchChange?: (query: string) => void;
    prefs?: ConversationPrefs;
    onUpdatePrefs?: (patch: Partial<ConversationPrefs>) => void;
    onTogglePin?: (messageId: string) => void;
    onClose: () => void;
}

const MessageInfoPanel = ({
    contact,
    messages = [],
    isConnected = true,
    searchQuery = '',
    onSearchChange,
    prefs = DEFAULT_PREFS,
    onUpdatePrefs,
    onTogglePin,
    onClose,
}: MessageInfoPanelProps) => {
    const { t } = useLanguage();
    const [subView, setSubView] = useState<PanelSubView>('main');
    const [infoOpen, setInfoOpen] = useState(true);
    const [customizeOpen, setCustomizeOpen] = useState(true);
    const [mediaSectionOpen, setMediaSectionOpen] = useState(true);
    const [searchOpen, setSearchOpen] = useState(Boolean(searchQuery));

    const [themePickerOpen, setThemePickerOpen] = useState(false);
    const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
    const [nicknameEditorOpen, setNicknameEditorOpen] = useState(false);
    const [nicknameDraft, setNicknameDraft] = useState(prefs.nickname);

    const displayName = prefs.nickname.trim() || contact.name;
    const currentTheme = CHAT_THEMES.find((item) => item.id === prefs.theme) ?? CHAT_THEMES[0];

    const needle = searchQuery.trim().toLowerCase();
    const matchedMessages = needle
        ? messages.filter((m) => m.content.toLowerCase().includes(needle)).slice(-8).reverse()
        : [];
    const lastMessage = messages[messages.length - 1];

    const pinnedMessages = useMemo(
        () => messages.filter((m) => prefs.pinnedIds.includes(String(m.id))).reverse(),
        [messages, prefs.pinnedIds]
    );

    const { media, files } = useMemo(() => extractSharedItems(messages), [messages]);

    // Sub-view: Pinned Messages
    if (subView === 'pinned') {
        return (
            <aside aria-label={t("chat.pinned")} className="flex h-full w-full flex-col bg-card">
                <div className="flex items-center gap-2 border-b border-border px-3 py-3">
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setSubView('main')}
                        aria-label={t("chat.back")}
                        className="h-8 w-8 rounded-full"
                    >
                        <ArrowLeft className="h-4 w-4" />
                    </Button>
                    <h3 className="font-display text-sm font-bold text-foreground">{t("chat.pinned")}</h3>
                </div>
                <ScrollArea className="flex-1 p-4">
                    {pinnedMessages.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-14 text-center">
                            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-primary-text">
                                <Pin className="h-5 w-5" />
                            </span>
                            <p className="mt-3 text-sm font-semibold text-foreground">{t("chat.pinnedEmpty")}</p>
                            <p className="mt-1 max-w-[22ch] text-xs text-muted-foreground">
                                {t("chat.pinnedHint")}
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-2.5">
                            {pinnedMessages.map((msg) => (
                                <div key={msg.id} className="rounded-xl border border-border bg-background p-3 text-xs">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="truncate font-semibold text-foreground">
                                            {msg.isMe ? t("chat.you") : displayName}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => onTogglePin?.(String(msg.id))}
                                            title={t("chat.unpin")}
                                            aria-label={t("chat.unpin")}
                                            className="rounded-md p-1 text-muted-foreground hover:bg-card hover:text-destructive"
                                        >
                                            <PinOff className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                    <p className="mt-1.5 whitespace-pre-wrap break-words text-[13px] leading-relaxed text-foreground/90">
                                        {msg.content}
                                    </p>
                                    <p className="mt-1.5 text-[11px] tabular-nums text-muted-foreground">
                                        {format(new Date(msg.timestamp), 'HH:mm · dd/MM/yyyy')}
                                    </p>
                                </div>
                            ))}
                        </div>
                    )}
                </ScrollArea>
            </aside>
        );
    }

    // Sub-view: Media & Files (Messenger-style 2 tabs)
    if (subView === 'media' || subView === 'files') {
        const isMediaTab = subView === 'media';
        return (
            <aside aria-label={t("chat.mediaAndFiles")} className="flex h-full w-full flex-col bg-card">
                <div className="flex items-center gap-2 border-b border-border px-3 py-3">
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setSubView('main')}
                        aria-label={t("chat.back")}
                        className="h-8 w-8 rounded-full"
                    >
                        <ArrowLeft className="h-4 w-4" />
                    </Button>
                    <h3 className="font-display text-sm font-bold text-foreground">{t("chat.mediaAndFiles")}</h3>
                </div>

                <div className="grid grid-cols-2 border-b border-border px-2 pt-1" role="tablist">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={isMediaTab}
                        onClick={() => setSubView('media')}
                        className={`border-b-2 py-2.5 text-xs font-semibold transition-colors ${
                            isMediaTab
                                ? 'border-primary text-primary-text'
                                : 'border-transparent text-muted-foreground hover:text-foreground'
                        }`}
                    >
                        {t("chat.media")}
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={!isMediaTab}
                        onClick={() => setSubView('files')}
                        className={`border-b-2 py-2.5 text-xs font-semibold transition-colors ${
                            !isMediaTab
                                ? 'border-primary text-primary-text'
                                : 'border-transparent text-muted-foreground hover:text-foreground'
                        }`}
                    >
                        {t("chat.files")}
                    </button>
                </div>

                <ScrollArea className="flex-1 p-3">
                    {isMediaTab ? (
                        media.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-16 text-center">
                                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-primary-text">
                                    <ImageIcon className="h-5 w-5" />
                                </span>
                                <p className="mt-3 text-sm font-semibold text-foreground">{t("chat.noMedia")}</p>
                                <p className="mt-1 max-w-[24ch] text-xs text-muted-foreground">
                                    {t("chat.noMediaHint").replace("{name}", displayName)}
                                </p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-3 gap-1.5">
                                {media.map((item) => (
                                    <a
                                        key={item.id}
                                        href={item.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="group relative aspect-square overflow-hidden rounded-lg border border-border bg-muted"
                                    >
                                        <img
                                            src={item.url}
                                            alt={item.name}
                                            loading="lazy"
                                            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                                        />
                                    </a>
                                ))}
                            </div>
                        )
                    ) : files.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-16 text-center">
                            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-primary-text">
                                <FileText className="h-5 w-5" />
                            </span>
                            <p className="mt-3 text-sm font-semibold text-foreground">{t("chat.noFiles")}</p>
                            <p className="mt-1 max-w-[24ch] text-xs text-muted-foreground">
                                {t("chat.noFilesHint").replace("{name}", displayName)}
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {files.map((item) => (
                                <a
                                    key={item.id}
                                    href={item.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex w-full min-w-0 max-w-full items-center gap-3 overflow-hidden rounded-xl border border-border bg-background p-3 transition-colors hover:border-primary/45 hover:bg-primary-50/40"
                                >
                                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-text">
                                        <FileText className="h-4 w-4" />
                                    </span>
                                    <span className="min-w-0 flex-1 overflow-hidden">
                                        <span className="line-clamp-2 max-w-full break-all text-xs font-semibold leading-4 text-foreground" title={item.name}>{item.name}</span>
                                        <span className="mt-0.5 block text-[11px] tabular-nums text-muted-foreground">
                                            {item.senderName} · {format(new Date(item.timestamp), 'dd/MM/yyyy')}
                                        </span>
                                    </span>
                                </a>
                            ))}
                        </div>
                    )}
                </ScrollArea>
            </aside>
        );
    }

    // Main Info View
    return (
        <aside aria-label={displayName} className="flex h-full w-full flex-col bg-card">
            <div className="flex items-center justify-end px-3 pt-3">
                <Button
                    variant="ghost"
                    size="icon"
                    onClick={onClose}
                    aria-label={t('common.close')}
                    className="h-8 w-8 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                    <X className="h-4 w-4" />
                </Button>
            </div>

            <ScrollArea className="flex-1">
                <div className="flex flex-col items-center px-5 pb-5 text-center">
                    <div className="relative">
                        <Avatar className="h-20 w-20 ring-4 ring-primary-50">
                            <AvatarImage src={contact.avatar} alt="" />
                            <AvatarFallback className="bg-primary-50 text-xl font-bold text-primary-text">
                                {contact.name.slice(0, 2).toUpperCase()}
                            </AvatarFallback>
                        </Avatar>
                        {contact.isOnline && (
                            <span className="absolute bottom-1 right-1 h-3.5 w-3.5 rounded-full border-2 border-card bg-success" />
                        )}
                    </div>

                    <p className="mt-3 break-words font-display text-lg font-bold text-foreground">
                        {displayName}
                    </p>
                    {prefs.nickname.trim() && (
                        <p className="text-xs text-muted-foreground">{contact.name}</p>
                    )}
                    <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
                        <span
                            className={`h-2 w-2 rounded-full ${contact.isOnline ? 'bg-success' : 'bg-muted-foreground/50'}`}
                            aria-hidden="true"
                        />
                        {contact.isOnline ? t('presence.online') : t('presence.offline')}
                    </span>

                    {/* Quick actions */}
                    <div className="mt-5 flex items-start justify-center gap-5">
                        <div className="flex flex-col items-center gap-1.5">
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => setSearchOpen((prev) => !prev)}
                                aria-label={t("chat.searchInChat")}
                                className={`h-10 w-10 rounded-full ${
                                    searchOpen
                                        ? 'bg-primary-50 text-primary-text'
                                        : 'bg-muted/80 text-foreground hover:bg-primary-50 hover:text-primary-text'
                                }`}
                            >
                                <Search className="h-[18px] w-[18px]" />
                            </Button>
                            <span className="text-[11px] font-medium text-muted-foreground">{t("chat.search")}</span>
                        </div>
                        <div className="flex flex-col items-center gap-1.5">
                            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted/80">
                                <CallButton
                                    contactId={contact.id}
                                    contactName={displayName}
                                    contactAvatar={contact.avatar}
                                    type="audio"
                                />
                            </div>
                            <span className="text-[11px] font-medium text-muted-foreground">{t("chat.audioCall")}</span>
                        </div>
                        <div className="flex flex-col items-center gap-1.5">
                            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted/80">
                                <CallButton
                                    contactId={contact.id}
                                    contactName={displayName}
                                    contactAvatar={contact.avatar}
                                    type="video"
                                />
                            </div>
                            <span className="text-[11px] font-medium text-muted-foreground">{t("chat.videoCall")}</span>
                        </div>
                    </div>
                </div>

                <div className="space-y-1 border-t border-border px-2.5 py-3">
                    {/* 1. Thông tin về đoạn chat */}
                    <div>
                        <button
                            type="button"
                            onClick={() => setInfoOpen((prev) => !prev)}
                            aria-expanded={infoOpen}
                            className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-[13.5px] font-semibold text-foreground transition-colors hover:bg-muted/70"
                        >
                            <span>{t("chat.about")}</span>
                            <ChevronDown
                                className={`h-4 w-4 text-muted-foreground transition-transform duration-150 ${
                                    infoOpen ? 'rotate-180' : ''
                                }`}
                                aria-hidden="true"
                            />
                        </button>
                        {infoOpen && (
                            <div className="space-y-1 px-1 pb-2 pt-0.5">
                                <button
                                    type="button"
                                    onClick={() => setSubView('pinned')}
                                    className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-[13px] font-medium text-foreground transition-colors hover:bg-muted/70"
                                >
                                    <span className="flex items-center gap-2.5">
                                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-muted text-foreground">
                                            <Pin className="h-3.5 w-3.5" aria-hidden="true" />
                                        </span>
                                        {t("chat.viewPinned")}
                                    </span>
                                    {pinnedMessages.length > 0 && (
                                        <span className="rounded-full bg-primary-50 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-primary-text">
                                            {pinnedMessages.length}
                                        </span>
                                    )}
                                </button>

                                <dl className="mt-1 space-y-1.5 px-2 pt-1 text-xs">
                                    <div className="flex items-center justify-between rounded-lg bg-background px-3 py-1.5">
                                        <dt className="flex items-center gap-1.5 text-muted-foreground">
                                            <Info className="h-3.5 w-3.5" />
                                            {t("chat.totalMessages")}
                                        </dt>
                                        <dd className="font-semibold tabular-nums text-foreground">{messages.length}</dd>
                                    </div>
                                    <div className="flex items-center justify-between rounded-lg bg-background px-3 py-1.5">
                                        <dt className="text-muted-foreground">{t("chat.connection")}</dt>
                                        <dd className="inline-flex items-center gap-1 font-semibold">
                                            {isConnected ? (
                                                <>
                                                    <Wifi className="h-3.5 w-3.5 text-success" />
                                                    <span className="text-success">{t("chat.stable")}</span>
                                                </>
                                            ) : (
                                                <>
                                                    <WifiOff className="h-3.5 w-3.5 text-destructive" />
                                                    <span className="text-destructive">{t("chat.disconnected")}</span>
                                                </>
                                            )}
                                        </dd>
                                    </div>
                                    {lastMessage && (
                                        <div className="flex items-center justify-between rounded-lg bg-background px-3 py-1.5">
                                            <dt className="text-muted-foreground">{t("chat.latest")}</dt>
                                            <dd className="font-medium tabular-nums text-foreground">
                                                {format(new Date(lastMessage.timestamp), 'HH:mm · dd/MM')}
                                            </dd>
                                        </div>
                                    )}
                                </dl>
                            </div>
                        )}
                    </div>

                    {/* 2. Tùy chỉnh đoạn chat */}
                    <div>
                        <button
                            type="button"
                            onClick={() => setCustomizeOpen((prev) => !prev)}
                            aria-expanded={customizeOpen}
                            className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-[13.5px] font-semibold text-foreground transition-colors hover:bg-muted/70"
                        >
                            <span>{t("chat.customize")}</span>
                            <ChevronDown
                                className={`h-4 w-4 text-muted-foreground transition-transform duration-150 ${
                                    customizeOpen ? 'rotate-180' : ''
                                }`}
                                aria-hidden="true"
                            />
                        </button>
                        {customizeOpen && (
                            <div className="space-y-1 px-1 pb-2 pt-0.5">
                                {/* Đổi chủ đề */}
                                <button
                                    type="button"
                                    onClick={() => setThemePickerOpen((prev) => !prev)}
                                    className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] font-medium text-foreground transition-colors hover:bg-muted/70"
                                >
                                    <span
                                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                                        style={{ backgroundColor: currentTheme.swatch }}
                                        aria-hidden="true"
                                    >
                                        <span className="h-2.5 w-2.5 rounded-full bg-white" />
                                    </span>
                                    <span className="flex-1 truncate">{t("chat.changeTheme")}</span>
                                </button>
                                {themePickerOpen && (
                                    <div className="grid grid-cols-2 gap-1.5 px-2.5 pb-2">
                                        {CHAT_THEMES.map((theme) => {
                                            const active = prefs.theme === theme.id;
                                            return (
                                                <button
                                                    key={theme.id}
                                                    type="button"
                                                    onClick={() => onUpdatePrefs?.({ theme: theme.id as ChatThemeId })}
                                                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                                                        active
                                                            ? 'border-primary bg-primary-50 text-primary-text'
                                                            : 'border-border bg-background text-foreground hover:border-primary/40'
                                                    }`}
                                                >
                                                    <span
                                                        className="h-3.5 w-3.5 shrink-0 rounded-full"
                                                        style={{ backgroundColor: theme.swatch }}
                                                    />
                                                    <span className="truncate">{t(theme.label)}</span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}

                                {/* Thay đổi biểu tượng cảm xúc */}
                                <button
                                    type="button"
                                    onClick={() => setEmojiPickerOpen((prev) => !prev)}
                                    className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] font-medium text-foreground transition-colors hover:bg-muted/70"
                                >
                                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-base">
                                        {prefs.quickEmoji}
                                    </span>
                                    <span className="flex-1 truncate">{t("chat.changeEmoji")}</span>
                                </button>
                                {emojiPickerOpen && (
                                    <div className="grid grid-cols-8 gap-1 px-2.5 pb-2">
                                        {QUICK_REACTION_OPTIONS.map((emoji) => (
                                            <button
                                                key={emoji}
                                                type="button"
                                                onClick={() => {
                                                    onUpdatePrefs?.({ quickEmoji: emoji });
                                                    setEmojiPickerOpen(false);
                                                }}
                                                className={`flex h-7 w-7 items-center justify-center rounded-lg text-base transition-colors ${
                                                    prefs.quickEmoji === emoji ? 'bg-primary-50 ring-1 ring-primary' : 'hover:bg-muted'
                                                }`}
                                            >
                                                {emoji}
                                            </button>
                                        ))}
                                    </div>
                                )}

                                {/* Chỉnh sửa biệt danh */}
                                <button
                                    type="button"
                                    onClick={() => {
                                        setNicknameDraft(prefs.nickname);
                                        setNicknameEditorOpen((prev) => !prev);
                                    }}
                                    className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] font-medium text-foreground transition-colors hover:bg-muted/70"
                                >
                                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold text-foreground">
                                        Aa
                                    </span>
                                    <span className="flex-1 truncate">{t("chat.editNickname")}</span>
                                </button>
                                {nicknameEditorOpen && (
                                    <form
                                        onSubmit={(e) => {
                                            e.preventDefault();
                                            onUpdatePrefs?.({ nickname: nicknameDraft.trim() });
                                            setNicknameEditorOpen(false);
                                        }}
                                        className="flex items-center gap-1.5 px-2.5 pb-2"
                                    >
                                        <Input
                                            value={nicknameDraft}
                                            onChange={(e) => setNicknameDraft(e.target.value)}
                                            placeholder={contact.name}
                                            maxLength={50}
                                            className="h-8 text-xs"
                                        />
                                        <Button type="submit" size="icon-sm" aria-label={t("chat.saveNickname")}>
                                            <Check className="h-3.5 w-3.5" />
                                        </Button>
                                    </form>
                                )}
                            </div>
                        )}
                    </div>

                    {/* 3. File phương tiện và file */}
                    <div>
                        <button
                            type="button"
                            onClick={() => setMediaSectionOpen((prev) => !prev)}
                            aria-expanded={mediaSectionOpen}
                            className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-[13.5px] font-semibold text-foreground transition-colors hover:bg-muted/70"
                        >
                            <span>{t("chat.mediaAndFiles")}</span>
                            <ChevronDown
                                className={`h-4 w-4 text-muted-foreground transition-transform duration-150 ${
                                    mediaSectionOpen ? 'rotate-180' : ''
                                }`}
                                aria-hidden="true"
                            />
                        </button>
                        {mediaSectionOpen && (
                            <div className="space-y-1 px-1 pb-2 pt-0.5">
                                <button
                                    type="button"
                                    onClick={() => setSubView('media')}
                                    className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-[13px] font-medium text-foreground transition-colors hover:bg-muted/70"
                                >
                                    <span className="flex items-center gap-2.5">
                                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-muted text-foreground">
                                            <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                                        </span>
                                        {t("chat.media")}
                                    </span>
                                    {media.length > 0 && (
                                        <span className="text-xs tabular-nums text-muted-foreground">{media.length}</span>
                                    )}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setSubView('files')}
                                    className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-[13px] font-medium text-foreground transition-colors hover:bg-muted/70"
                                >
                                    <span className="flex items-center gap-2.5">
                                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-muted text-foreground">
                                            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                                        </span>
                                        {t("chat.files")}
                                    </span>
                                    {files.length > 0 && (
                                        <span className="text-xs tabular-nums text-muted-foreground">{files.length}</span>
                                    )}
                                </button>
                            </div>
                        )}
                    </div>

                    {/* 4. Tìm kiếm trong đoạn chat */}
                    <div>
                        <button
                            type="button"
                            onClick={() => setSearchOpen((prev) => !prev)}
                            aria-expanded={searchOpen}
                            className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-[13.5px] font-semibold text-foreground transition-colors hover:bg-muted/70"
                        >
                            <span>{t("chat.searchInChat")}</span>
                            <ChevronDown
                                className={`h-4 w-4 text-muted-foreground transition-transform duration-150 ${
                                    searchOpen ? 'rotate-180' : ''
                                }`}
                                aria-hidden="true"
                            />
                        </button>
                        {searchOpen && (
                            <div className="space-y-2 px-3 pb-3 pt-1">
                                <div className="relative">
                                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                                    <Input
                                        value={searchQuery}
                                        onChange={(e) => onSearchChange?.(e.target.value)}
                                        placeholder={t("chat.searchKeyword")}
                                        aria-label={t("chat.searchInChat")}
                                        className="h-9 rounded-full border-transparent bg-muted/70 pl-8 pr-8 text-xs shadow-none focus-visible:border-primary focus-visible:bg-card"
                                    />
                                    {searchQuery && (
                                        <button
                                            type="button"
                                            onClick={() => onSearchChange?.('')}
                                            aria-label={t('chat.clearSearch')}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                        >
                                            <X className="h-3.5 w-3.5" />
                                        </button>
                                    )}
                                </div>
                                {needle && (
                                    <div className="space-y-1.5 pt-1">
                                        {matchedMessages.length === 0 ? (
                                            <p className="px-1 text-xs text-muted-foreground">{t("chat.searchNoMatch")}</p>
                                        ) : (
                                            matchedMessages.map((msg) => (
                                                <div
                                                    key={msg.id}
                                                    className="rounded-lg border border-border bg-background p-2.5 text-xs"
                                                >
                                                    <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                                                        <span className="truncate font-semibold text-foreground">
                                                            {msg.isMe ? t("chat.you") : displayName}
                                                        </span>
                                                        <span className="shrink-0 tabular-nums">
                                                            {format(new Date(msg.timestamp), 'HH:mm dd/MM')}
                                                        </span>
                                                    </div>
                                                    <p className="mt-1 line-clamp-2 text-foreground/90">{msg.content}</p>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </ScrollArea>
        </aside>
    );
};

export default MessageInfoPanel;
