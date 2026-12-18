import { useEffect, useRef, useState, type ReactNode } from "react";
import { notification } from "antd";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { NotificationContext, type NotificationItem } from "@/hooks/useNotifications";
import type { Block } from "@/hooks/useBlock";
import SockJS from 'sockjs-client/dist/sockjs';
import * as Stomp from '@stomp/stompjs';
import { serverURL } from '@/pages/ChatComponents/websocketService';
import api from '@/api/axiosConfig';
import { getAccessToken, refreshAccessToken } from '@/lib/authSession';

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { userInfo, isLoggedIn } = useAuth();
  const userId = isLoggedIn ? userInfo?.userId : undefined;
  return <Inbox key={userId} userId={userId}>{children}</Inbox>;
}

function Inbox({ children, userId }: { children: ReactNode; userId?: number }) {
  const { t } = useLanguage();
  const [notices, setNotices] = useState<Block<NotificationItem[]>>({ state: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const pending = useRef(new Set<string>());

  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    const signal = controller.signal;
    setNotices({ state: "loading" });
    const load = async () => {
      try {
        const rows: unknown = await api.get(`/notifications/${userId}`, { signal });
        if (!Array.isArray(rows)) throw new TypeError();
        if (signal.aborted) return;
        setNotices(prev => {
          // Preserve events delivered while the initial snapshot was in flight.
          const ids = new Set(rows.map(item => item.id));
          const incoming = prev.data?.filter(item => !ids.has(item.id)) ?? [];
          return { state: "ready", data: [...incoming, ...rows] };
        });
      } catch {
        if (!signal.aborted) setNotices({ state: "error" });
      }
    };
    void load();
    const client = new Stomp.Client({
      webSocketFactory: () => new SockJS(`${serverURL}/ws`),
      beforeConnect: async () => {
        const token = getAccessToken() ?? (await refreshAccessToken());
        client.connectHeaders = token ? { Authorization: `Bearer ${token}` } : {};
      },
      reconnectDelay: 5000,
      heartbeatIncoming: 4000,
      heartbeatOutgoing: 4000,
    });


    let connectedOnce = false;
    client.onConnect = () => {
      client.subscribe(`/user/${userId}/queue/notifications`, message => {
        if (signal.aborted) return;
        try {
          const item: NotificationItem = JSON.parse(message.body);
          if (item?.id == null) return;
          setNotices(prev => prev.data?.some(row => row.id === item.id) ? prev :
            { ...prev, data: [item, ...(prev.data ?? [])] });
        } catch { /* Ignore malformed socket frames. */ }
      });
      if (connectedOnce) void load();
      connectedOnce = true;
    };
    client.onStompError = () => { if (!signal.aborted) void refreshAccessToken(); };
    client.activate();
    return () => {
      controller.abort();
      void client.deactivate();
    };
  }, [userId, attempt]);

  async function mark(id?: NotificationItem["id"]) {
    const key = id == null ? "all" : String(id);
    const requests = pending.current;
    if (!userId || requests.has("all") || requests.has(key) || (id == null && requests.size)) return;
    const ids = new Set(notices.data?.filter(item => !item.read && (id == null || item.id === id)).map(item => item.id));
    if (!ids.size) return;
    requests.add(key);
    setBusy(true);
    try {
      await api.post(id == null ? `/notifications/read-all/${userId}` : `/notifications/read/${id}`);
      setNotices(prev => ({
        ...prev,
        data: prev.data?.map(item => ids.has(item.id) ? { ...item, read: true } : item),
      }));
    } catch {
      notification.error({ message: t("nav.readError") });
    } finally {
      requests.delete(key);
      setBusy(requests.size > 0);
    }
  }

  return (
    <NotificationContext.Provider value={{
      notices, busy, retry: () => setAttempt(n => n + 1),
      markAsRead: mark, markAllAsRead: () => mark(),
    }}>
      {children}
    </NotificationContext.Provider>
  );
}
