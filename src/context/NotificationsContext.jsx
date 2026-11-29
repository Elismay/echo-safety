import { useCallback, useEffect, useMemo, useState } from 'react';
import { NotificationsContext } from './notificationsContext';
import { useAuth } from '../hooks/useAuth';
import {
  initializeNotifications,
  getNotificationsForUser,
  createNewIncidentNotifications,
  createIncidentStatusNotification,
  markNotificationRead as serviceMarkNotificationRead,
  markAllNotificationsRead as serviceMarkAllNotificationsRead,
} from '../services/notificationsService';

export const NotificationsProvider = ({ children }) => {
  const { user, isLoading: isAuthLoading, isAuthenticated } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const refresh = useCallback(async () => {
    if (!isAuthenticated || !user) {
      setNotifications([]);
      setIsLoading(false);
      return [];
    }

    try {
      setIsLoading(true);
      setError(null);
      await initializeNotifications();
      const data = await getNotificationsForUser(user);
      setNotifications(Array.isArray(data) ? data : []);
      return data;
    } catch (err) {
      setError(err.message ?? 'Failed to load notifications');
      setNotifications([]);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated, user]);

  useEffect(() => {
    if (isAuthLoading) return;

    let mounted = true;

    const loadNotifications = async () => {
      if (!isAuthenticated || !user) {
        if (mounted) {
          setNotifications([]);
          setIsLoading(false);
        }
        return;
      }

      try {
        await initializeNotifications();
        const data = await getNotificationsForUser(user);
        if (mounted) {
          setNotifications(Array.isArray(data) ? data : []);
          setError(null);
        }
      } catch (err) {
        if (mounted) {
          setError(err.message ?? 'Failed to load notifications');
          setNotifications([]);
        }
      } finally {
        if (mounted) setIsLoading(false);
      }
    };

    loadNotifications();

    return () => {
      mounted = false;
    };
  }, [isAuthLoading, isAuthenticated, user]);

  const announceNewIncident = useCallback(
    async (incident) => {
      const creatorId = incident?.reporterId;
      try {
        await createNewIncidentNotifications(incident, creatorId);
        await refresh();
      } catch (err) {
        setError(err.message ?? 'Failed to create incident notifications');
      }
    },
    [refresh],
  );

  const announceStatusChange = useCallback(
    async (incident, previousStatus) => {
      try {
        await createIncidentStatusNotification(incident, previousStatus);
        await refresh();
      } catch (err) {
        setError(err.message ?? 'Failed to create status notification');
      }
    },
    [refresh],
  );

  const markRead = useCallback(
    async (notificationId) => {
      if (!user) return false;
      const changed = await serviceMarkNotificationRead(notificationId, user);
      if (changed) {
        setNotifications((current) =>
          current.map((notification) =>
            notification.id === notificationId
              ? { ...notification, isRead: true }
              : notification,
          ),
        );
      }
      return changed;
    },
    [user],
  );

  const markAllRead = useCallback(async () => {
    if (!user) return;
    await serviceMarkAllNotificationsRead(user);
    setNotifications((current) =>
      current.map((notification) => ({ ...notification, isRead: true })),
    );
  }, [user]);

  const unreadCount = useMemo(
    () => notifications.filter((notification) => !notification.isRead).length,
    [notifications],
  );

  const value = {
    notifications,
    unreadCount,
    isLoading,
    error,
    refresh,
    markRead,
    markAllRead,
    announceNewIncident,
    announceStatusChange,
  };

  return (
    <NotificationsContext.Provider value={value}>
      {children}
    </NotificationsContext.Provider>
  );
};
