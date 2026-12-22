import { callSummary, matchesLastMessage, type CallSummary } from '@/lib/callHistory';
import { useLanguage } from '@/contexts/LanguageContext';
import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { v4 as uuidv4 } from 'uuid';
import websocketService, { WebSocketCallbacks } from './websocketService';
import type { MessageResponse, ReadMessageRequest, UserStatusUpdate } from './websocketService';
import chatApiService from './chatApiService';
import userService from '@/api/userService';
import { useAuth } from '@/contexts/AuthContext';
import { debugLog } from '@/lib/debugLog';
import { tr } from '@/lib/i18n';

export interface Message {
    id: string;
    conversationId: string;
    content: string;
    call?: CallSummary;
    timestamp: Date;
    isMe: boolean;
    isRead: boolean;
    senderId: string;
    senderName?: string;
    senderAvatar?: string;
}

export interface Conversation {
    id: string;
    name: string;
    avatar?: string;
    lastMessage: string;
    lastMessageIsMe?: boolean;
    timestamp: Date;
    unread: number;
    isOnline: boolean;
    lastSeen?: string;
}

interface MessageContextType {
    conversations: Conversation[];
    activeConversationId: string;
    messages: Message[];
    isConnected: boolean;
    reconnecting: boolean;
    setActiveConversationId: (id: string) => void;
    sendMessage: (content: string) => void;
    createNewConversation: (name: string) => string;
    markAsRead: (conversationId: string) => void;
    checkAndCreateConversation: (contactId: string) => Promise<void>;
}

const MessageContext = createContext<MessageContextType>({} as MessageContextType);

interface MessageProviderProps {
    children: ReactNode;
    initialContactId?: string;
}

