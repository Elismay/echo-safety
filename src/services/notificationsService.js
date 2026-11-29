import {
  initializeNotifications as adapterInitializeNotifications,
  getNotificationsByRecipient,
  createNotifications,
  markNotificationRead as adapterMarkNotificationRead,
  markAllNotificationsRead as adapterMarkAllNotificationsRead,
} from '../data/adapters/notificationsAdapter';
import {
  getAllUsers as adapterGetAllUsers,
  getUserById,
} from '../data/adapters/usersAdapter';

const normalizeId = (value) => {
  const id = Number(value);
  return Number.isInteger(id) ? id : null;
};

const createId = () => {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
};

export const initializeNotifications = async () => {
  await adapterInitializeNotifications();
};

export const getNotificationsForUser = async (user) => {
  const recipientId = normalizeId(user?.id);
  if (!user || recipientId === null) {
    throw new Error('A valid authenticated user is required');
  }
  return getNotificationsByRecipient(recipientId);
};

export const createNewIncidentNotifications = async (
  incident,
  creatorId,
) => {
  if (!incident || Number.isInteger(Number(incident.id)) === false) {
    throw new Error('Invalid incident for notification');
  }

  const excludedId = normalizeId(creatorId);
  if (excludedId === null) {
    throw new Error('Invalid incident creator');
  }

  const users = await adapterGetAllUsers();
  const recipients = users.filter(
    (user) =>
      (user.role === 'user' || user.role === 'admin') &&
      normalizeId(user.id) !== excludedId,
  );

  const createdAt = new Date().toISOString();
  const notifications = recipients.map((recipient) => ({
    id: createId(),
    recipientId: recipient.id,
    type: 'incident.created',
    title: 'New incident reported',
    message: `New incident reported: ${incident.title || 'Untitled incident'}.`,
    incidentId: incident.id,
    createdAt,
    isRead: false,
  }));

  if (notifications.length === 0) return [];
  return createNotifications(notifications);
};

export const createIncidentStatusNotification = async (
  incident,
  previousStatus,
) => {
  if (!incident) {
    throw new Error('Incident is required');
  }

  const recipientId = normalizeId(incident.reporterId);
  if (recipientId === null) {
    throw new Error('Incident reporter is invalid');
  }

  const nextStatus = String(incident.status || 'Pending').trim();
  const normalizedPrevious = String(previousStatus || '').trim();

  if (normalizedPrevious === nextStatus) {
    return [];
  }

  const reporter = await getUserById(recipientId);
  if (!reporter) {
    return [];
  }

  const rejectionReason =
    nextStatus.toLowerCase() === 'rejected'
      ? String(incident.rejectionReason || '').trim()
      : null;

  const message =
    nextStatus.toLowerCase() === 'rejected'
      ? `Your incident report #${incident.id} has been rejected. Reason: ${rejectionReason}`
      : `The incident report #${incident.id} has been updated to ${nextStatus}.`;

  const notification = {
    id: createId(),
    recipientId,
    type: 'incident.status_changed',
    title:
      nextStatus.toLowerCase() === 'rejected'
        ? 'Incident report rejected'
        : 'Incident status updated',
    message,
    incidentId: incident.id,
    createdAt: new Date().toISOString(),
    isRead: false,
    ...(rejectionReason ? { rejectionReason } : {}),
  };

  return createNotifications([notification]);
};

export const markNotificationRead = async (notificationId, user) => {
  const recipientId = normalizeId(user?.id);
  if (!user || recipientId === null) {
    throw new Error('A valid authenticated user is required');
  }
  return adapterMarkNotificationRead(notificationId, recipientId);
};

export const markAllNotificationsRead = async (user) => {
  const recipientId = normalizeId(user?.id);
  if (!user || recipientId === null) {
    throw new Error('A valid authenticated user is required');
  }
  await adapterMarkAllNotificationsRead(recipientId);
};
