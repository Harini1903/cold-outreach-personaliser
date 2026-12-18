import { createContext, useCallback, useContext, useState } from 'react';
import type { NotificationItem, NotificationType } from '../types/outreach';

interface NotifyInput {
  type: NotificationType;
  title: string;
  message: string;
  durationMs?: number;
}

interface NotificationContextValue {
  notifications: NotificationItem[];
  notify: (input: NotifyInput) => void;
  dismiss: (id: string) => void;
}

export const NotificationContext = createContext<NotificationContextValue | null>(null);

export function useNotificationState() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    ({ type, title, message, durationMs = 5000 }: NotifyInput) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setNotifications((prev) => [...prev.slice(-3), { id, type, title, message }]);

      if (durationMs > 0) {
        window.setTimeout(() => {
          setNotifications((prev) => prev.filter((item) => item.id !== id));
        }, durationMs);
      }
    },
    []
  );

  return { notifications, notify, dismiss };
}

export function useNotification() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useNotification must be used within a NotificationProvider');
  }
  return ctx;
}
