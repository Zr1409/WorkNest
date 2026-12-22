import { useLanguage } from '@/contexts/LanguageContext';
import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { MessageSquare, Menu } from 'lucide-react';
import { MessageProvider, useMessages, type Conversation } from './ChatComponents/MessageContext';
import { CallProvider, useCall } from './ChatComponents/CallContext';
import ConversationList from './ChatComponents/ConversationList';
import ChatHeader from './ChatComponents/ChatHeader';
import ChatContent from './ChatComponents/ChatContent';
import ChatInput from './ChatComponents/ChatInput';
import EmptyState from './ChatComponents/EmptyState';
import MessageInfoPanel from './ChatComponents/MessageInfoPanel';
import ConnectionStatus from './ChatComponents/ConnectionStatus';
import MobileDrawer from './ChatComponents/MobileDrawer';
import VideoCallDialog from './ChatComponents/VideoCallDialog';
import {
    DEFAULT_PREFS,
    getThemeBubbleClass,
    loadConversationPrefs,
    saveConversationPrefs,
    type ConversationPrefs,
} from './ChatComponents/chatPrefs';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { debugLog } from '@/lib/debugLog';
import { tr } from '@/lib/i18n';



const MessagingContent = ({ contactId, navigate }) => {
    const { t } = useLanguage();
    const {
        conversations,
        activeConversationId,
        checkAndCreateConversation,
        messages,
        isConnected,
        setActiveConversationId,
        sendMessage,
        markAsRead
    } = useMessages();
    const {
        isInCall,
        isOutgoingCall,
        callStatus,
        callerInfo,
        localStream,
        remoteStream,
        isMuted,
        isVideoOff,
        isScreenSharing,
        startCall,
        acceptCall,
        rejectCall,
        endCall,
        toggleMute,
        toggleVideo,
        toggleScreenShare
    } = useCall();
    const [isLoadingConversation, setIsLoadingConversation] = useState(false);
    const [showInfoPanel, setShowInfoPanel] = useState(() => typeof window !== 'undefined' && window.innerWidth >= 1280);
    const [messageSearch, setMessageSearch] = useState('');
    const [chatPrefs, setChatPrefs] = useState<ConversationPrefs>(DEFAULT_PREFS);
    const [isMobile, setIsMobile] = useState(false);
    const [isTablet, setIsTablet] = useState(false);
    const [isInitialLoadDone, setIsInitialLoadDone] = useState(false);

    // Thêm state riêng để lưu trữ activeConversation
    const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
    useEffect(() => {
        if (contactId) {
            setActiveConversationId(contactId);
        }
    }, [contactId, setActiveConversationId]);


    // useEffect riêng để xác định activeConversation từ activeConversationId và conversations
    useEffect(() => {
        if (activeConversationId && conversations.length > 0) {
            // Sử dụng so sánh bằng string để tránh vấn đề kiểu dữ liệu
            const conversation = conversations.find(
                conv => String(conv.id) === String(activeConversationId)
            );

            if (conversation) {
                debugLog('Found matching conversation:', conversation.id, conversation.name);
                setActiveConversation(conversation);
            } else {
                debugLog('No matching conversation found for ID:', activeConversationId,
                    'in', conversations.length, 'conversations');
                setActiveConversation(null);
            }
        } else {
            setActiveConversation(null);
        }
    }, [activeConversationId, conversations]);

    // Chỉ gọi khi contactId thay đổi hoặc lần đầu tiên
    const conversationCount = conversations.length;
    useEffect(() => {
        if (contactId && !isInitialLoadDone && conversationCount > 0) {
            debugLog('Focusing on conversation with contactId:', contactId);
            setIsLoadingConversation(true);

            checkAndCreateConversation(contactId)
                .then(() => {
                    debugLog("Conversation checked/created successfully");
                    setIsInitialLoadDone(true);

                    if (activeConversationId) {
                        markAsRead(activeConversationId);
                    }
                })
                .finally(() => {
                    setIsLoadingConversation(false);
                });
        }
    }, [contactId, checkAndCreateConversation, markAsRead, isInitialLoadDone, activeConversationId, conversationCount]);

    // State for mobile drawers
    const [showConversationDrawer, setShowConversationDrawer] = useState(false);
    const [showInfoDrawer, setShowInfoDrawer] = useState(false);

    // Check viewport dimensions on initial load and resize
    const checkViewportSize = useCallback(() => {
        const mobile = window.innerWidth < 768;
        const tablet = window.innerWidth >= 768 && window.innerWidth < 1024;

        setIsMobile(mobile);
        setIsTablet(tablet);

        // On desktop, we always show the conversation list in the layout
        // (not as a drawer)
        if (!mobile) {
            setShowConversationDrawer(false);
        }
    }, []);

    useEffect(() => {
        const handleSelectConversation = (event: CustomEvent<{ conversationId?: string }>) => {
            const { conversationId } = event.detail;
            if (conversationId) {
                setActiveConversationId(conversationId);
                navigate(`/messaging?contactId=${conversationId}`, { replace: true });
            }
        };

        window.addEventListener('select-conversation', handleSelectConversation as EventListener);

        return () => {
            window.removeEventListener('select-conversation', handleSelectConversation as EventListener);
        };
    }, [setActiveConversationId, navigate]);

    useEffect(() => {
        checkViewportSize();
        const handleResize = () => {
            checkViewportSize();
        };
        window.addEventListener('resize', handleResize);
        return () => {
            window.removeEventListener('resize', handleResize);
        };
    }, [checkViewportSize]);

    const toggleConversationDrawer = () => {
        setShowConversationDrawer(prev => !prev);
        if (!showConversationDrawer && showInfoDrawer) {
            setShowInfoDrawer(false);
        }
    };

    const toggleInfoPanel = () => {
        if (isMobile || isTablet) {
            setShowInfoDrawer(prev => !prev);
            if (!showInfoDrawer && showConversationDrawer) {
                setShowConversationDrawer(false);
            }
        } else {
            setShowInfoPanel(prev => !prev);
        }
    };

    const handleSelectConversation = (id) => {
        setActiveConversationId(id);
        setMessageSearch('');
        navigate(`/messaging?contactId=${id}`, { replace: true });
        markAsRead(id);

        if (isMobile) {
            setShowConversationDrawer(false);
        }
        if (showInfoPanel && isTablet) {
            setShowInfoPanel(false);
        }
    };

    const handleSendMessage = (content) => {
        if (!isConnected) {
            alert(t('chat.sendFailed'));
            return;
        }
        sendMessage(content);
    };

    const handleEndCall = () => {
        endCall();
    };

    // Mark messages as read & load per-conversation preferences khi active conversation thay đổi
    useEffect(() => {
        if (activeConversationId) {
            markAsRead(activeConversationId);
            setChatPrefs(loadConversationPrefs(String(activeConversationId)));
        } else {
            setChatPrefs(DEFAULT_PREFS);
        }
    }, [activeConversationId, markAsRead]);

    const handleUpdatePrefs = useCallback(
        (patch: Partial<ConversationPrefs>) => {
            if (!activeConversationId) return;
            setChatPrefs((prev) => {
                const next = { ...prev, ...patch };
                saveConversationPrefs(String(activeConversationId), next);
                return next;
            });
        },
        [activeConversationId]
    );

    const handleTogglePin = useCallback(
        (messageId: string) => {
            if (!activeConversationId) return;
            setChatPrefs((prev) => {
                const exists = prev.pinnedIds.includes(messageId);
                const pinnedIds = exists
                    ? prev.pinnedIds.filter((id) => id !== messageId)
                    : [...prev.pinnedIds, messageId];
                const next = { ...prev, pinnedIds };
                saveConversationPrefs(String(activeConversationId), next);
                return next;
            });
        },
        [activeConversationId]
    );

    const activeDisplayName = activeConversation
        ? chatPrefs.nickname.trim() || activeConversation.name
        : '';
    const activeBubbleClass = getThemeBubbleClass(chatPrefs.theme);

    // Để debug
    debugLog('RENDER - activeConversationId:', activeConversationId);
    debugLog('RENDER - activeConversation:', activeConversation);
    debugLog('RENDER - conversations count:', conversations.length);

    return (
        <div className="flex h-dvh w-full flex-col overflow-hidden bg-background md:p-3">
            <h1 className="sr-only">{tr("nav.messages")}</h1>

            {/* Mobile top bar when no conversation is active */}
            {!activeConversation && (
                <div className="flex items-center justify-between border-b border-border bg-card px-3 py-2 md:hidden">
                    <span className="font-display text-base font-bold text-foreground">{t('chat.listTitle')}</span>
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={toggleConversationDrawer}
                        aria-label={t('chat.openList')}
                    >
                        <Menu className="h-5 w-5" />
                    </Button>
                </div>
            )}

            <div className="flex min-h-0 flex-1 gap-3 overflow-hidden">
                {/* Left Column: Conversation List */}
                {!isMobile && (
                    <div className="flex h-full w-[300px] shrink-0 flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-card lg:w-[320px] xl:w-[340px]">
                        <ConversationList
                            conversations={conversations}
                            activeConversationId={activeConversationId}
                            onSelectConversation={handleSelectConversation}
                        />
                    </div>
                )}

                {/* Center Column: Active Chat */}
                <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden bg-card md:rounded-2xl md:border md:border-border md:shadow-card">
                    {isLoadingConversation ? (
                        <div className="flex flex-1 items-center justify-center">
                            <div className="h-10 w-10 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                        </div>
                    ) : activeConversation ? (
                        <>
                            <ChatHeader
                                name={activeDisplayName}
                                avatar={activeConversation.avatar}
                                isOnline={activeConversation.isOnline}
                                lastSeen={activeConversation.lastSeen}
                                contactId={activeConversation.id}
                                infoActive={showInfoPanel || showInfoDrawer}
                                onInfoClick={toggleInfoPanel}
                                onBackClick={isMobile ? toggleConversationDrawer : undefined}
                            />
                            <div className="min-h-0 flex-1 overflow-hidden">
                                <ChatContent
                                    messages={messages}
                                    onCallBack={isConnected && !isInCall && String(activeConversation.id) === activeConversationId
                                        ? (video) => startCall(activeConversationId, activeDisplayName, activeConversation.avatar, {
                                            enableAudio: true, enableVideo: video,
                                        })
                                        : undefined}
                                    searchQuery={messageSearch}
                                    onClearSearch={() => setMessageSearch('')}
                                    bubbleClass={activeBubbleClass}
                                    pinnedIds={chatPrefs.pinnedIds}
                                    onTogglePin={handleTogglePin}
                                />
                            </div>
                            <ChatInput
                                onSendMessage={handleSendMessage}
                                recipientId={activeConversation.id}
                                quickEmoji={chatPrefs.quickEmoji}
                            />
                        </>
                    ) : (
                        <EmptyState
                            title={t('chat.pickTitle')}
                            description={t('chat.pickDesc')}
                            icon={<MessageSquare className="h-10 w-10 text-primary md:h-12 md:w-12" />}
                        />
                    )}
                </div>

                {/* Right Column: Contact & Chat Info Panel */}
                {showInfoPanel && !isMobile && !isTablet && activeConversation && (
                    <div className="hidden h-full shrink-0 overflow-hidden rounded-2xl border border-border bg-card shadow-card lg:flex lg:w-[290px] xl:w-[320px]">
                        <MessageInfoPanel
                            key={activeConversation.id}
                            contact={{
                                id: activeConversation.id,
                                name: activeConversation.name,
                                avatar: activeConversation.avatar,
                                isOnline: activeConversation.isOnline,
                            }}
                            messages={messages}
                            isConnected={isConnected}
                            searchQuery={messageSearch}
                            onSearchChange={setMessageSearch}
                            prefs={chatPrefs}
                            onUpdatePrefs={handleUpdatePrefs}
                            onTogglePin={handleTogglePin}
                            onClose={toggleInfoPanel}
                        />
                    </div>
                )}
            </div>

            {isMobile && (
                <MobileDrawer
                    isOpen={showConversationDrawer}
                    onClose={() => setShowConversationDrawer(false)}
                    position="left"
                    title={t('chat.listTitle')}
                >
                    <ConversationList
                        conversations={conversations}
                        activeConversationId={activeConversationId}
                        onSelectConversation={handleSelectConversation}
                        onNewConversation={() => {
                            setShowConversationDrawer(false);
                        }}
                    />
                </MobileDrawer>
            )}

            {(isMobile || isTablet) && activeConversation && (
                <MobileDrawer
                    isOpen={showInfoDrawer}
                    onClose={() => setShowInfoDrawer(false)}
                    position="right"
                    title={activeDisplayName}
                >
                    <MessageInfoPanel
                        key={activeConversation.id}
                        contact={{
                            id: activeConversation.id,
                            name: activeConversation.name,
                            avatar: activeConversation.avatar,
                            isOnline: activeConversation.isOnline,
                        }}
                        messages={messages}
                        isConnected={isConnected}
                        searchQuery={messageSearch}
                        onSearchChange={setMessageSearch}
                        prefs={chatPrefs}
                        onUpdatePrefs={handleUpdatePrefs}
                        onTogglePin={handleTogglePin}
                        onClose={() => setShowInfoDrawer(false)}
                    />
                </MobileDrawer>
            )}

            {isInCall && callerInfo && (
                <VideoCallDialog
                    open={isInCall}
                    isOutgoing={isOutgoingCall}
                    contactName={callerInfo.name}
                    contactAvatar={callerInfo.avatar}
                    localStream={localStream}
                    remoteStream={remoteStream}
                    callStatus={callStatus === 'idle' ? 'ended' : callStatus}
                    onClose={handleEndCall}
                    onAccept={acceptCall}
                    onReject={rejectCall}
                    onToggleMute={toggleMute}
                    onToggleVideo={toggleVideo}
                    onToggleScreenShare={toggleScreenShare}
                    isMuted={isMuted}
                    isVideoOff={isVideoOff}
                    isScreenSharing={isScreenSharing}
                />
            )}
            <ConnectionStatus />
        </div>
    );
};
const MessagingPage = () => {
    const userInfoStr = localStorage.getItem('userInfo');
    const userId = userInfoStr ? JSON.parse(userInfoStr).userId || '' : '';
    const [searchParams] = useSearchParams();
    const contactId = searchParams.get('contactId') || '';
    const navigate = useNavigate();

    debugLog('MessagingPage loaded with contactId:', contactId);

    return (
        <MessageProvider initialContactId={contactId}>
            <CallProvider userId={userId}>
                <MessagingContent
                    contactId={contactId}
                    navigate={navigate}
                />
            </CallProvider>
        </MessageProvider>
    );
};


export default MessagingPage;
