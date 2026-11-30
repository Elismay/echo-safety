const NOTIFICATIONS_STORAGE_KEY = 'echo-safety-notifications';

const getLocalStorage = () => {
  if (typeof globalThis === 'undefined') {
    throw new Error('localStorage is not available in this environment');
  }

  let storage;

  try {
    storage = globalThis.localStorage;
  } catch (error) {
    throw new Error('Failed to access localStorage', { cause: error });
  }

  if (!storage) {
    throw new Error('localStorage is not available in this environment');
  }

  return storage;
};

const readNotifications = () => {
  const storage = getLocalStorage();
  const raw = storage.getItem(NOTIFICATIONS_STORAGE_KEY);

  if (raw === null) {
    return { exists: false, data: [] };
  }

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      throw new Error('Stored notifications data is not an array');
    }
    return { exists: true, data: parsed };
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error('Stored notifications data contains invalid JSON', {
        cause: error,
      });
    }
    throw error;
  }
};

const writeNotifications = (notifications) => {
  try {
    getLocalStorage().setItem(
      NOTIFICATIONS_STORAGE_KEY,
      JSON.stringify(notifications),
    );
  } catch (error) {
    throw new Error('Failed to write notifications to storage', {
      cause: error,
    });
  }
};

const getRecipientId = (notification) => {
  const value = notification?.userId ?? notification?.recipientId;
  return value == null || value === '' ? Number.NaN : Number(value);
};

const normalizeNotification = (notification) => {
  if (
    !notification ||
    typeof notification !== 'object' ||
    Array.isArray(notification)
  ) {
    return notification;
  }

  const userId = notification.userId ?? notification.recipientId;
  return userId == null ? notification : { ...notification, userId };
};

const isLegacyDuplicate = (existing, incoming) => {
  if (Number(existing.incidentId) !== Number(incoming.incidentId)) {
    return false;
  }

  if (
    incoming.type === 'new_report' &&
    ['new_report', 'incident.created'].includes(existing.type)
  ) {
    return true;
  }

  if (
    incoming.type === 'report_rejected' &&
    existing.type === 'incident.status_changed'
  ) {
    return /reject/i.test(
      `${existing.title ?? ''} ${existing.message ?? ''}`,
    );
  }

  return false;
};

export const initializeNotifications = async () => {
  const { exists } = readNotifications();
  if (!exists) {
    writeNotifications([]);
  }
};

export const getAllNotifications = async () => {
  return readNotifications().data;
};

export const getNotificationsByRecipient = async (recipientId) => {
  const numericId = Number(recipientId);
  if (!Number.isInteger(numericId)) {
    throw new Error('Invalid notification recipient ID');
  }

  return readNotifications().data
    .filter((notification) => getRecipientId(notification) === numericId)
    .map(normalizeNotification)
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
};

export const createNotifications = async (notifications) => {
  if (!Array.isArray(notifications)) {
    throw new Error('Notifications must be an array');
  }

  const normalized = notifications.map((notification) => {
    if (
      !notification ||
      typeof notification !== 'object' ||
      Array.isArray(notification)
    ) {
      throw new Error('Invalid notification');
    }

    const userId = getRecipientId(notification);
    if (!Number.isInteger(userId)) {
      throw new Error('Invalid notification recipient ID');
    }

    if (typeof notification.id !== 'string' || !notification.id.trim()) {
      throw new Error('Invalid notification ID');
    }

    return { ...notification, userId };
  });

  const current = readNotifications().data;
  const created = [];

  normalized.forEach((notification) => {
    const isDuplicate = [...current, ...created].some((existing) => {
      if (getRecipientId(existing) !== notification.userId) return false;

      if (
        existing.eventKey &&
        existing.eventKey === notification.eventKey
      ) {
        return true;
      }

      return isLegacyDuplicate(existing, notification);
    });

    if (!isDuplicate) created.push(notification);
  });

  if (created.length === 0) return [];

  const updated = [...created, ...current];
  writeNotifications(updated);
  return created;
};

export const markNotificationRead = async (notificationId, recipientId) => {
  if (
    typeof notificationId !== 'string' ||
    notificationId.trim() === ''
  ) {
    throw new Error('Invalid notification ID');
  }

  const numericRecipientId = Number(recipientId);
  if (!Number.isInteger(numericRecipientId)) {
    throw new Error('Invalid notification recipient ID');
  }

  const current = readNotifications().data;
  let changed = false;

  const updated = current.map((notification) => {
    if (
      notification.id === notificationId &&
      getRecipientId(notification) === numericRecipientId
    ) {
      changed = true;
      return { ...notification, isRead: true };
    }
    return notification;
  });

  if (changed) {
    writeNotifications(updated);
  }

  return changed;
};

export const markTeamMessageNotificationsRead = async (
  recipientId,
  teamId,
) => {
  const numericRecipientId = Number(recipientId);
  if (!Number.isInteger(numericRecipientId)) {
    throw new Error('Invalid notification recipient ID');
  }
  if (typeof teamId !== 'string' || !teamId.trim()) {
    throw new Error('Invalid notification team ID');
  }

  const current = readNotifications().data;
  const changedIds = [];
  const updated = current.map((notification) => {
    if (
      notification.type === 'team_message' &&
      getRecipientId(notification) === numericRecipientId &&
      String(notification.metadata?.teamId) === teamId &&
      !notification.isRead
    ) {
      changedIds.push(notification.id);
      return { ...notification, isRead: true };
    }
    return notification;
  });

  if (changedIds.length > 0) writeNotifications(updated);
  return changedIds;
};

export const markAllNotificationsRead = async (recipientId) => {
  const numericRecipientId = Number(recipientId);
  if (!Number.isInteger(numericRecipientId)) {
    throw new Error('Invalid notification recipient ID');
  }

  const current = readNotifications().data;
  const updated = current.map((notification) =>
    getRecipientId(notification) === numericRecipientId
      ? { ...notification, isRead: true }
      : notification,
  );
  writeNotifications(updated);
};

export const deleteNotificationsByIds = async (notificationIds) => {
  if (!Array.isArray(notificationIds)) {
    throw new Error('Notification IDs must be provided as an array');
  }

  const ids = new Set(
    notificationIds.map((id) => {
      if (typeof id !== 'string' || !id.trim()) {
        throw new Error('Invalid notification ID');
      }
      return id;
    }),
  );

  if (ids.size === 0) return 0;

  const current = readNotifications().data;
  const updated = current.filter((notification) => !ids.has(notification.id));
  const removedCount = current.length - updated.length;

  if (removedCount > 0) writeNotifications(updated);
  return removedCount;
};

export const deleteNotificationForRecipient = async (
  notificationId,
  recipientId,
) => {
  if (typeof notificationId !== 'string' || !notificationId.trim()) {
    throw new Error('Invalid notification ID');
  }

  const numericRecipientId = Number(recipientId);
  if (!Number.isInteger(numericRecipientId)) {
    throw new Error('Invalid notification recipient ID');
  }

  const current = readNotifications().data;
  const updated = current.filter(
    (notification) =>
      notification.id !== notificationId ||
      getRecipientId(notification) !== numericRecipientId,
  );
  const removed = updated.length !== current.length;

  if (removed) writeNotifications(updated);
  return removed;
};
