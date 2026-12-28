import { createContext, useCallback, useEffect, useRef, useState } from 'react';
import chatbotService, { type ChatbotStats } from '@/api/chatbotService';

export const AdminChatbotStats = createContext<{
  stats: ChatbotStats | null;
  refresh: () => Promise<void>;
}>({ stats: null, refresh: async () => {} });

// Một lần lấy thống kê cho cả hai sidebar và trang quản trị chatbot.
export function useAdminChatbotStats() {
  const [stats, setStats] = useState<ChatbotStats | null>(null);
  const pending = useRef<AbortController | null>(null);

  const refresh = useCallback(async () => {
    pending.current?.abort();
    const request = new AbortController();
    pending.current = request;
    try {
      const data = await chatbotService.getStatistics(request.signal);
      if (!request.signal.aborted) setStats(data);
    } catch (error) {
      if (!request.signal.aborted) throw error;
    } finally {
      if (pending.current === request) pending.current = null;
    }
  }, []);

  useEffect(() => {
    const check = () => {
      if (document.hidden || !navigator.onLine || pending.current) return;
      // Giữ số gần nhất khi mất kết nối, thử lại ở lần cập nhật sau.
      void refresh().catch(() => {});
    };
    check();
    const timer = window.setInterval(check, 60_000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('online', check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('online', check);
      pending.current?.abort();
      pending.current = null;
    };
  }, [refresh]);

  return { stats, refresh };
}
