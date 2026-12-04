import {
  initializeNotifications as adapterInitializeNotifications,
  getAllNotifications,
  getNotificationsByRecipient,
  createNotifications,
  deleteNotificationsByIds,
  deleteNotificationForRecipient,
  markNotificationRead as adapterMarkNotificationRead,
  markTeamMessageNotificationsRead as adapterMarkTeamMessageNotificationsRead,
  markAllNotificationsRead as adapterMarkAllNotificationsRead,
} from '../data/adapters/notificationsAdapter';
import { getVolunteerRecords } from '../data/adapters/volunteersAdapter';
import {
  getAllUsers as adapterGetAllUsers,
  getUserById,
} from '../data/adapters/usersAdapter';
import { hasPermission, PERMISSIONS } from '../utils/permissions';

const normalizeId = (value) => {
  if (value == null || value === '') return null;
  const id = Number(value);
  return Number.isInteger(id) ? id : null;
};

const createId = () => {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
};

const SEVERITY_LEVELS = ['Low', 'Moderate', 'High', 'Critical'];

const getIncidentMetadata = (incident, overrides = {}) => {
  const latitude = Number(incident.latitude);
  const longitude = Number(incident.longitude);
  const coordinates =
    incident.latitude != null &&
    incident.longitude != null &&
    incident.latitude !== '' &&
    incident.longitude !== '' &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude)
      ? { latitude, longitude }
      : null;

  return {
    title: incident.title || 'Untitled report',
    type: incident.type ?? null,
    location: incident.location ?? null,
    severity: SEVERITY_LEVELS.includes(incident.severity)
      ? incident.severity
      : 'Not classified',
    status: incident.status || 'Pending',
    reportedAt: incident.createdAt ?? null,
    coordinates,
    ...overrides,
  };
};

const formatReportDetails = (metadata) =>
  `Type: ${metadata.type || 'Unknown'}. Location: ${
    metadata.location || 'Unknown location'
  }. Severity: ${metadata.severity}.`;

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

