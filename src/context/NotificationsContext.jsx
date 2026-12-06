import { useCallback, useEffect, useMemo, useState } from 'react';
import { NotificationsContext } from './notificationsContext';
import { useAuth } from '../hooks/useAuth';
import { useLiveSync } from '../hooks/useLiveSync';
import {
  initializeNotifications,
  getNotificationsForUser,
  createNewIncidentNotifications,
  createIncidentStatusNotification,
  createIncidentDeletedNotifications,
  createTeamMessageNotifications,
  createVolunteerEventNotifications,
  removeNotificationsByIds as serviceRemoveNotificationsByIds,
  removeNotification as serviceRemoveNotification,
  markNotificationRead as serviceMarkNotificationRead,
  markTeamChatNotificationsRead as serviceMarkTeamChatNotificationsRead,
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

  // Pull in notifications created elsewhere (other tab / other user's action)
  // without toggling isLoading, so lists and the unread badge update in place.
  const syncNotifications = useCallback(async () => {
    if (!isAuthenticated || !user) return;
    const data = await getNotificationsForUser(user);
    const next = Array.isArray(data) ? data : [];
    setNotifications((current) =>
      JSON.stringify(current) === JSON.stringify(next) ? current : next,
    );
  }, [isAuthenticated, user]);

  useLiveSync(syncNotifications, {
    enabled: isAuthenticated && Boolean(user) && !isAuthLoading && !isLoading,
    storageKeys: ['echo-safety-notifications'],
  });

  const announceNewIncident = useCallback(
    async (incident) => {
      try {
        const created = await createNewIncidentNotifications(incident);
        await refresh();
        return created;
      } catch (err) {
        setError(err.message ?? 'Failed to create incident notifications');
        throw err;
      }
    },
    [refresh],
  );

  const announceStatusChange = useCallback(
    async (incident, previousStatus) => {
      try {
        const created = await createIncidentStatusNotification(
          incident,
          previousStatus,
        );
        await refresh();
        return created;
      } catch (err) {
        setError(err.message ?? 'Failed to create status notification');
        throw err;
      }
    },
    [refresh],
  );

  const announceVolunteerEvent = useCallback(
    async (event) => {
      try {
        const created = await createVolunteerEventNotifications(event);
        await refresh();
        return created;
      } catch (err) {
        setError(err.message ?? 'Failed to create volunteer notifications');
        throw err;
      }
    },
    [refresh],
  );

  const announceTeamMessage = useCallback(async (message) => {
    try {
      return await createTeamMessageNotifications(message);
    } catch (err) {
      setError(err.message ?? 'Failed to create team message notifications');
      throw err;
    }
  }, []);

  const prepareDeletionNotifications = useCallback(async (incident) => {
    try {
      return await createIncidentDeletedNotifications(incident);
    } catch (err) {
      setError(err.message ?? 'Failed to create deletion notifications');
      throw err;
    }
  }, []);

  const rollbackDeletionNotifications = useCallback(
    async (notificationIds) => {
      try {
        return await serviceRemoveNotificationsByIds(notificationIds);
      } catch (err) {
        setError(err.message ?? 'Failed to roll back deletion notifications');
        throw err;
      }
    },
    [],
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

  const removeNotification = useCallback(
    async (notificationId) => {
      if (!user) return false;
      const removed = await serviceRemoveNotification(notificationId, user);
      if (removed) {
        setNotifications((current) =>
          current.filter((notification) => notification.id !== notificationId),
        );
      }
      return removed;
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

  const markTeamChatRead = useCallback(
    async (teamId) => {
      if (!user) return [];
      try {
        const changedIds = await serviceMarkTeamChatNotificationsRead(
          user,
          teamId,
        );
        const changedIdSet = new Set(changedIds);
        setNotifications((current) =>
          current.map((notification) =>
            changedIdSet.has(notification.id)
              ? { ...notification, isRead: true }
              : notification,
          ),
        );
        return changedIds;
      } catch (err) {
        setError(err.message ?? 'Could not mark team notifications as read');
        throw err;
      }
    },
    [user],
  );

  const unreadCount = useMemo(
    () => notifications.filter((notification) => !notification.isRead).length,
    [notifications],
  );

  const value = useMemo(() => ({
    notifications,
    unreadCount,
    isLoading,
    error,
    refresh,
    markRead,
    removeNotification,
    markAllRead,
    markTeamChatRead,
    announceNewIncident,
    announceStatusChange,
    announceVolunteerEvent,
    announceTeamMessage,
    prepareDeletionNotifications,
    rollbackDeletionNotifications,
  }), [
    notifications,
    unreadCount,
    isLoading,
    error,
    refresh,
    markRead,
    removeNotification,
    markAllRead,
    markTeamChatRead,
    announceNewIncident,
    announceStatusChange,
    announceVolunteerEvent,
    announceTeamMessage,
    prepareDeletionNotifications,
    rollbackDeletionNotifications,
  ]);

  return (
    <NotificationsContext.Provider value={value}>
      {children}
    </NotificationsContext.Provider>
  );
};
