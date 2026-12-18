import { createContext, useContext } from "react";
import type { Block } from "@/hooks/useBlock";

export interface NotificationItem {
  id: number | string;
  title?: string;
  message?: string;
  url?: string;
  read?: boolean;
  time?: string;
  createdAt?: string;
}

interface NotificationState {
  notices: Block<NotificationItem[]>;
  retry: () => void;
  busy: boolean;
  markAsRead: (id: NotificationItem["id"]) => Promise<void>;
  markAllAsRead: () => Promise<void>;
}

export const NotificationContext = createContext<NotificationState | null>(null);

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) throw new Error("Missing NotificationProvider");
  return context;
}
