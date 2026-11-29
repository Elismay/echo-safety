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
    .filter((notification) => Number(notification.recipientId) === numericId)
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
};

export const createNotifications = async (notifications) => {
  if (!Array.isArray(notifications)) {
    throw new Error('Notifications must be an array');
  }

  const current = readNotifications().data;
  const updated = [...notifications, ...current];
  writeNotifications(updated);
  return notifications;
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
      Number(notification.recipientId) === numericRecipientId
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

export const markAllNotificationsRead = async (recipientId) => {
  const numericRecipientId = Number(recipientId);
  if (!Number.isInteger(numericRecipientId)) {
    throw new Error('Invalid notification recipient ID');
  }

  const current = readNotifications().data;
  const updated = current.map((notification) =>
    Number(notification.recipientId) === numericRecipientId
      ? { ...notification, isRead: true }
      : notification,
  );
  writeNotifications(updated);
};