export const createNewIncidentNotifications = async (incident) => {
  if (
    !incident ||
    incident.id == null ||
    !Number.isInteger(Number(incident.id))
  ) {
    throw new Error('Invalid incident for notification');
  }

  const users = await adapterGetAllUsers();
  const recipients = users.filter(
    (user) =>
      (user?.role === 'user' ||
        hasPermission(user, PERMISSIONS.INCIDENTS_VIEW)) &&
      user?.isActive !== false &&
      !user?.deletedAt &&
      normalizeId(user?.id) !== null,
  );

  const createdAt = incident.createdAt ?? new Date().toISOString();
  const metadata = getIncidentMetadata(incident);
  const notifications = recipients.map((recipient) => ({
    id: createId(),
    userId: normalizeId(recipient.id),
    type: 'new_report',
    title: 'New incident reported',
    message: `A new incident has been reported: "${metadata.title}". ${formatReportDetails(metadata)} Reported: ${createdAt}.`,
    incidentId: incident.id,
    createdAt,
    isRead: false,
    eventKey: `new_report:${incident.id}`,
    metadata,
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
  if (
    !reporter ||
    reporter.isActive === false ||
    reporter.deletedAt
  ) {
    return [];
  }

  const rejectionReason =
    nextStatus.toLowerCase() === 'rejected'
      ? String(incident.rejectionReason || '').trim()
      : null;

  if (nextStatus.toLowerCase() === 'rejected' && !rejectionReason) {
    throw new Error('A rejection reason is required for the notification.');
  }

  const createdAt = new Date().toISOString();
  const isRejected = nextStatus.toLowerCase() === 'rejected';
  const metadata = getIncidentMetadata(incident, {
    status: nextStatus,
    ...(isRejected
      ? { rejectionReason, rejectedAt: createdAt }
      : {}),
  });
  const message = isRejected
    ? `Your report "${metadata.title}" has been rejected. ${formatReportDetails(metadata)} Status: Rejected. Rejection reason: ${rejectionReason}`
    : `Your report "${metadata.title}" status changed to ${nextStatus}. ${formatReportDetails(metadata)}`;
  const eventKey = isRejected
    ? `report_rejected:${incident.id}:${incident.reviewedAt ?? ''}:${rejectionReason}`
    : `report_status_changed:${incident.id}:${normalizedPrevious}:${nextStatus}:${incident.reviewedAt ?? ''}`;

  const notification = {
    id: createId(),
    userId: recipientId,
    type: isRejected ? 'report_rejected' : 'report_status_changed',
    title: isRejected
      ? 'Your report has been rejected'
      : 'Incident status updated',
    message,
    incidentId: incident.id,
    createdAt,
    isRead: false,
    eventKey,
    metadata,
  };

  return createNotifications([notification]);
};

export const createIncidentDeletedNotifications = async (incident) => {
  if (
    !incident ||
    incident.id == null ||
    !Number.isInteger(Number(incident.id))
  ) {
    throw new Error('Invalid incident for deletion notification');
  }

  if (!SEVERITY_LEVELS.includes(incident.severity)) {
    throw new Error('Classify incident severity before creating a deletion notification.');
  }

  const users = await adapterGetAllUsers();
  const recipients = users.filter(
    (user) =>
      (user?.role === 'user' ||
        hasPermission(user, PERMISSIONS.INCIDENTS_VIEW)) &&
      user?.isActive !== false &&
      !user?.deletedAt &&
      normalizeId(user?.id) !== null,
  );
  const deletedAt = new Date().toISOString();
  const metadata = getIncidentMetadata(incident, {
    status: 'Deleted',
    deletedAt,
  });
  const notifications = recipients.map((recipient) => ({
    id: createId(),
    userId: normalizeId(recipient.id),
    type: 'report_deleted',
    title: 'An incident report has been deleted',
    message: `An incident report has been deleted: "${metadata.title}". ${formatReportDetails(metadata)} Deleted: ${deletedAt}.`,
    incidentId: incident.id,
    createdAt: deletedAt,
    isRead: false,
    eventKey: `report_deleted:${incident.id}`,
    metadata,
  }));

  if (notifications.length === 0) return [];
  return createNotifications(notifications);
};

const VOLUNTEER_EVENTS = {
  application_submitted: {
    title: 'Volunteer application received',
    route: '/admin/volunteers',
    audience: 'admins',
  },
  application_approved: {
    title: 'Your volunteer application was approved',
    route: '/volunteers',
    audience: 'volunteer',
  },
  application_rejected: {
    title: 'Your volunteer application needs attention',
    route: '/volunteers',
    audience: 'volunteer',
  },
  offer_submitted: {
    title: 'New assistance offer',
    route: '/assistance',
    audience: 'admins',
  },
  offer_accepted: {
    title: 'Your assistance offer was accepted',
    route: '/assistance',
    audience: 'volunteer',
  },
  offer_rejected: {
    title: 'Your assistance offer was declined',
    route: '/assistance',
    audience: 'volunteer',
  },
  assignment_created: {
    title: 'You have a new assistance assignment',
    route: '/assistance',
    audience: 'volunteer',
  },
  assignment_started: {
    title: 'A volunteer started an assignment',
    route: '/admin/volunteers?tab=completions',
    audience: 'admins',
  },
  team_membership_added: {
    title: 'You have been added to a response team',
    route: '/assistance',
    audience: 'volunteer',
  },
  assignment_cancelled: {
    title: 'An assistance assignment was cancelled',
    route: '/assistance',
    audience: 'volunteer',
  },
  completion_submitted: {
    title: 'Assignment completion needs review',
    route: '/admin/volunteers',
    audience: 'admins',
  },
  completion_confirmed: {
    title: 'Assignment completion confirmed',
    route: '/assistance',
    audience: 'volunteer',
  },
  additional_information_requested: {
    title: 'Additional completion information requested',
    route: '/assistance',
    audience: 'volunteer',
  },
  incident_assistance_review: {
    title: 'Incident assistance requires review',
    route: '/admin/volunteers',
    audience: 'admins',
  },
};

export const createVolunteerEventNotifications = async (event) => {
  if (!event || typeof event !== 'object' || Array.isArray(event)) {
    throw new Error('Volunteer notification event is required');
  }
  const config = VOLUNTEER_EVENTS[event.type];
  if (!config) throw new Error('Unsupported volunteer notification event');
  if (
    typeof event.eventKey !== 'string' ||
    !event.eventKey.trim() ||
    typeof event.message !== 'string' ||
    !event.message.trim()
  ) {
    throw new Error('Volunteer notification event key and message are required');
  }

  const users = await adapterGetAllUsers();
  let recipients;
  if (config.audience === 'admins') {
    recipients = users.filter(
      (user) =>
        hasPermission(user, PERMISSIONS.VOLUNTEERS_VIEW) &&
        user?.isActive !== false &&
        !user?.deletedAt &&
        normalizeId(user?.id) !== null,
    );
  } else {
    const recipientId = normalizeId(event.volunteerId);
    if (recipientId === null) throw new Error('Invalid volunteer notification recipient');
    const recipient = users.find(
      (user) =>
        normalizeId(user?.id) === recipientId &&
        user?.role === 'user' &&
        user?.isActive !== false &&
        !user?.deletedAt,
    );
    recipients = recipient ? [recipient] : [];
  }

  const createdAt = event.createdAt ?? new Date().toISOString();
  const metadata = {
    ...(event.metadata && typeof event.metadata === 'object'
      ? event.metadata
      : {}),
    ...(event.volunteerId != null
      ? { volunteerId: event.volunteerId }
      : {}),
    route: config.route,
  };
  const notifications = recipients.map((recipient) => ({
    id: createId(),
    userId: normalizeId(recipient.id),
    type: `volunteer_${event.type}`,
    title: config.title,
    message: event.message.trim(),
    incidentId:
      event.incidentId != null && Number.isInteger(Number(event.incidentId))
        ? Number(event.incidentId)
        : null,
    createdAt,
    isRead: false,
    eventKey: `volunteer:${event.eventKey}`,
    metadata,
  }));
  if (notifications.length === 0) return [];
  return createNotifications(notifications);
};

export const createTeamMessageNotifications = async (message) => {
  if (
    !message ||
    typeof message !== 'object' ||
    typeof message.id !== 'string' ||
    !message.id.trim() ||
    typeof message.teamId !== 'string' ||
    !message.teamId.trim() ||
    !Number.isInteger(Number(message.senderId)) ||
    typeof message.content !== 'string' ||
    !message.content.trim()
  ) {
    throw new Error('Invalid team message for notifications');
  }

  const [teams, users] = await Promise.all([
    getVolunteerRecords('teams'),
    adapterGetAllUsers(),
  ]);
  const team = teams.find((item) => item.id === message.teamId);
  if (!team) throw new Error('Team not found for message notification');

  const senderId = normalizeId(message.senderId);
  const sender = users.find((item) => normalizeId(item?.id) === senderId);
  const senderIsMember = (team.volunteerIds ?? []).some(
    (volunteerId) => Number(volunteerId) === senderId,
  );
  const senderCanAccess =
    hasPermission(sender, PERMISSIONS.VOLUNTEERS_VIEW) ||
    (sender?.role === 'user' &&
      sender?.volunteerStatus === 'approved' &&
      senderIsMember);
  if (
    !sender ||
    sender.isActive === false ||
    sender.deletedAt ||
    !senderCanAccess
  ) {
    throw new Error('Team message sender no longer has access to this team');
  }

  const recipients = users.filter((recipient) => {
    const recipientId = normalizeId(recipient?.id);
    if (
      recipientId === null ||
      recipientId === senderId ||
      recipient.isActive === false ||
      recipient.deletedAt
    ) {
      return false;
    }

    if (hasPermission(recipient, PERMISSIONS.VOLUNTEERS_VIEW)) return true;
    return (
      recipient.role === 'user' &&
      recipient.volunteerStatus === 'approved' &&
      (team.volunteerIds ?? []).some(
        (volunteerId) => Number(volunteerId) === recipientId,
      )
    );
  });

  const normalizedMessage = message.content.trim().replace(/\s+/g, ' ');
  const messagePreview =
    normalizedMessage.length > 120
      ? `${normalizedMessage.slice(0, 117).trimEnd()}...`
      : normalizedMessage;
  const senderName = sender.name || message.senderName || 'A team member';
  const createdAt = message.createdAt ?? new Date().toISOString();
  const notifications = recipients.map((recipient) => ({
    id: createId(),
    userId: normalizeId(recipient.id),
    type: 'team_message',
    title: `New message in ${team.name}`,
    message: `${senderName} in ${team.name}: "${messagePreview}"`,
    incidentId: null,
    createdAt,
    isRead: false,
    eventKey: `team_message:${message.id}`,
    metadata: {
      route: '/assistance',
      teamId: team.id,
      teamName: team.name,
      messageId: message.id,
      senderId,
      senderName,
      messagePreview,
    },
  }));

  if (notifications.length === 0) return [];
  return createNotifications(notifications);
};

export const markTeamChatNotificationsRead = async (user, teamId) => {
  const recipientId = normalizeId(user?.id);
  if (!user || recipientId === null) {
    throw new Error('A valid authenticated user is required');
  }
  if (typeof teamId !== 'string' || !teamId.trim()) {
    throw new Error('Invalid notification team ID');
  }

  const [actor, teams] = await Promise.all([
    getUserById(recipientId),
    getVolunteerRecords('teams'),
  ]);
  const team = teams.find((item) => item.id === teamId);
  if (
    !actor ||
    actor.isActive === false ||
    actor.deletedAt ||
    !team
  ) {
    throw new Error('You do not have access to this team chat');
  }

  const isCurrentMember = (team.volunteerIds ?? []).some(
    (volunteerId) => Number(volunteerId) === recipientId,
  );
  if (
    !hasPermission(actor, PERMISSIONS.VOLUNTEERS_VIEW) &&
    (actor.role !== 'user' ||
      actor.volunteerStatus !== 'approved' ||
      !isCurrentMember)
  ) {
    throw new Error('You do not have access to this team chat');
  }

  return adapterMarkTeamMessageNotificationsRead(recipientId, team.id);
};

export const removeTeamNotifications = async (user, teamId) => {
  const recipientId = normalizeId(user?.id);
  if (!user || recipientId === null) {
    throw new Error('A valid authenticated user is required');
  }
  if (typeof teamId !== 'string' || !teamId.trim()) {
    throw new Error('Invalid notification team ID');
  }
  const actor = await getUserById(recipientId);
  if (!hasPermission(actor, PERMISSIONS.VOLUNTEERS_MANAGE)) {
    throw new Error('Only administrators can remove team notifications');
  }

  const notifications = await getAllNotifications();
  const notificationIds = notifications
    .filter((notification) => String(notification.metadata?.teamId) === teamId)
    .map((notification) => notification.id);
  if (notificationIds.length) {
    await deleteNotificationsByIds(notificationIds);
  }
  return notificationIds;
};

export const removeNotificationsByIds = async (notificationIds) =>
  deleteNotificationsByIds(notificationIds);

export const removeNotification = async (notificationId, user) => {
  const recipientId = normalizeId(user?.id);
  if (!user || recipientId === null) {
    throw new Error('A valid authenticated user is required');
  }
  if (typeof notificationId !== 'string' || !notificationId.trim()) {
    throw new Error('Invalid notification ID');
  }
  return deleteNotificationForRecipient(notificationId, recipientId);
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

export const createAccountManagementNotification = async ({
  userId,
  type,
  reason,
  blockedUntil,
}) => {
  const recipientId = normalizeId(userId);
  if (recipientId === null) throw new Error('Invalid account notification recipient');
  const recipient = await getUserById(recipientId);
  if (!recipient || recipient.deletedAt) return [];
  const blocked = type === 'account_blocked';
  const createdAt = new Date().toISOString();
  return createNotifications([{
    id: createId(),
    userId: recipientId,
    type,
    title: blocked ? 'Your account was temporarily blocked' : 'Your account was unblocked',
    message: blocked
      ? `Your account is temporarily blocked until ${blockedUntil}.${reason ? ` Reason: ${reason}` : ''}`
      : 'Your account has been restored to active status.',
    incidentId: null,
    createdAt,
    isRead: false,
    eventKey: `${type}:${recipientId}:${createdAt}`,
    metadata: {
      route: '/dashboard',
      blockedUntil: blockedUntil ?? null,
      reason: reason ?? null,
    },
  }]);
};