export const MessageProvider: React.FC<MessageProviderProps> = ({ children, initialContactId = '' }) => {
    const [conversations, setConversations] = useState<Conversation[]>([]);
    const [activeConversationId, setActiveIdRaw] = useState<string>(String(initialContactId));
    // API trả id dạng số còn URL là chuỗi: luôn lưu chuỗi, tránh 10 ↔ "10" làm các effect tải/đánh dấu đã đọc chạy lặp
    const setActiveConversationId = useCallback((id: string | number) => setActiveIdRaw(String(id ?? '')), []);
    const [allMessages, setAllMessages] = useState<Record<string, Message[]>>({});
    const [isConnected, setIsConnected] = useState<boolean>(true);
    const [reconnecting, setReconnecting] = useState<boolean>(false);
    const { userInfo } = useAuth();
    const userId = userInfo?.userId ? String(userInfo.userId) : '';
    const { t, language } = useLanguage();
    const messages = React.useMemo<Message[]>(() => (allMessages[activeConversationId] ?? []).map(msg => {
        const call = callSummary(msg.content, t, msg.isMe ? undefined : language);
        if (!call) return msg;
        return { ...msg, call, content: call.text };
    }), [allMessages, activeConversationId, t, language]);
    const previews = React.useMemo(() => conversations.map(conv => {
        const history = allMessages[conv.id];
        const last = history?.[history.length - 1];
        return last && matchesLastMessage(conv.lastMessage, conv.timestamp, last)
            ? { ...conv, lastMessageIsMe: last.isMe }
            : conv;
    }), [conversations, allMessages]);
    
    const createNewConversation = useCallback((name: string, specificId?: string): string => {
        const newId = specificId || uuidv4();
        setConversations(prev => {
            const exists = prev.some(conv => String(conv.id) === newId);
            if (exists) return prev;

            const newConversation: Conversation = {
                id: newId,
                name,
                lastMessage: tr('chat.noMessages'),
                timestamp: new Date(),
                unread: 0,
                isOnline: false,
                avatar: '',
            };

            return [newConversation, ...prev];
        });
        return newId;
    }, []);

    const markAsRead = useCallback((conversationId: string) => {
        if (!userId || !conversationId) return;

        // Mark messages as read locally
        setAllMessages(prev => {
            if (!prev[conversationId]) return prev;

            return {
                ...prev,
                [conversationId]: prev[conversationId].map(msg => ({
                    ...msg,
                    isRead: true,
                })),
            };
        });

        // Update conversation unread count
        setConversations(prev =>
            prev.map(conv =>
                conv.id === conversationId
                    ? {
                        ...conv,
                        unread: 0,
                    }
                    : conv
            )
        );

        websocketService.markAsRead(conversationId);

        chatApiService.markMessagesAsRead({
            receiverId: userId,
            senderId: conversationId
        });
    }, [userId]);
    const checkAndCreateConversation = useCallback(async (contactId: string) => {
        if (!userId || !contactId) return;

        debugLog("Checking for conversation with contactId:", contactId);

        // Tìm cuộc trò chuyện hiện tại
        const existingConversation = conversations.find(conv =>
            String(conv.id) === String(contactId)
        );

        if (existingConversation) {
            debugLog("Found existing conversation, activating:", existingConversation);
            // The activeConversationId effect loads this thread once.
            setActiveConversationId(contactId);
        } else {
            debugLog("No existing conversation found, creating new one");
            try {
                const userResponse = await userService.getUserById(Number(contactId));

                if (userResponse && userResponse.data) {
                    const userData = userResponse.data;
                    const displayName = userData.firstName && userData.lastName
                        ? `${userData.lastName} ${userData.firstName}`
                        : userData.title || `User ${contactId}`;
                    const avatar = userData.image || '';

                    debugLog("Creating conversation with name:", displayName);
                    const newId = createNewConversation(displayName, contactId);

                    // Cập nhật avatar
                    setConversations(prev =>
                        prev.map(conv =>
                            conv.id === contactId
                                ? { ...conv, avatar }
                                : conv
                        )
                    );

                    // Đặt active conversation sau khi tạo
                    setActiveConversationId(newId);
                } else {
                    debugLog("User data not found, creating with default info");
                    const newId = createNewConversation(`User ${contactId}`, contactId);
                    setActiveConversationId(newId);
                }
            } catch (error) {
                console.error("Error fetching user info:", error);
                const newId = createNewConversation(`User ${contactId}`, contactId);
                setActiveConversationId(newId);
            }
        }
    }, [userId, conversations, createNewConversation, setActiveConversationId]);

    useEffect(() => {
        if (!initialContactId && conversations.length > 0) return;

        const existingConversation = conversations.find(
            conv => String(conv.id) === String(initialContactId)
        );

        if (existingConversation) {
            debugLog('Setting active conversation from provider:', initialContactId);
            setActiveConversationId(initialContactId);
        } else {
            debugLog('Conversation not found in list, will attempt to create:', initialContactId);
            void checkAndCreateConversation(initialContactId);
        }
    }, [initialContactId, conversations, checkAndCreateConversation, setActiveConversationId]);

    // Mark messages as read

    // Load conversation list from API
    const loadConversations = useCallback(async () => {
        if (!userId) return [];

        try {
            const conversationsData = await chatApiService.getConversations(userId);

            // Map API data to our Conversation interface
            const mappedConversations: Conversation[] = conversationsData.map(conv => ({
                id: String(conv.userId),
                name: conv.name,
                avatar: conv.avatar,
                lastMessage: conv.lastMessage,
                timestamp: conv.timestamp,
                unread: conv.unreadCount,
                isOnline: conv.isOnline,
                lastSeen: conv.lastSeen || undefined
            }));

            setConversations(mappedConversations);
            return mappedConversations;

        } catch (error) {
            console.error('Failed to load conversations:', error);
            return [];
        }
    }, [userId]);

    const handleIncomingMessage = useCallback((message: MessageResponse) => {
        // Lịch sử cuộc gọi được máy chủ gửi cho cả hai người, kể cả người gọi.
        const isMe = String(message.senderId) === userId;
        const contactId = String(isMe ? message.receiverId : message.senderId);
        const active = activeConversationId === contactId;
        const newMessage: Message = {
            id: String(message.id || uuidv4()),
            conversationId: contactId,
            content: message.content,
            timestamp: new Date(message.timestamp || Date.now()),
            isMe,
            isRead: isMe ? !!message.isRead : active,
            senderId: String(message.senderId),
            senderName: message.senderName,
            senderAvatar: message.senderAvatar
        };
        setAllMessages(prev => {
            const current = prev[contactId] ?? [];
            if (current.some(row => row.id === newMessage.id)) return prev;
            return { ...prev, [contactId]: [...current, newMessage] };
        });

        if (isMe && !active) {
            // A second tab may not have this contact yet. Read its profile from the server.
            void loadConversations();
        } else {
            setConversations(prev => {
                const existing = prev.find(item => item.id === contactId);
                if (isMe && !existing) return prev;
                const updated: Conversation = {
                    id: contactId,
                    name: existing?.name ?? message.senderName,
                    avatar: existing?.avatar ?? (isMe ? undefined : message.senderAvatar),
                    lastMessage: message.content,
                    lastMessageIsMe: isMe,
                    timestamp: newMessage.timestamp,
                    unread: active ? 0 : (existing?.unread ?? 0) + 1,
                    isOnline: existing?.isOnline ?? true,
                    lastSeen: existing?.lastSeen,
                };
                return [updated, ...prev.filter(item => item.id !== contactId)];
            });
        }
        if (isMe) return;
        if (active) markAsRead(contactId);
        else showNewMessageNotification({ ...message, senderId: contactId });
    }, [activeConversationId, loadConversations, markAsRead, userId]);

    // Thêm hàm hiển thị thông báo tin nhắn mới
    const showNewMessageNotification = (message: MessageResponse) => {
        // Có thể thêm mã hiển thị thông báo ở đây (thông qua context API hoặc event)
        // Ví dụ: tạo một event để thông báo cho các component khác
        const newMessageEvent = new CustomEvent('new-message', { detail: message });
        window.dispatchEvent(newMessageEvent);
    };

    // Handle read receipts from WebSocket
    const handleReadReceipt = useCallback((receipt: ReadMessageRequest) => {
        // Update messages that were sent by the current user to the sender who read them
        setAllMessages(prev => {
            const conversationId = String(receipt.receiverId); // The other user read our messages.
            const conversationMessages = prev[conversationId];

            if (!conversationMessages) return prev;

            const updatedMessages = conversationMessages.map(msg => {
                if (msg.isMe && !msg.isRead) {
                    return { ...msg, isRead: true };
                }
                return msg;
            });

            return {
                ...prev,
                [conversationId]: updatedMessages
            };
        });
    }, []);

    // Handle user status updates from WebSocket
    const handleStatusUpdate = useCallback((status: UserStatusUpdate) => {
        setConversations(prev =>
            prev.map(conv => {
                if (conv.id === status.userId) {
                    return {
                        ...conv,
                        isOnline: status.isOnline,
                        lastSeen: status.isOnline ? undefined : 'Just now'
                    };
                }
                return conv;
            })
        );
    }, []);

    // Setup WebSocket connection when userId is available
    useEffect(() => {
        if (!userId) return;

        // Kiểm tra xem websocket đã kết nối chưa trước khi khởi tạo lại
        if (!websocketService.isConnected()) {
            debugLog('Initializing WebSocket connection for user', userId);
            const callbacks: WebSocketCallbacks = {
                onMessageReceived: (message: MessageResponse) => {
                    handleIncomingMessage(message);
                },
                onReadReceiptReceived: (receipt: ReadMessageRequest) => {
                    handleReadReceipt(receipt);
                },
                onStatusReceived: (status: UserStatusUpdate) => {
                    handleStatusUpdate(status);
                },
                onConnectionEstablished: () => {
                    setIsConnected(true);
                    setReconnecting(false);
                    loadConversations();
                },
                onConnectionLost: () => {
                    setIsConnected(false);
                    setReconnecting(true);
                }
            };
            websocketService.connect(userId, callbacks);
        } else {
            debugLog('WebSocket already connected, updating callbacks');
            // Chỉ cập nhật lại callbacks nếu WebSocket đã kết nối
            const callbacks: WebSocketCallbacks = {
                onMessageReceived: (message: MessageResponse) => {
                    handleIncomingMessage(message);
                },
                onReadReceiptReceived: (receipt: ReadMessageRequest) => {
                    handleReadReceipt(receipt);
                },
                onStatusReceived: (status: UserStatusUpdate) => {
                    handleStatusUpdate(status);
                },
                onConnectionEstablished: () => {
                    setIsConnected(true);
                    setReconnecting(false);
                    // Reload conversation list when reconnected
                    loadConversations();
                },
                onConnectionLost: () => {
                    setIsConnected(false);
                    setReconnecting(true);
                }
            };
            websocketService.updateCallbacks(callbacks);
        }

        // Load initial conversation list
        loadConversations();

        return () => {
            // websocketService.disconnect();
        };
    }, [userId, handleIncomingMessage, handleReadReceipt, handleStatusUpdate, loadConversations]);

    // Load message history when active conversation changes
    useEffect(() => {
        if (!userId || !activeConversationId) return;

        const loadMessages = async () => {
            try {
                const messagesData = await chatApiService.getMessages(userId, activeConversationId);

                // Map API data to our Message interface
                const mappedMessages: Message[] = messagesData.map(msg => ({
                    id: String(msg.id),
                    conversationId: activeConversationId,
                    content: msg.content,
                    timestamp: new Date(msg.timestamp),
                    isMe: String(msg.senderId) === userId, // API trả senderId dạng số
                    isRead: msg.isRead,
                    senderId: String(msg.senderId),
                    senderName: msg.senderName,
                    senderAvatar: msg.senderAvatar
                }));

                setAllMessages(prev => ({
                    ...prev,
                    [activeConversationId]: mappedMessages,
                }));

                // Mark messages as read automatically
                if (mappedMessages.some(msg => !msg.isRead && !msg.isMe)) {
                    markAsRead(activeConversationId);
                }
            } catch (error) {
                console.error('Failed to load messages:', error);
            }
        };

        loadMessages();
    }, [userId, activeConversationId, markAsRead]);


    const sendMessage = useCallback((content: string) => {
        if (!activeConversationId || !content.trim() || !isConnected || !userId) return;

        const tempId = uuidv4();
        const newMessage: Message = {
            id: tempId,
            conversationId: activeConversationId,
            content,
            timestamp: new Date(),
            isMe: true,
            isRead: false,
            senderId: userId,
        };

        // Add to UI immediately for responsiveness
        setAllMessages(prev => ({
            ...prev,
            [activeConversationId]: [...(prev[activeConversationId] || []), newMessage],
        }));

        // Update conversation list - sửa phần này
        setConversations(prev => {
            const existingConvIndex = prev.findIndex(c => c.id === activeConversationId);

            if (existingConvIndex >= 0) {
                const updatedConversations = [...prev];
                updatedConversations[existingConvIndex] = {
                    ...updatedConversations[existingConvIndex],
                    lastMessage: content,
                    lastMessageIsMe: true,
                    timestamp: newMessage.timestamp,
                };

                // Move this conversation to the top
                const [updatedConv] = updatedConversations.splice(existingConvIndex, 1);
                return [updatedConv, ...updatedConversations];
            }

            return prev;
        });

        // Send via WebSocket
        websocketService.sendMessage(activeConversationId, content);
    }, [activeConversationId, isConnected, userId]);



    // Mark messages as read when active conversation changes
    useEffect(() => {
        if (activeConversationId) {
            markAsRead(activeConversationId);
        }
    }, [activeConversationId, markAsRead]);

    const value = {
        conversations: previews,
        activeConversationId,
        messages,
        isConnected,
        reconnecting,
        setActiveConversationId,
        sendMessage,
        createNewConversation,
        markAsRead,
        checkAndCreateConversation,

    };

    return <MessageContext.Provider value={value}> {children} </MessageContext.Provider>;
};

export const useMessages = (): MessageContextType => {
    const context = useContext(MessageContext);
    if (!context) {
        throw new Error('useMessages must be used within a MessageProvider');
    }
    return context;
};
