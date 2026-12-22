import { useLanguage } from '@/contexts/LanguageContext';
import React, { useState, useEffect } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Search, SquarePen, X } from 'lucide-react';
import { format } from 'date-fns';
import MessagePreview from './MessagePreview';
import { Conversation } from './MessageContext';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import FreelancerSelectionModal from './FreelancerSelectionModal';
import AdminSelectionModal from './AdminSelectionModal';
import { useMessages } from './MessageContext';
import {
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger
} from "@/components/ui/tabs";
import { debugLog } from '@/lib/debugLog';

interface ConversationListProps {
    conversations: Conversation[];
    activeConversationId: string;
    onSelectConversation: (id: string) => void;
    onNewConversation?: () => void;
}

const ConversationList: React.FC<ConversationListProps> = ({
    conversations,
    activeConversationId,
    onSelectConversation,
}) => {
    const { t } = useLanguage();
    const [searchQuery, setSearchQuery] = useState('');
    const [filterTab, setFilterTab] = useState<'all' | 'unread'>('all');
    const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
    const [isMultiTabModalOpen, setIsMultiTabModalOpen] = useState(false);
    const [currentUserId, setCurrentUserId] = useState<string>('');
    const [isClient, setIsClient] = useState(false);
    const [isFreelancer, setIsFreelancer] = useState(false);
    const [isAdmin, setIsAdmin] = useState(false);
    const navigate = useNavigate();

    // Get user info from localStorage
    useEffect(() => {
        const userInfoStr = localStorage.getItem('userInfo');
        if (userInfoStr) {
            try {
                const userInfo = JSON.parse(userInfoStr);
                setCurrentUserId(userInfo.userId);

                // Set user roles - properly check for roles
                const hasAdminRole = userInfo.isAdmin || userInfo.role === 'ADMIN';
                const hasFreelancerRole = userInfo.freelancerId || userInfo.role === 'FREELANCER';

                setIsAdmin(hasAdminRole);
                setIsFreelancer(hasFreelancerRole && !hasAdminRole);
                setIsClient(!hasFreelancerRole && !hasAdminRole);

                debugLog('User roles:', {
                    isAdmin: hasAdminRole,
                    isFreelancer: hasFreelancerRole && !hasAdminRole,
                    isClient: !hasFreelancerRole && !hasAdminRole
                });
            } catch (e) {
                console.error('Error parsing userInfo:', e);
            }
        }
    }, []);
    const { markAsRead } = useMessages();
    const handleConversationClick = (conversationId: string) => {
        onSelectConversation(conversationId);
        markAsRead(conversationId);
        navigate(`/messaging?contactId=${conversationId}`, { replace: true });
    };

    const unreadTotal = conversations.filter((c) => c.unread > 0).length;
    const filteredConversations = conversations.filter((conversation) => {
        const matchesQuery = conversation.name.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesTab = filterTab === 'all' || conversation.unread > 0;
        return matchesQuery && matchesTab;
    });

    const openNewChat = () => {
        if (isFreelancer) {
            setIsAdminModalOpen(true);
        } else if (isClient) {
            setIsMultiTabModalOpen(true);
        }
    };

    const hasConversations = filteredConversations.length > 0;

    const clearSearch = () => {
        setSearchQuery('');
    };

    // Multi-tab modal component
    const ClientChatModal = () => {
        return (
            <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
                onClick={() => setIsMultiTabModalOpen(false)}>
                <div className="bg-background rounded-lg shadow-lg w-full max-w-lg overflow-hidden"
                    onClick={(e) => e.stopPropagation()}>
                    <Tabs defaultValue="freelancers" className="w-full">
                        <div className="px-4 pt-4 pb-2">
                            <h3 className="text-lg font-semibold mb-3">{t('chat.startNew')}</h3>
                            <TabsList className="grid grid-cols-2 w-full">
                                <TabsTrigger value="freelancers">{t('chat.tabFreelancers')}</TabsTrigger>
                                <TabsTrigger value="admins">{t('chat.tabAdmins')}</TabsTrigger>
                            </TabsList>
                        </div>

                        <TabsContent value="freelancers" className="p-4 pt-2">
                            <FreelancerSelectionModal
                                isOpen={true}
                                onClose={() => setIsMultiTabModalOpen(false)}
                                clientId={currentUserId}
                                embedded={true}
                            />
                        </TabsContent>

                        <TabsContent value="admins" className="p-4 pt-2">
                            <AdminSelectionModal
                                isOpen={true}
                                onClose={() => setIsMultiTabModalOpen(false)}
                                embedded={true}
                            />
                        </TabsContent>

                        <div className="border-t p-3 flex justify-end">
                            <Button variant="outline" onClick={() => setIsMultiTabModalOpen(false)}>
                                {t('chat.close')}
                            </Button>
                        </div>
                    </Tabs>
                </div>
            </div>
        );
    };
    debugLog('Type of activeConversationId:', typeof activeConversationId);
    debugLog('Type of conversation.id:', typeof conversations[0]?.id);
    return (
        <div className="flex h-full min-w-0 flex-col overflow-hidden bg-card">
            <div className="min-w-0 space-y-3 p-4 pb-2">
                <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-xl font-bold tracking-tight text-foreground">
                        {t('chat.listTitle')}
                    </h2>
                    {!isAdmin && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={openNewChat}
                            title={isFreelancer ? t('chat.supportAdmin') : t('chat.newMessage')}
                            aria-label={isFreelancer ? t('chat.supportAdmin') : t('chat.newMessage')}
                            className="h-9 w-9 rounded-full bg-muted/70 text-foreground hover:bg-primary-50 hover:text-primary-text"
                        >
                            <SquarePen className="h-[18px] w-[18px]" aria-hidden="true" />
                        </Button>
                    )}
                </div>

                <div className="relative">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        placeholder={t('chat.searchPlaceholder')}
                        aria-label={t('chat.searchPlaceholder')}
                        className="h-10 rounded-full border-transparent bg-muted/70 pl-10 pr-9 text-sm shadow-none focus-visible:border-primary focus-visible:bg-card"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                    {searchQuery && (
                        <button
                            type="button"
                            aria-label={t('chat.clearSearch')}
                            onClick={clearSearch}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    )}
                </div>

                {/* Messenger-style filter pills */}
                <div className="flex items-center gap-1.5 pt-0.5" role="tablist" aria-label={t('chat.listTitle')}>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={filterTab === 'all'}
                        onClick={() => setFilterTab('all')}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                            filterTab === 'all'
                                ? 'bg-primary-50 text-primary-text'
                                : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
                        }`}
                    >
                        {t('nav.all')}
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={filterTab === 'unread'}
                        onClick={() => setFilterTab('unread')}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                            filterTab === 'unread'
                                ? 'bg-primary-50 text-primary-text'
                                : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
                        }`}
                    >
                        {t('nav.unread')}
                        {unreadTotal > 0 && (
                            <span className="rounded-full bg-primary px-1.5 py-0.2 text-[10px] font-bold tabular-nums text-primary-foreground">
                                {unreadTotal}
                            </span>
                        )}
                    </button>
                </div>
            </div>

            <ScrollArea className="min-h-0 min-w-0 flex-1">
                {!hasConversations ? (
                    <div className="flex h-36 flex-col items-center justify-center p-4">
                        <p className="text-center text-sm text-muted-foreground">
                            {searchQuery
                                ? t('chat.noResults')
                                : filterTab === 'unread'
                                  ? t('chat.noUnread')
                                  : t('chat.noConversations')}
                        </p>
                        {(searchQuery || filterTab === 'unread') && (
                            <Button
                                variant="ghost"
                                className="mt-2 h-auto px-3 py-1.5 text-xs text-primary-text"
                                onClick={() => {
                                    clearSearch();
                                    setFilterTab('all');
                                }}
                            >
                                {t('chat.clearSearch')}
                            </Button>
                        )}
                    </div>
                ) : (
                    <div className="min-w-0 space-y-0.5 px-2 pb-3 pt-1">
                        {filteredConversations.map((conversation) => {
                            const isSelected = String(activeConversationId) === String(conversation.id);
                            const hasUnread = conversation.unread > 0;
                            return (
                                <div
                                    key={conversation.id}
                                    role="button"
                                    tabIndex={0}
                                    aria-current={isSelected ? 'true' : undefined}
                                    onClick={() => handleConversationClick(String(conversation.id))}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' || e.key === ' ') {
                                            e.preventDefault();
                                            handleConversationClick(String(conversation.id));
                                        }
                                    }}
                                    className={`flex w-full min-w-0 cursor-pointer items-center gap-3 overflow-hidden rounded-xl px-2.5 py-2.5 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 ${
                                        isSelected
                                            ? 'bg-primary-50/90 dark:bg-primary/15'
                                            : 'hover:bg-muted/70'
                                    }`}
                                >
                                    <div className="relative shrink-0">
                                        <Avatar className="h-12 w-12">
                                            <AvatarImage src={conversation.avatar} />
                                            <AvatarFallback className="bg-primary-50 text-xs font-semibold text-primary-text">
                                                {conversation.name.slice(0, 2).toUpperCase()}
                                            </AvatarFallback>
                                        </Avatar>
                                        {conversation.isOnline && (
                                            <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-card bg-success" />
                                        )}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex min-w-0 items-baseline justify-between gap-2">
                                            <h3
                                                className={`min-w-0 flex-1 truncate text-[14.5px] ${
                                                    hasUnread || isSelected ? 'font-semibold text-foreground' : 'font-medium text-foreground'
                                                }`}
                                            >
                                                {conversation.name}
                                            </h3>
                                            <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                                                {format(new Date(conversation.timestamp), 'HH:mm')}
                                            </span>
                                        </div>
                                        <div className="mt-0.5 flex items-center justify-between gap-2">
                                            <p
                                                className={`min-w-0 flex-1 truncate text-[13px] ${
                                                    hasUnread ? 'font-semibold text-foreground' : 'text-muted-foreground'
                                                }`}
                                            >
                                                <MessagePreview
                                                    content={conversation.lastMessage || t('chat.noMessages')}
                                                    timestamp={conversation.timestamp}
                                                    contactId={conversation.id}
                                                    isMe={conversation.lastMessageIsMe}
                                                    active={isSelected}
                                                />
                                            </p>
                                            {hasUnread && (
                                                <span
                                                    className="h-2.5 w-2.5 shrink-0 rounded-full bg-primary"
                                                    aria-label={t("chat.unreadCount").replace("{count}", String(conversation.unread))}
                                                />
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </ScrollArea>

            {/* Regular AdminSelectionModal for Freelancers */}
            {isFreelancer && (
                <AdminSelectionModal
                    isOpen={isAdminModalOpen}
                    onClose={() => setIsAdminModalOpen(false)}
                />
            )}

            {/* Multi-tab modal for clients */}
            {isMultiTabModalOpen && <ClientChatModal />}
        </div>
    );
};

export default ConversationList;
