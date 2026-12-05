import {
  AlertCircle,
  AlertTriangle,
  Bell,
  CalendarCheck,
  CheckCircle,
  ClipboardList,
  FileCheck,
  FileX,
  Info,
  MessageCircle,
  RefreshCw,
  Siren,
  UserCheck,
  UserPlus,
  UserX,
  Users,
} from 'lucide-react';
import { hasPermission, PERMISSIONS } from './permissions.js';

const SEVERITY_STYLES = {
  Low: {
    card: 'border-emerald-300/40 bg-emerald-950/55',
    badge: 'border-emerald-300/40 bg-emerald-900/80 text-emerald-100',
    details: 'border-emerald-300/30 bg-emerald-950/40',
    icon: Info,
    iconContainer: 'border-emerald-300/40 bg-emerald-900/80',
    iconColor: 'text-emerald-100',
  },
  Moderate: {
    card: 'border-amber-300/40 bg-amber-950/55',
    badge: 'border-amber-300/40 bg-amber-900/80 text-amber-100',
    details: 'border-amber-300/30 bg-amber-950/40',
    icon: AlertCircle,
    iconContainer: 'border-amber-300/40 bg-amber-900/80',
    iconColor: 'text-amber-100',
  },
  High: {
    card: 'border-orange-300/40 bg-orange-950/55',
    badge: 'border-orange-300/40 bg-orange-900/80 text-orange-100',
    details: 'border-orange-300/30 bg-orange-950/40',
    icon: AlertTriangle,
    iconContainer: 'border-orange-300/40 bg-orange-900/80',
    iconColor: 'text-orange-100',
  },
  Critical: {
    card: 'border-red-300/45 bg-red-950/60',
    badge: 'border-red-300/45 bg-red-900/80 text-red-100',
    details: 'border-red-300/35 bg-red-950/45',
    icon: Siren,
    iconContainer: 'border-red-300/45 bg-red-900/80',
    iconColor: 'text-red-100',
  },
};

