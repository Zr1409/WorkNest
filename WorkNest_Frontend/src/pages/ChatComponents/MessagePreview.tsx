import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { callSummary, matchesLastMessage } from '@/lib/callHistory';
import chatApiService from './chatApiService';

interface PreviewProps {
    content: string;
    timestamp: Date;
    contactId: string;
    isMe?: boolean;
    active?: boolean;
}

export default function MessagePreview({ content, timestamp, contactId, isMe, active }: PreviewProps) {
    const { t, language } = useLanguage();
    const call = callSummary(content, t, isMe === false ? language : undefined);
    if (!call) return <>{content}</>;
    if (isMe !== undefined || call.status === 'declined') return <>{call.text}</>;
    // The open thread already loads its history. Avoid guessing who called while waiting.
    if (active) return <>{call.title}</>;
    return (
        <UnresolvedCall
            key={`${contactId}:${timestamp.getTime()}:${content}`}
            contactId={contactId}
            timestamp={timestamp}
            content={content}
        />
    );
}

function UnresolvedCall({ contactId, timestamp, content }: PreviewProps) {
    const { userInfo } = useAuth();
    const userId = String(userInfo?.userId ?? '');
    const { t, language } = useLanguage();
    const sentAt = timestamp.getTime();
    const ref = useRef<HTMLSpanElement>(null);
    const [incoming, setIncoming] = useState<boolean>();
    const call = callSummary(content, t, incoming ? language : undefined);

    useEffect(() => {
        if (!userId || !ref.current || incoming !== undefined) return;
        let cancelled = false;
        // Only visible call previews missing sender data need a read-only lookup.
        const observer = new IntersectionObserver(entries => {
            if (!entries.some(entry => entry.isIntersecting)) return;
            observer.disconnect();
            void chatApiService.getMessages(userId, contactId).then(history => {
                const last = history[history.length - 1];
                if (!cancelled && last && matchesLastMessage(content, new Date(sentAt), last)) {
                    setIncoming(String(last.senderId) === contactId);
                }
            }).catch(() => {
                // Keep the neutral call title if the direction cannot be verified.
            });
        });
        observer.observe(ref.current);
        return () => {
            cancelled = true;
            observer.disconnect();
        };
    }, [contactId, content, incoming, sentAt, userId]);

    return <span ref={ref}>{incoming === undefined ? call?.title : call?.text}</span>;
}
