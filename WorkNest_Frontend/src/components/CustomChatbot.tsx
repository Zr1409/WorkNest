import React, { useState, useEffect, useRef } from 'react';
import chatbotService, { SuggestedIntent } from '@/api/chatbotService';
import { v4 as uuidv4 } from 'uuid';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { ChatbotReply } from '@/components/ChatbotReply';
import { ChatbotSuggestions } from '@/components/ChatbotSuggestions';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { X, Send, LayoutGrid, MessagesSquare } from "lucide-react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from "@/contexts/LanguageContext";
import { ChatMascot } from "@/components/common/ChatMascot";

interface Message {
    id: string;
    text: string;
    isBot: boolean;
    timestamp: Date;
}

const CustomChatbot: React.FC = () => {
    const { userInfo } = useAuth();
    return <ChatSession key={userInfo?.userId ?? 'guest'} />;
};

const ChatSession: React.FC = () => {
    const { t } = useLanguage();
    const [isOpen, setIsOpen] = useState<boolean>(false);
    const [messages, setMessages] = useState<Message[]>([]);
    const [inputMessage, setInputMessage] = useState<string>('');
    const [sessionId] = useState(() => uuidv4());
    const sending = useRef(false);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [suggestedIntents, setSuggestedIntents] = useState<SuggestedIntent[]>([]);
    const [suggestedQuestions, setSuggestedQuestions] = useState<Record<string, string[]>>({});
    const [showTopics, setShowTopics] = useState(false);
    const browsing = !messages.length || showTopics;
    const threadRef = useRef<HTMLDivElement>(null);
    const lastMessageRef = useRef<HTMLDivElement>(null);
    const panelRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    // Lấy gợi ý khi component được mount
    useEffect(() => {
        const fetchSuggestions = async () => {
            try {
                const suggestions = await chatbotService.getAllSuggestions();
                setSuggestedIntents((suggestions.intents || []).filter(topic =>
                    suggestions.questionsByIntent?.[topic.id]?.length > 0));
                setSuggestedQuestions(suggestions.questionsByIntent || {});
            } catch (error) {
                console.error('Error fetching suggestions:', error);
            }
        };

        fetchSuggestions();
    }, []);

    // Trình duyệt di động có thể chỉ thu nhỏ visualViewport khi bàn phím mở.
    useEffect(() => {
        if (!isOpen) return;
        const viewport = window.visualViewport;
        const panel = panelRef.current;
        if (!viewport || !panel) return;
        const fit = () => {
            const inset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
            panel.style.setProperty('--chat-inset', inset + 'px');
            panel.style.setProperty('--chat-height', viewport.height + 'px');
        };
        fit();
        viewport.addEventListener('resize', fit);
        viewport.addEventListener('scroll', fit);
        return () => {
            viewport.removeEventListener('resize', fit);
            viewport.removeEventListener('scroll', fit);
        };
    }, [isOpen]);

    useEffect(() => {
        if (isOpen && window.matchMedia('(pointer: fine)').matches) inputRef.current?.focus({ preventScroll: true });
    }, [isOpen]);

    // Chỉ cuộn khung chat. Giữ đầu câu trả lời trong tầm nhìn nếu có nhiều thẻ.
    useEffect(() => {
        const thread = threadRef.current;
        if (!isOpen || browsing || !thread) return;
        const latest = lastMessageRef.current;
        thread.scrollTop = latest && !isLoading ? latest.offsetTop - 12 : thread.scrollHeight;
    }, [isOpen, browsing, messages, isLoading]);

    // Xử lý gửi tin nhắn
    const handleSendMessage = async (message: string = inputMessage) => {
        if (sending.current || !message.trim() || message.length > 500) return;
        sending.current = true;
        setShowTopics(false);

        // Thêm tin nhắn người dùng vào danh sách
        const userMessage: Message = {
            id: uuidv4(),
            text: message,
            isBot: false,
            timestamp: new Date(),
        };
        setMessages(prev => [...prev, userMessage]);
        setInputMessage('');
        setIsLoading(true);

        try {
            // Gửi tin nhắn đến server
            const response = await chatbotService.processMessage(sessionId, message.trim());

            // Thêm phản hồi từ chatbot vào danh sách
            const botMessage: Message = {
                id: uuidv4(),
                text: response.message,
                isBot: true,
                timestamp: new Date(response.timestamp || new Date()),
            };
            setMessages(prev => [...prev, botMessage]);
        } catch (error) {
            const status = (error as { response?: { status?: number } })?.response?.status;
            // Thêm thông báo lỗi
            const errorMessage: Message = {
                id: uuidv4(),
                text: status === 429 ? t('cb.lookup.tooFast') : t('chatbot.error'),
                isBot: true,
                timestamp: new Date(),
            };
            setMessages(prev => [...prev, errorMessage]);
        } finally {
            sending.current = false;
            setIsLoading(false);
        }
    };

    // Format timestamp
    const formatTimestamp = (date: Date): string => {
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    };

    return (
        <div ref={panelRef} className={cn("z-50 flex flex-col items-end", isOpen
            ? "fixed right-3 bottom-[calc(0.75rem+var(--chat-inset,0px))] sm:right-6 sm:bottom-[calc(1.5rem+var(--chat-inset,0px))]"
            : "relative mx-4 my-3 sm:fixed sm:bottom-6 sm:right-6 sm:m-0")}>
            {/* Chatbot button */}
            {!isOpen && (
                <motion.div
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className="relative flex"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.5 }}
                >
                    <TooltipProvider>
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    onClick={() => setIsOpen(!isOpen)}
                                    variant="default"
                                    size="icon"
                                    aria-label={t('chatbot.pill')}
                                    className="relative h-12 w-12 rounded-full border border-border bg-white shadow-lg hover:bg-white dark:bg-slate-900 dark:hover:bg-slate-900"
                                >
                                    {isOpen ? (
                                        <X className="h-6 w-6" />
                                    ) : (
                                        <ChatMascot className="block !h-9 !w-9 translate-y-0.5" />
                                    )}
                                    {!isOpen && (
                                        <span className="absolute bottom-0 right-0 bg-success h-3 w-3 rounded-full border-2 border-white"></span>
                                    )}
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent side="left">
                                <p>{isOpen ? t('chatbot.tooltipClose') : t('chatbot.tooltipOpen')}</p>
                            </TooltipContent>
                        </Tooltip>
                    </TooltipProvider>
                </motion.div>
            )}

            {/* Chatbot popup */}
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ opacity: 0, y: 20, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 20, scale: 0.95 }}
                        transition={{ duration: 0.2 }}
                        className="w-[min(29rem,calc(100vw-1.5rem))]"
                        role="dialog"
                        aria-label={t('chatbot.headerTitle')}
                        onKeyDown={(e) => {
                            if (e.key === 'Escape') setIsOpen(false);
                        }}
                    >
                        <Card className="chatbot-window flex h-[min(43rem,calc(var(--chat-height,100dvh)-1.5rem))] min-w-0 flex-col overflow-hidden rounded-2xl border shadow-xl sm:h-[min(43rem,calc(var(--chat-height,100dvh)-3rem))]">
                            <CardHeader className="chatbot-heading shrink-0 bg-primary !px-3 !py-2.5 text-primary-foreground">
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex min-w-0 items-center gap-2.5">
                                        <div className="shrink-0 rounded-full bg-white p-1">
                                            <ChatMascot className="h-6 w-6" />
                                        </div>
                                        <CardTitle className="text-base font-semibold">{t('chatbot.headerTitle')}</CardTitle>
                                    </div>
                                    <button type="button" aria-label={t('chatbot.tooltipClose')}
                                        className="grid h-9 w-9 shrink-0 place-items-center rounded-full hover:bg-white/15"
                                        onClick={() => setIsOpen(false)}>
                                        <X className="h-5 w-5" />
                                    </button>
                                </div>
                            </CardHeader>

                            <CardContent className="min-h-0 min-w-0 flex-1 overflow-hidden bg-muted/30 !p-0">
                                {browsing ? (
                                    <ChatbotSuggestions topics={suggestedIntents} questions={suggestedQuestions}
                                        onAsk={handleSendMessage} />
                                ) : (
                                    <div ref={threadRef} role="log" aria-live="polite" aria-label={t('nav.messages')}
                                        className="chatbot-scroll relative h-full space-y-3 overflow-y-auto px-3.5 py-3">
                                        {messages.map((message, index) => (
                                            <div key={message.id} ref={index === messages.length - 1 ? lastMessageRef : null}
                                                className={cn("min-w-0", !message.isBot && "flex flex-col items-end")}>
                                                {message.isBot ? (
                                                    <ChatbotReply text={message.text} onNavigate={() => setIsOpen(false)} />
                                                ) : (
                                                    <p className="max-w-[88%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-primary px-3.5 py-2.5 text-[15px] leading-relaxed text-primary-foreground [overflow-wrap:anywhere]">
                                                        {message.text}
                                                    </p>
                                                )}
                                                <time className="mt-1 block text-right text-xs text-muted-foreground">
                                                    {formatTimestamp(message.timestamp)}
                                                </time>
                                            </div>
                                        ))}
                                        {isLoading && (
                                            <div className="flex items-center gap-1 text-primary">
                                                <ChatMascot className="mr-1 h-6 w-6" />
                                                {[0,1,2].map(i => <span key={i} className="h-1.5 w-1.5 rounded-full bg-current motion-safe:animate-pulse"
                                                    style={{ animationDelay: (i * 150) + 'ms' }} />)}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </CardContent>

                            <CardFooter className="chatbot-composer shrink-0 flex-col items-stretch gap-2 border-t !p-2.5">
                                {!!messages.length && !!suggestedIntents.length && (
                                    <button type="button" aria-expanded={showTopics} disabled={isLoading}
                                        aria-label={showTopics ? t('nav.messages') : t('chatbot.suggestedQuestions')}
                                        title={showTopics ? t('nav.messages') : t('chatbot.suggestedQuestions')}
                                        className="inline-flex min-h-7 items-center gap-1.5 self-start rounded-lg px-1.5 text-sm font-medium text-primary-text hover:bg-primary/5 disabled:opacity-50"
                                        onClick={() => setShowTopics(!showTopics)}>
                                        {showTopics ? <MessagesSquare size={16} /> : <LayoutGrid size={16} />}
                                        <span>{showTopics ? t('nav.messages') : t('chatbot.suggestedQuestions')}</span>
                                    </button>
                                )}
                                <div className="flex min-w-0 flex-1 items-center gap-2">
                                    <Input
                                        ref={inputRef}
                                        type="text"
                                        value={inputMessage}
                                        onChange={(e) => setInputMessage(e.target.value)}
                                        maxLength={500}
                                        onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && handleSendMessage()}
                                        placeholder={t('chatbot.inputPlaceholder')}
                                        aria-label={t('chatbot.inputPlaceholder')}
                                        className="h-11 min-w-0 flex-1 rounded-full bg-muted/50 px-4 text-base focus-visible:ring-primary sm:text-sm"
                                    />
                                    <Button type="button" size="icon" aria-label={t('chat.send')}
                                        className="h-11 w-11 shrink-0 rounded-full shadow-sm"
                                        onClick={() => handleSendMessage()}
                                        disabled={isLoading || !inputMessage.trim()}>
                                        <Send className="h-5 w-5" />
                                    </Button>
                                </div>
                            </CardFooter>
                        </Card>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default CustomChatbot;
