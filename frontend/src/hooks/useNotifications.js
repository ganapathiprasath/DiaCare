import { useState, useEffect, useCallback, useRef } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function useNotifications() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pushSupported, setPushSupported] = useState(false);
  const [permissionState, setPermissionState] = useState('default');
  const seenIdsRef = useRef(new Set());

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setPermissionState(window.Notification.permission);
      setPushSupported('serviceWorker' in navigator && 'PushManager' in window);
    }
  }, []);

  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const { data } = await api.get('/notifications');
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);

      // Fire Web Notification API alert for newly arrived unread items while tab is open
      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        window.Notification.permission === 'granted' &&
        user.notificationPreferences?.inApp !== false
      ) {
        const freshUnread = (data.notifications || []).filter(
          (n) => !n.read && !seenIdsRef.current.has(n._id)
        );
        // Only show popup if seenIdsRef already initialized (avoid spamming on initial load)
        if (seenIdsRef.current.size > 0) {
          for (const n of freshUnread.slice(0, 2)) {
            new window.Notification(n.title, { body: n.message, tag: n._id });
          }
        }
        for (const n of data.notifications || []) {
          seenIdsRef.current.add(n._id);
        }
      }
    } catch {
      // ignore transient polling errors
    }
  }, [user]);

  useEffect(() => {
    if (!user) return undefined;
    fetchNotifications();
    const timer = setInterval(fetchNotifications, 45000);
    return () => clearInterval(timer);
  }, [user, fetchNotifications]);

  const markRead = async (id) => {
    await api.put(`/notifications/${id}/read`);
    await fetchNotifications();
  };

  const markAllRead = async () => {
    await api.put('/notifications/read-all');
    await fetchNotifications();
  };

  const enableBrowserNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return { ok: false, reason: 'Browser does not support Web Notifications.' };
    }

    const perm = await window.Notification.requestPermission();
    setPermissionState(perm);
    if (perm !== 'granted') {
      return { ok: false, reason: 'Notification permission was denied.' };
    }

    if ('serviceWorker' in navigator && 'PushManager' in window) {
      try {
        const reg = await navigator.serviceWorker.register('/sw.js');
        const { data } = await api.get('/notifications/vapid-public-key');
        if (data?.publicKey) {
          const subscription = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(data.publicKey)
          });
          await api.post('/notifications/push-subscribe', { subscription });
          return { ok: true, mode: 'web_push' };
        }
      } catch {
        // Fallback to in-tab Web Notifications API
      }
    }

    return { ok: true, mode: 'browser_notifications' };
  };

  return {
    notifications,
    unreadCount,
    pushSupported,
    permissionState,
    fetchNotifications,
    markRead,
    markAllRead,
    enableBrowserNotifications
  };
}