const EVENT_PRESENTATIONS = {
  new_report: {
    icon: AlertTriangle,
    iconColor: 'text-orange-200',
    iconContainer: 'border-orange-300/30 bg-orange-400/10',
  },
  'incident.created': {
    icon: AlertTriangle,
    iconColor: 'text-orange-200',
    iconContainer: 'border-orange-300/30 bg-orange-400/10',
  },
  report_status_changed: {
    icon: RefreshCw,
    iconColor: 'text-sky-200',
    iconContainer: 'border-sky-300/30 bg-sky-400/10',
  },
  'incident.status_changed': {
    icon: RefreshCw,
    iconColor: 'text-sky-200',
    iconContainer: 'border-sky-300/30 bg-sky-400/10',
  },
  report_approved: {
    icon: FileCheck,
    iconColor: 'text-emerald-200',
    iconContainer: 'border-emerald-300/30 bg-emerald-400/10',
  },
  report_rejected: {
    icon: FileX,
    iconColor: 'text-rose-200',
    iconContainer: 'border-rose-300/30 bg-rose-400/10',
  },
  report_deleted: {
    icon: FileX,
    iconColor: 'text-rose-200',
    iconContainer: 'border-rose-300/30 bg-rose-400/10',
  },
  team_message: {
    icon: MessageCircle,
    iconColor: 'text-cyan-200',
    iconContainer: 'border-cyan-300/30 bg-cyan-400/10',
  },
  team_membership_added: {
    icon: UserPlus,
    iconColor: 'text-indigo-200',
    iconContainer: 'border-indigo-300/30 bg-indigo-400/10',
  },
  volunteer_team_membership_added: {
    icon: UserPlus,
    iconColor: 'text-indigo-200',
    iconContainer: 'border-indigo-300/30 bg-indigo-400/10',
  },
  application_submitted: {
    icon: Users,
    iconColor: 'text-violet-200',
    iconContainer: 'border-violet-300/30 bg-violet-400/10',
  },
  volunteer_application_submitted: {
    icon: Users,
    iconColor: 'text-violet-200',
    iconContainer: 'border-violet-300/30 bg-violet-400/10',
  },
  application_approved: {
    icon: UserCheck,
    iconColor: 'text-emerald-200',
    iconContainer: 'border-emerald-300/30 bg-emerald-400/10',
  },
  volunteer_application_approved: {
    icon: UserCheck,
    iconColor: 'text-emerald-200',
    iconContainer: 'border-emerald-300/30 bg-emerald-400/10',
  },
  application_rejected: {
    icon: UserX,
    iconColor: 'text-rose-200',
    iconContainer: 'border-rose-300/30 bg-rose-400/10',
  },
  volunteer_application_rejected: {
    icon: UserX,
    iconColor: 'text-rose-200',
    iconContainer: 'border-rose-300/30 bg-rose-400/10',
  },
  assignment_created: {
    icon: ClipboardList,
    iconColor: 'text-violet-200',
    iconContainer: 'border-violet-300/30 bg-violet-400/10',
  },
  volunteer_assignment_created: {
    icon: ClipboardList,
    iconColor: 'text-violet-200',
    iconContainer: 'border-violet-300/30 bg-violet-400/10',
  },
  assignment_cancelled: {
    icon: ClipboardList,
    iconColor: 'text-amber-200',
    iconContainer: 'border-amber-300/30 bg-amber-400/10',
  },
  volunteer_assignment_cancelled: {
    icon: ClipboardList,
    iconColor: 'text-amber-200',
    iconContainer: 'border-amber-300/30 bg-amber-400/10',
  },
  volunteer_assignment_started: {
    icon: RefreshCw,
    iconColor: 'text-sky-200',
    iconContainer: 'border-sky-300/30 bg-sky-400/10',
  },
  offer_submitted: {
    icon: ClipboardList,
    iconColor: 'text-sky-200',
    iconContainer: 'border-sky-300/30 bg-sky-400/10',
  },
  volunteer_offer_submitted: {
    icon: ClipboardList,
    iconColor: 'text-sky-200',
    iconContainer: 'border-sky-300/30 bg-sky-400/10',
  },
  offer_accepted: {
    icon: FileCheck,
    iconColor: 'text-emerald-200',
    iconContainer: 'border-emerald-300/30 bg-emerald-400/10',
  },
  volunteer_offer_accepted: {
    icon: FileCheck,
    iconColor: 'text-emerald-200',
    iconContainer: 'border-emerald-300/30 bg-emerald-400/10',
  },
  offer_rejected: {
    icon: FileX,
    iconColor: 'text-rose-200',
    iconContainer: 'border-rose-300/30 bg-rose-400/10',
  },
  volunteer_offer_rejected: {
    icon: FileX,
    iconColor: 'text-rose-200',
    iconContainer: 'border-rose-300/30 bg-rose-400/10',
  },
  completion_submitted: {
    icon: CheckCircle,
    iconColor: 'text-emerald-200',
    iconContainer: 'border-emerald-300/30 bg-emerald-400/10',
  },
  volunteer_completion_submitted: {
    icon: CheckCircle,
    iconColor: 'text-emerald-200',
    iconContainer: 'border-emerald-300/30 bg-emerald-400/10',
  },
  completion_confirmed: {
    icon: CheckCircle,
    iconColor: 'text-emerald-200',
    iconContainer: 'border-emerald-300/30 bg-emerald-400/10',
  },
  volunteer_completion_confirmed: {
    icon: CheckCircle,
    iconColor: 'text-emerald-200',
    iconContainer: 'border-emerald-300/30 bg-emerald-400/10',
  },
  volunteer_additional_information_requested: {
    icon: RefreshCw,
    iconColor: 'text-amber-200',
    iconContainer: 'border-amber-300/30 bg-amber-400/10',
  },
  availability_changed: {
    icon: CalendarCheck,
    iconColor: 'text-sky-200',
    iconContainer: 'border-sky-300/30 bg-sky-400/10',
  },
  volunteer_availability_changed: {
    icon: CalendarCheck,
    iconColor: 'text-sky-200',
    iconContainer: 'border-sky-300/30 bg-sky-400/10',
  },
  volunteer_incident_assistance_review: {
    icon: AlertTriangle,
    iconColor: 'text-amber-200',
    iconContainer: 'border-amber-300/30 bg-amber-400/10',
  },
};

const DEFAULT_PRESENTATION = {
  icon: Bell,
  iconColor: 'text-rain-mist',
  iconContainer: 'border-rain-mist/25 bg-rain-blue/15',
};

const SAFE_NOTIFICATION_ROUTES = new Set([
  '/volunteers',
  '/assistance',
  '/admin/volunteers',
  '/admin/reports',
]);

const INCIDENT_REPORT_TYPES = new Set([
  'new_report',
  'report_rejected',
  'report_status_changed',
  'report_deleted',
  'incident.created',
  'incident.status_changed',
]);

const getQueryPath = (path, params) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value != null && String(value).trim() !== '') {
      search.set(key, String(value));
    }
  });
  const query = search.toString();
  return query ? `${path}?${query}` : path;
};

const getEntityId = (notification, key) =>
  notification?.metadata?.[key] ?? null;

export const getNotificationSeverity = (notification) => {
  const metadata = notification?.metadata;
  const isIncidentRelated =
    notification?.incidentId != null ||
    metadata?.incidentId != null ||
    metadata?.incident != null;

  if (!isIncidentRelated) return null;

  const severity = metadata?.severity ?? metadata?.incident?.severity;
  return Object.keys(SEVERITY_STYLES).find(
    (level) => level.toLowerCase() === String(severity ?? '').toLowerCase(),
  ) ?? null;
};

export const getSeverityStyles = (severity) =>
  SEVERITY_STYLES[severity] ?? null;

