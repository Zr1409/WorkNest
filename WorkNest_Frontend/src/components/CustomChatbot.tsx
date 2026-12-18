import React, { useState, useEffect, useRef } from 'react';
import chatbotService, { SuggestedIntent } from '@/api/chatbotService';
import { v4 as uuidv4 } from 'uuid';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { X, Send, ArrowLeft, Info, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { useLanguage } from "@/contexts/LanguageContext";
import { ChatMascot } from "@/components/common/ChatMascot";

interface Message {
    id: string;
    text: string;
    isBot: boolean;
    timestamp: Date;
}

const CustomChatbot: React.FC = () => {
    const { t } = useLanguage();
    const [isOpen, setIsOpen] = useState<boolean>(false);
    const [messages, setMessages] = useState<Message[]>([]);
    const [inputMessage, setInputMessage] = useState<string>('');
    const [sessionId, setSessionId] = useState<string>('');
    const [userId, setUserId] = useState<number | undefined>(undefined);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [suggestedIntents, setSuggestedIntents] = useState<SuggestedIntent[]>([]);
    const [suggestedQuestions, setSuggestedQuestions] = useState<Record<string, string[]>>({});
    const [selectedIntentId, setSelectedIntentId] = useState<number | null>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    // Lấy userId từ localStorage
    useEffect(() => {
        try {
            const userInfoString = localStorage.getItem('userInfo');
            if (userInfoString) {
                const userInfo = JSON.parse(userInfoString);
                if (userInfo.userId) {
                    setUserId(Number(userInfo.userId));
                }
            }
        } catch (error) {
            console.error('Error parsing userInfo from localStorage:', error);
        }
    }, []);

    // Tạo session ID khi component được mount
    useEffect(() => {
        const newSessionId = uuidv4();
        setSessionId(newSessionId);
    }, []);

    // Lấy gợi ý khi component được mount
    useEffect(() => {
        const fetchSuggestions = async () => {
            try {
                const suggestions = await chatbotService.getAllSuggestions();
                setSuggestedIntents(suggestions.intents || []);
                setSuggestedQuestions(suggestions.questionsByIntent || {});
            } catch (error) {
                console.error('Error fetching suggestions:', error);
            }
        };

        fetchSuggestions();
    }, []);

    // Thêm welcome message khi chatbot được mở lần đầu
    useEffect(() => {
        if (isOpen && messages.length === 0) {
            const welcomeMessage: Message = {
                id: uuidv4(),
                text: t('chatbot.welcome'),
                isBot: true,
                timestamp: new Date(),
            };
            setMessages([welcomeMessage]);
        }
    }, [isOpen, messages.length, t]);

    // Focus vào input khi mở chatbot
    useEffect(() => {
        if (isOpen && inputRef.current) {
            setTimeout(() => {
                inputRef.current?.focus();
            }, 100);
        }
    }, [isOpen]);

    // Scroll xuống dưới cùng khi có tin nhắn mới
    useEffect(() => {
        if (messagesEndRef.current) {
            messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
        }
    }, [messages]);

    // Xử lý gửi tin nhắn
    const handleSendMessage = async (message: string = inputMessage) => {
        if (!message.trim()) return;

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
            const response = await chatbotService.processMessage(sessionId, message, userId);

            // Thêm phản hồi từ chatbot vào danh sách
            const botMessage: Message = {
                id: uuidv4(),
                text: response.message,
                isBot: true,
                timestamp: new Date(response.timestamp || new Date()),
            };
            setMessages(prev => [...prev, botMessage]);
        } catch (error) {
            console.error('Error sending message:', error);
            // Thêm thông báo lỗi
            const errorMessage: Message = {
                id: uuidv4(),
                text: t('chatbot.error'),
                isBot: true,
                timestamp: new Date(),
            };
            setMessages(prev => [...prev, errorMessage]);
        } finally {
            setIsLoading(false);
        }
    };

    // Chọn intent gợi ý
    const handleSelectIntent = (intentId: number) => {
        setSelectedIntentId(intentId);
    };

    // Chọn câu hỏi gợi ý
    const handleSelectQuestion = (question: string) => {
        setInputMessage(question);
        handleSendMessage(question);
        setSelectedIntentId(null);
    };

    // Format timestamp
    const formatTimestamp = (date: Date): string => {
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    };

    return (
        <div className={`z-50 flex flex-col items-end ${isOpen ? "fixed bottom-4 right-4" : "relative mx-4 my-3 sm:fixed sm:m-0"} sm:bottom-6 sm:right-6`}>
            {/* Chatbot button */}
            {!isOpen && (
                <motion.div
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className="relative"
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
                        className="w-[min(28rem,calc(100vw-2rem))] max-w-full"
                    >
                        <Card className="flex h-[min(560px,calc(100dvh-1.5rem))] flex-col overflow-hidden rounded-lg border-2 shadow-xl">
                            {/* Chatbot header */}
                            <CardHeader className="!px-3 !py-3 bg-primary text-primary-foreground shadow">
                                <div className="flex justify-between items-center">
                                    <div className="flex items-center gap-2">
                                        <div className="bg-white p-1 rounded-full flex items-center justify-center">
                                            <ChatMascot className="h-6 w-6" />
                                        </div>
                                        <CardTitle className="text-base font-medium">{t('chatbot.headerTitle')}</CardTitle>
                                    </div>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-6 w-6 text-primary-foreground hover:bg-primary/90 rounded-full"
                                        onClick={() => setIsOpen(false)}
                                    >
                                        <X className="h-4 w-4" />
                                    </Button>
                                </div>
                            </CardHeader>

                            {/* Chatbot messages */}
                            <CardContent className="!p-0 min-h-0 flex-1 overflow-hidden">
                                <ScrollArea
                                    type="always"
                                    className="chatbot-messages-scroll h-full py-3"
                                >
                                    {messages.map((message, index) => (
                                        <motion.div
                                            key={message.id}
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ delay: 0.1 * Math.min(index, 3) }}
                                            className={`mx-2 mb-3 flex min-w-0 items-start gap-1.5 ${message.isBot ? 'justify-start' : 'justify-end'}`}
                                        >
                                            {message.isBot && (
                                                <div className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-primary/10 mt-0.5">
                                                    <ChatMascot animated={false} className="h-5 w-5" />
                                                </div>
                                            )}
                                            <div
                                                className={cn(
                                                    "min-w-0 max-w-[88%] rounded-lg px-3.5 py-2.5",
                                                    message.isBot
                                                        ? "bg-muted text-foreground rounded-tl-sm"
                                                        : "bg-primary text-primary-foreground rounded-tr-sm"
                                                )}
                                            >
                                                <div className="text-[15px] leading-7 whitespace-pre-wrap break-words">{message.text}</div>
                                                <div className={cn(
                                                    "text-xs mt-1 text-right",
                                                    message.isBot ? "text-muted-foreground" : "text-primary-foreground/70"
                                                )}>
                                                    {formatTimestamp(message.timestamp)}
                                                </div>
                                            </div>
                                            {!message.isBot && (
                                                <div className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary mt-0.5">
                                                    <UserRound className="h-4 w-4" aria-label={t('chatbot.userLabel')} />
                                                </div>
                                            )}
                                        </motion.div>
                                    ))}
                                    {isLoading && (
                                        <div className="mx-2 mb-3 flex min-w-0 items-start justify-start gap-1.5">
                                            <div className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-primary/10 mt-0.5">
                                                <ChatMascot className="h-5 w-5" />
                                            </div>
                                            <div className="rounded-lg rounded-tl-sm bg-muted px-3.5 py-2.5">
                                                <div className="flex items-center space-x-1.5 py-1">
                                                    <div className="h-2 w-2 rounded-full bg-primary/40 animate-pulse"></div>
                                                    <div className="h-2 w-2 rounded-full bg-primary/60 animate-pulse" style={{ animationDelay: '0.2s' }}></div>
                                                    <div className="h-2 w-2 rounded-full bg-primary/80 animate-pulse" style={{ animationDelay: '0.4s' }}></div>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                    <div ref={messagesEndRef} className="h-1"></div>
                                </ScrollArea>
                            </CardContent>

                            {/* Suggested intents */}
                            {!selectedIntentId && suggestedIntents.length > 0 && (
                                <div className="border-t bg-muted/30 px-2.5 py-1.5">
                                    <p className="mb-0.5 flex items-center text-xs font-medium text-muted-foreground">
                                        <Info className="h-3 w-3 mr-1" /> {t('chatbot.askAbout')}
                                    </p>
                                    <div className="chatbot-suggestions-scroll overflow-x-auto">
                                        <div className="flex min-w-max gap-1.5">
                                            {suggestedIntents.map((intent) => (
                                                <Badge
                                                    key={intent.id}
                                                    variant="secondary"
                                                    className="flex-shrink-0 cursor-pointer whitespace-nowrap px-2.5 py-0.5 text-xs font-normal hover:bg-secondary/80"
                                                    onClick={() => handleSelectIntent(intent.id)}
                                                >
                                                    {intent.friendlyDescription}
                                                </Badge>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Suggested questions for selected intent */}
                            {selectedIntentId && suggestedQuestions[selectedIntentId] && (
                                <div className="border-t bg-muted/30 px-3 py-2">
                                    <div className="flex justify-between items-center mb-2">
                                        <p className="text-xs font-medium text-muted-foreground flex items-center">
                                            <Info className="h-3 w-3 mr-1" /> {t('chatbot.suggestedQuestions')}
                                        </p>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            className="h-7 px-2 text-xs flex items-center gap-1 text-primary hover:bg-primary/10 rounded-full"
                                            onClick={() => setSelectedIntentId(null)}
                                        >
                                            <ArrowLeft className="h-3 w-3" />
                                            {t('chatbot.back')}
                                        </Button>
                                    </div>
                                    <div className="flex flex-col gap-2 max-h-[180px] overflow-y-auto pr-1">
                                        {suggestedQuestions[selectedIntentId]?.map((question, index) => (
                                            <Button
                                                key={index}
                                                variant="outline"
                                                className="justify-start h-auto py-2.5 px-3 font-normal text-sm  text-left rounded-xl"
                                                onClick={() => handleSelectQuestion(question)}
                                            >
                                                {question}
                                            </Button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Input area */}
                            <CardFooter className="border-t !p-2">
                                <div className="flex w-full items-center gap-2">
                                    <Input
                                        ref={inputRef}
                                        type="text"
                                        value={inputMessage}
                                        onChange={(e) => setInputMessage(e.target.value)}
                                        onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                                        placeholder={t('chatbot.inputPlaceholder')}
                                        className="h-10 flex-1 rounded-full border-muted bg-muted/50 px-3 py-2 text-sm focus-visible:ring-primary"
                                    />
                                    <Button
                                        variant="default"
                                        size="icon"
                                        className="h-10 w-10 rounded-full shadow-sm"
                                        onClick={() => handleSendMessage()}
                                        disabled={isLoading || !inputMessage.trim()}
                                    >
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
