import React from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Info, ChevronLeft, Menu } from 'lucide-react';
import CallButton from './CallButton';
import MobileCallMenu from './MobileCallMenu';
import { useLanguage } from '@/contexts/LanguageContext';

interface ChatHeaderProps {
    name: string;
    avatar?: string;
    isOnline: boolean;
    lastSeen?: string;
    contactId: string;
    infoActive?: boolean;
    onInfoClick?: () => void;
    onBackClick?: () => void;
    onMenuClick?: () => void;
}

const ChatHeader: React.FC<ChatHeaderProps> = ({
    name,
    avatar,
    isOnline,
    lastSeen,
    contactId,
    infoActive = false,
    onInfoClick,
    onBackClick,
    onMenuClick
}) => {
    const { t } = useLanguage();
    return (
        <div className="flex items-center justify-between border-b border-border bg-card px-4 py-3">
            <div className="flex min-w-0 items-center">
                {onBackClick && (
                    <Button
                        variant="ghost"
                        size="icon"
                        className="mr-1.5 h-9 w-9 shrink-0 rounded-full md:hidden"
                        onClick={onBackClick}
                        aria-label={t('chat.back')}
                    >
                        <ChevronLeft className="h-5 w-5" />
                    </Button>
                )}

                <div className="relative mr-3 shrink-0">
                    <Avatar className="h-10 w-10">
                        <AvatarImage src={avatar} />
                        <AvatarFallback className="bg-primary-50 text-xs font-semibold text-primary-text">
                            {name.slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                    </Avatar>
                    {isOnline && (
                        <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-card bg-success" />
                    )}
                </div>
                <div className="min-w-0">
                    <h2 className="truncate font-display text-[15px] font-bold leading-tight text-foreground">{name}</h2>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {isOnline ? t('presence.online') : lastSeen && lastSeen !== 'Offline' ? lastSeen : t('presence.offline')}
                    </p>
                </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
                <div className="hidden items-center gap-1 sm:flex">
                    <CallButton
                        contactId={contactId}
                        contactName={name}
                        contactAvatar={avatar}
                        type="audio"
                    />
                    <CallButton
                        contactId={contactId}
                        contactName={name}
                        contactAvatar={avatar}
                        type="video"
                    />
                </div>

                <Button
                    variant="ghost"
                    size="icon"
                    className={`h-9 w-9 rounded-full [&_svg]:size-5 ${
                        infoActive
                            ? 'bg-primary-50 text-primary-text hover:bg-primary-100'
                            : 'text-primary-text hover:bg-primary-50'
                    }`}
                    onClick={onInfoClick}
                    aria-label={t('chat.info')}
                    aria-pressed={infoActive}
                >
                    <Info className="h-5 w-5" />
                </Button>

                <div className="sm:hidden">
                    <MobileCallMenu
                        contactId={contactId}
                        contactName={name}
                        contactAvatar={avatar}
                    />
                </div>

                {onMenuClick && (
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9 rounded-full sm:hidden"
                        onClick={onMenuClick}
                        aria-label={t('chat.openList')}
                    >
                        <Menu className="h-5 w-5 text-primary-text" />
                    </Button>
                )}
            </div>
        </div>
    );
};

export default ChatHeader;