export const getNotificationPresentation = (notification) => {
  const type = notification?.type;
  const status = String(notification?.metadata?.status ?? '').toLowerCase();

  if (
    ['report_status_changed', 'incident.status_changed'].includes(type) &&
    ['approved', 'verified'].includes(status)
  ) {
    return EVENT_PRESENTATIONS.report_approved;
  }
  if (
    ['report_status_changed', 'incident.status_changed'].includes(type) &&
    status === 'rejected'
  ) {
    return EVENT_PRESENTATIONS.report_rejected;
  }

  return EVENT_PRESENTATIONS[type] ?? DEFAULT_PRESENTATION;
};

export const getNotificationNavigationPath = (notification, user) => {
  const metadata = notification?.metadata ?? {};
  const type = notification?.type;
  const canManageIncidents = hasPermission(user, PERMISSIONS.INCIDENTS_VIEW);
  const canManageVolunteers = hasPermission(user, PERMISSIONS.VOLUNTEERS_VIEW);
  const incidentId = notification?.incidentId ?? metadata.incidentId;

  if (INCIDENT_REPORT_TYPES.has(type)) {
    if (type === 'report_deleted' || incidentId == null) return null;
    return canManageIncidents
      ? getQueryPath('/admin/reports', { incidentId })
      : `/reports/${encodeURIComponent(String(incidentId))}`;
  }

  if (type === 'team_message') {
    const teamId = metadata.teamId;
    if (teamId == null || String(teamId).trim() === '') return null;
    return getQueryPath('/assistance', {
      teamId,
      messageId: metadata.messageId,
    });
  }

  if (
    type === 'application_submitted' ||
    type === 'application_approved' ||
    type === 'application_rejected' ||
    type === 'volunteer_application_submitted' ||
    type === 'volunteer_application_approved' ||
    type === 'volunteer_application_rejected'
  ) {
    const applicationId = getEntityId(notification, 'applicationId');
    return canManageVolunteers
      ? getQueryPath('/admin/volunteers', {
          tab: 'applications',
          applicationId,
        })
      : getQueryPath('/volunteers', { applicationId });
  }

  if (
    type === 'offer_submitted' ||
    type === 'offer_accepted' ||
    type === 'offer_rejected' ||
    type === 'volunteer_offer_submitted' ||
    type === 'volunteer_offer_accepted' ||
    type === 'volunteer_offer_rejected'
  ) {
    return getQueryPath('/assistance', {
      offerId: getEntityId(notification, 'offerId'),
    });
  }

  if (
    type === 'assignment_created' ||
    type === 'assignment_cancelled' ||
    type === 'assignment_started' ||
    type === 'volunteer_assignment_created' ||
    type === 'volunteer_assignment_cancelled' ||
    type === 'volunteer_assignment_started'
  ) {
    return getQueryPath('/assistance', {
      assignmentId: getEntityId(notification, 'assignmentId'),
    });
  }

  if (
    type === 'completion_submitted' ||
    type === 'completion_confirmed' ||
    type === 'additional_information_requested' ||
    type === 'volunteer_completion_submitted' ||
    type === 'volunteer_completion_confirmed' ||
    type === 'volunteer_additional_information_requested'
  ) {
    const completionId = getEntityId(notification, 'completionId');
    const assignmentId = getEntityId(notification, 'assignmentId');
    return canManageVolunteers
      ? getQueryPath('/admin/volunteers', {
          tab: 'completions',
          completionId,
        })
      : getQueryPath('/assistance', { assignmentId, completionId });
  }

  if (type === 'team_membership_added' || type === 'volunteer_team_membership_added') {
    return getQueryPath('/assistance', {
      teamId: getEntityId(notification, 'teamId'),
      view: 'details',
    });
  }

  if (type === 'incident_assistance_review' || type === 'volunteer_incident_assistance_review') {
    return getQueryPath('/assistance', {
      reviewId: getEntityId(notification, 'reviewId'),
      incidentId: getEntityId(notification, 'incidentId'),
    });
  }

  if (
    type === 'volunteer_status_changed' ||
    type === 'volunteer_availability_changed' ||
    type === 'availability_changed'
  ) {
    const volunteerId = getEntityId(notification, 'volunteerId');
    return canManageVolunteers
      ? getQueryPath('/admin/volunteers', {
          tab: 'roster',
          volunteerId,
        })
      : getQueryPath('/volunteers', { volunteerId });
  }

  if (!SAFE_NOTIFICATION_ROUTES.has(metadata.route)) return null;
  if (metadata.route === '/admin/reports' && !canManageIncidents) return null;
  if (metadata.route === '/admin/volunteers' && !canManageVolunteers) {
    return '/volunteers';
  }
  if (metadata.route === '/volunteers' && canManageVolunteers) {
    return '/admin/volunteers';
  }
  return metadata.route;
};

export const isIncidentReportNotification = (notification) =>
  INCIDENT_REPORT_TYPES.has(notification?.type);
