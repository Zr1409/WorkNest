import React, { useState, useRef, useEffect } from "react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  FileText,
  Image as ImageIcon,
  Loader2,
  MessageSquarePlus,
  Mic,
  MicOff,
  Paperclip,
  Send,
  Smile,
  ThumbsUp,
  X,
} from "lucide-react";
import { toast } from "sonner";
import userService from "@/api/userService";
import chatApiService from "@/pages/ChatComponents/chatApiService";
import { useLanguage } from "@/contexts/LanguageContext";

const QUICK_EMOJIS = [
  "👍", "😊", "🎉", "👏", "❤️", "🔥", "✅", "🙏",
  "💼", "📄", "⏰", "🤝", "💡", "✨", "😄", "👌",
];

const QUICK_REPLIES = ["ci.reply1", "ci.reply2", "ci.reply3", "ci.reply4"] as const;

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface ChatInputProps {
  onSendMessage: (message: string) => void;
  recipientId: string | number;
  quickEmoji?: string;
}

const MAX_FILE_BYTES = 10 * 1024 * 1024;

const ChatInput: React.FC<ChatInputProps> = ({ onSendMessage, recipientId, quickEmoji = "👍" }) => {
  const { t } = useLanguage();
  const [message, setMessage] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingPreview, setPendingPreview] = useState<string | null>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const [isMobileKeyboardOpen, setIsMobileKeyboardOpen] = useState(false);

  const SpeechRecognitionCtor =
    typeof window !== "undefined"
      ? ((window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike })
          .SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike }).webkitSpeechRecognition)
      : undefined;

  // Auto resize textarea based on content
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      const newHeight = Math.min(textareaRef.current.scrollHeight, 140);
      textareaRef.current.style.height = `${newHeight}px`;
    }
  }, [message]);

  // Monitor viewport height changes to detect mobile keyboard
  useEffect(() => {
    const checkKeyboard = () => {
      if (window.visualViewport) {
        const keyboardOpen =
          window.innerHeight - window.visualViewport.height > 150;
        setIsMobileKeyboardOpen(keyboardOpen);
      }
    };

    window.visualViewport?.addEventListener("resize", checkKeyboard);
    window.addEventListener("resize", checkKeyboard);

    return () => {
      window.visualViewport?.removeEventListener("resize", checkKeyboard);
      window.removeEventListener("resize", checkKeyboard);
      recognitionRef.current?.stop();
    };
  }, []);

  const clearPendingFile = () => {
    if (pendingPreview) URL.revokeObjectURL(pendingPreview);
    setPendingFile(null);
    setPendingPreview(null);
    if (imageInputRef.current) imageInputRef.current.value = "";
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      toast.error(t("ci.fileTooLarge"));
      e.target.value = "";
      return;
    }
    if (pendingPreview) URL.revokeObjectURL(pendingPreview);
    setPendingFile(file);
    setPendingPreview(file.type.startsWith("image/") ? URL.createObjectURL(file) : null);
  };

  const handleSendText = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed && !pendingFile) return;
    setIsSending(true);
    try {
      let uploadedUrl = "";
      if (pendingFile) {
        uploadedUrl = pendingFile.type.startsWith("image/")
          ? await userService.uploadImage(pendingFile, "worknest_chat_image")
          : await chatApiService.uploadAttachment(pendingFile, recipientId);
        if (!uploadedUrl) {
          throw new Error(t("ci.noFileUrl"));
        }
      }
      const payload = [trimmed, uploadedUrl].filter(Boolean).join("\n");
      if (payload) {
        onSendMessage(payload);
      }
      setMessage("");
      clearPendingFile();
      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
      }
    } catch {
      toast.error(t("ci.uploadFailed"));
    } finally {
      setIsSending(false);
    }
  };

  const handleSendMessage = () => handleSendText(message);

  const insertSnippet = (snippet: string) => {
    setMessage((prev) => (prev ? `${prev}${prev.endsWith(" ") ? "" : " "}${snippet}` : snippet));
    textareaRef.current?.focus();
  };

  const toggleVoice = () => {
    if (!SpeechRecognitionCtor) return;
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    const recognition = new SpeechRecognitionCtor();
    recognition.lang = "vi-VN";
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) {
        insertSnippet(transcript);
      }
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);
    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const hasText = message.trim().length > 0 || Boolean(pendingFile);

  return (
    <div
      className={`chat-input-container border-t border-border bg-card px-3 py-2.5 sm:px-4 sm:py-3 ${
        isMobileKeyboardOpen ? "keyboard-open" : ""
      }`}
    >
      {/* Hidden file inputs */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileSelected}
        className="hidden"
      />
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip,.rar,.7z,.txt,.csv,image/*"
        onChange={handleFileSelected}
        className="hidden"
      />

      {/* Pending attachment preview */}
      {pendingFile && (
        <div className="mb-2 flex items-center gap-2.5 rounded-xl border border-border bg-background px-3 py-2">
          {pendingPreview ? (
            <img
              src={pendingPreview}
              alt={pendingFile.name}
              className="h-10 w-10 shrink-0 rounded-lg object-cover"
            />
          ) : (
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-text">
              <FileText className="h-5 w-5" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-foreground">{pendingFile.name}</p>
            <p className="text-[11px] tabular-nums text-muted-foreground">
              {(pendingFile.size / 1024).toFixed(0)} KB
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={clearPendingFile}
            aria-label={t("ci.removeAttachment")}
            className="rounded-full text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}

      <div className="flex items-end gap-1.5 sm:gap-2">
        {/* Left Messenger-style action buttons */}
        <div className="flex shrink-0 items-center gap-0.5 pb-0.5">
          {SpeechRecognitionCtor && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={toggleVoice}
              aria-label={isListening ? t("ci.stopVoice") : t("ci.voice")}
              title={isListening ? t("ci.stopVoice") : t("ci.voice")}
              className={`h-9 w-9 rounded-full [&_svg]:size-5 ${
                isListening
                  ? "bg-destructive/10 text-destructive hover:bg-destructive/15"
                  : "text-primary-text hover:bg-primary-50"
              }`}
            >
              {isListening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </Button>
          )}

          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={isSending}
            onClick={() => imageInputRef.current?.click()}
            aria-label={t("ci.attachImage")}
            title={t("ci.attachImage")}
            className="h-9 w-9 rounded-full text-primary-text hover:bg-primary-50 [&_svg]:size-5"
          >
            <ImageIcon className="h-5 w-5" />
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={isSending}
            onClick={() => fileInputRef.current?.click()}
            aria-label={t("ci.attachFile")}
            title={t("ci.attachFile")}
            className="h-9 w-9 rounded-full text-primary-text hover:bg-primary-50 [&_svg]:size-5"
          >
            <Paperclip className="h-5 w-5" />
          </Button>

          <Popover open={quickOpen} onOpenChange={setQuickOpen}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t("ci.templates")}
                title={t("ci.templates")}
                className="h-9 w-9 rounded-full text-primary-text hover:bg-primary-50 [&_svg]:size-5"
              >
                <MessageSquarePlus className="h-5 w-5" />
              </Button>
            </PopoverTrigger>
            <PopoverContent side="top" align="start" className="w-72 p-2">
              <p className="px-2 pb-1.5 text-xs font-semibold text-muted-foreground">{t("ci.quickReplies")}</p>
              <div className="space-y-1">
                {QUICK_REPLIES.map((key) => t(key)).map((reply) => (
                  <button
                    key={reply}
                    type="button"
                    onClick={() => {
                      insertSnippet(reply);
                      setQuickOpen(false);
                    }}
                    className="w-full rounded-lg px-2.5 py-2 text-left text-xs text-foreground transition-colors hover:bg-primary-50 hover:text-primary-text"
                  >
                    {reply}
                  </button>
                ))}
              </div>
            </PopoverContent>
          </Popover>
        </div>

        {/* Center Pill Input + Inline Emoji Picker */}
        <div className="flex min-w-0 flex-1 items-end gap-1 rounded-3xl border border-transparent bg-muted/70 pl-4 pr-1.5 py-1 transition-colors focus-within:border-primary/40 focus-within:bg-card">
          <Textarea
            ref={textareaRef}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            aria-label={t("chat.input")}
            placeholder={t("chat.input")}
            className="min-h-[36px] border-0 bg-transparent px-0 py-1.5 text-sm shadow-none focus-visible:ring-0 resize-none sm:text-[15px]"
            rows={1}
            style={{
              overflow: "auto",
              maxHeight: "140px",
            }}
          />

          <Popover open={emojiOpen} onOpenChange={setEmojiOpen}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t("ci.pickEmoji")}
                title={t("ci.pickEmoji")}
                className="h-8 w-8 shrink-0 rounded-full text-primary-text hover:bg-primary-50 [&_svg]:size-5"
              >
                <Smile className="h-5 w-5" />
              </Button>
            </PopoverTrigger>
            <PopoverContent side="top" align="end" className="w-64 p-2.5">
              <div className="grid grid-cols-8 gap-1">
                {QUICK_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => {
                      setMessage((prev) => prev + emoji);
                      setEmojiOpen(false);
                      textareaRef.current?.focus();
                    }}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-lg transition-colors hover:bg-primary-50"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </PopoverContent>
          </Popover>
        </div>

        {/* Right Quick Like (when empty) or Send Button (when typing) */}
        {hasText ? (
          <Button
            type="button"
            onClick={handleSendMessage}
            aria-label={t("chat.send")}
            disabled={isSending}
            size="icon"
            className="h-10 w-10 shrink-0 rounded-full"
          >
            {isSending ? (
              <Loader2 className="h-[18px] w-[18px] animate-spin" />
            ) : (
              <Send className="h-[18px] w-[18px]" />
            )}
          </Button>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={isSending}
            onClick={() => handleSendText(quickEmoji)}
            aria-label={t("ci.quickSend").replace("{emoji}", quickEmoji)}
            title={t("ci.quickSend").replace("{emoji}", quickEmoji)}
            className="h-10 w-10 shrink-0 rounded-full text-primary-text hover:bg-primary-50 [&_svg]:size-5"
          >
            {quickEmoji === "👍" ? (
              <ThumbsUp className="h-5 w-5 fill-current" />
            ) : (
              <span className="text-xl leading-none">{quickEmoji}</span>
            )}
          </Button>
        )}
      </div>
    </div>
  );
};

export default ChatInput;
