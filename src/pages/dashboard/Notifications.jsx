import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bell, CheckCheck, Circle, Clock3, MapPin } from 'lucide-react';
import { useNotifications } from '../../context/notificationsContext';
import { useIncidents } from '../../context/incidentsContext';
import Alert from '../../components/common/Alert';
import EmptyState from '../../components/common/EmptyState';
import Spinner from '../../components/common/Spinner';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import { useAuth } from '../../hooks/useAuth';
import {
  isIncidentReportNotification,
  getNotificationNavigationPath,
  getNotificationPresentation,
  getNotificationSeverity,
  getSeverityStyles,
} from '../../utils/notificationPresentation';

const formatTimestamp = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Unknown time';

  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
};

const Notifications = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const shouldReduceMotion = useReducedMotion();
  const { getById } = useIncidents();
  const [openedNotification, setOpenedNotification] = useState(null);
  const [interactionError, setInteractionError] = useState(null);
  const handledNotificationId = useRef(null);
  const {
    notifications,
    unreadCount,
    isLoading,
    error,
    markRead,
    markAllRead,
  } = useNotifications();
  const openedSeverityStyles = openedNotification
    ? getSeverityStyles(getNotificationSeverity(openedNotification))
    : null;
  const openedPresentation = openedNotification
    ? getNotificationPresentation(openedNotification)
    : null;
  const OpenedNotificationIcon = openedPresentation?.icon;
  const OpenedSeverityIcon = openedSeverityStyles?.icon;
  const requestedNotificationId = searchParams.get('notificationId');

  useEffect(() => {
    if (!requestedNotificationId) {
      handledNotificationId.current = null;
      return;
    }
    if (isLoading || handledNotificationId.current === requestedNotificationId) {
      return;
    }
    handledNotificationId.current = requestedNotificationId;

    const notification = notifications.find(
      (item) => item.id === requestedNotificationId,
    );
    const clearNotificationQuery = () =>
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          next.delete('notificationId');
          return next;
        },
        { replace: true },
      );

    void Promise.resolve().then(async () => {
      if (!notification) {
        setInteractionError('This notification is no longer available.');
        clearNotificationQuery();
        return;
      }

      try {
        if (!notification.isRead) await markRead(notification.id);
        setOpenedNotification(notification);
      } catch (err) {
        setInteractionError(err.message ?? 'Could not open this notification.');
      } finally {
        clearNotificationQuery();
      }
    });
  }, [
    isLoading,
    markRead,
    notifications,
    requestedNotificationId,
    setSearchParams,
  ]);

  const handleNotificationClick = async (notification) => {
    setInteractionError(null);

    try {
      if (!notification.isRead) {
        await markRead(notification.id);
      }

      if (notification.type === 'report_deleted') {
        setOpenedNotification(notification);
        return;
      }

      let incident = null;
      if (isIncidentReportNotification(notification)) {
        if (notification.incidentId == null) {
          setOpenedNotification(notification);
          return;
        }
        const numericId = Number(notification.incidentId);
        const incidentId = Number.isInteger(numericId)
          ? numericId
          : notification.incidentId;
        incident = await getById(incidentId);
        if (!incident) {
          setOpenedNotification(notification);
          return;
        }
      }

      const notificationRoute = getNotificationNavigationPath(
        notification,
        user,
      );
      if (notificationRoute) {
        navigate(notificationRoute, {
          state: {
            from: {
              pathname: location.pathname,
              search: location.search,
              hash: location.hash,
            },
          },
        });
        return;
      }

      if (incident) {
        navigate(`/reports/${incident.id}`, {
          state: {
            from: {
              pathname: location.pathname,
              search: location.search,
              hash: location.hash,
            },
          },
        });
        return;
      }

      setOpenedNotification(notification);
    } catch (err) {
      setInteractionError(err.message ?? 'Could not open this notification.');
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[420px] items-center justify-center">
        <Spinner size="lg" label="Loading notifications..." />
      </div>
    );
  }

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="mx-auto max-w-5xl space-y-5"
    >
      <header className="relative overflow-hidden rounded-[24px] border border-rain-mist/20 bg-[#18344C]/78 px-5 py-5 backdrop-blur-2xl shadow-[0_18px_50px_rgba(6,20,35,0.18)] sm:px-7">
        <div className="absolute inset-y-0 left-0 w-1 bg-rain-mist/70" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-rain-mist/20 bg-rain-blue/20 text-rain-mist">
              <Bell className="h-5 w-5 dashboard-icon-glow" />
            </div>
            <div>
              <p className="text-xs font-medium text-rain-mist">Communication center</p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight text-fog-silver">
                Notifications
              </h1>
              <p className="mt-1 text-sm text-cloud-grey">
                {unreadCount > 0
                  ? `${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}`
                  : 'You are all caught up'}
              </p>
            </div>
          </div>

          <Button
            variant="secondary"
            onClick={markAllRead}
            disabled={unreadCount === 0}
            className="border-rain-mist/20 bg-rain-blue/10"
          >
            <CheckCheck className="h-4 w-4 dashboard-icon-glow" />
            Mark all as read
          </Button>
        </div>
      </header>

      {error && (
        <Alert type="error" title="Notification error">
          {error}
        </Alert>
      )}

      {interactionError && (
        <Alert type="error" title="Could not open notification">
          {interactionError}
        </Alert>
      )}

      {notifications.length === 0 ? (
        <EmptyState
          title="No notifications"
          description="New report and status updates will appear here."
          icon={<Bell className="h-7 w-7" />}
        />
      ) : (
        <div className="space-y-3">
          <AnimatePresence initial={false}>
            {notifications.map((notification) => {
              const severityStyles = getSeverityStyles(
                getNotificationSeverity(notification),
              );
              const presentation = getNotificationPresentation(notification);
              const NotificationIcon = presentation.icon;
              const SeverityIcon = severityStyles?.icon;
              const surface =
                severityStyles?.card ??
                (notification.isRead
                  ? 'border-rain-mist/15 bg-[#163047]/72'
                  : 'border-rain-mist/35 bg-[#1D3E5A]/82');

              return (
                <motion.article
                  key={notification.id}
                  layout={!shouldReduceMotion}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`rounded-[20px] border p-4 backdrop-blur-xl transition-colors ${surface} ${
                    !notification.isRead
                      ? 'shadow-[0_14px_34px_rgba(6,20,35,0.16)]'
                      : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleNotificationClick(notification)}
                    className="flex w-full items-start gap-3 text-left"
                  >
                    <div className="mt-1 shrink-0">
                      {notification.isRead ? (
                        <Circle className="h-3 w-3 text-cloud-grey" />
                      ) : (
                        <span className="block h-2.5 w-2.5 rounded-full bg-rain-mist" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            aria-hidden="true"
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                              severityStyles?.iconContainer ??
                              presentation.iconContainer
                            }`}
                          >
                            <NotificationIcon
                              className={`h-4 w-4 ${
                                severityStyles?.iconColor ??
                                presentation.iconColor
                              }`}
                            />
                          </span>
                          <h2 className="font-semibold text-fog-silver">
                            {notification.title}
                          </h2>
                        </div>
                        {severityStyles && (
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${severityStyles.badge}`}
                          >
                            <SeverityIcon className="h-3.5 w-3.5" />
                            {getNotificationSeverity(notification)} severity
                          </span>
                        )}
                      </div>
                      <p
                        className={`mt-1 text-sm leading-6 ${
                          severityStyles ? 'text-fog-silver' : 'text-cloud-grey'
                        }`}
                      >
                        {notification.message}
                      </p>
                      <p className="mt-2 flex items-center gap-1.5 text-xs text-cloud-grey">
                        <Clock3 className="h-3.5 w-3.5" />
                        {formatTimestamp(notification.createdAt)}
                      </p>
                    </div>
                  </button>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      <Modal
        isOpen={Boolean(openedNotification)}
        onClose={() => setOpenedNotification(null)}
        title={openedNotification?.title || 'Notification details'}
        className="max-w-xl"
      >
        {openedNotification && (() => {
          const metadata = openedNotification.metadata ?? {};
          const rejectionReason =
            metadata.rejectionReason ?? openedNotification.rejectionReason;
          const eventTime =
            metadata.deletedAt ??
            metadata.rejectedAt ??
            openedNotification.createdAt;

          return (
            <div className="space-y-5">
              {OpenedNotificationIcon && (
                <div
                  aria-hidden="true"
                  className={`flex h-11 w-11 items-center justify-center rounded-xl border ${
                    openedSeverityStyles?.iconContainer ??
                    openedPresentation.iconContainer
                  }`}
                >
                  <OpenedNotificationIcon
                    className={`h-5 w-5 ${
                      openedSeverityStyles?.iconColor ??
                      openedPresentation.iconColor
                    }`}
                  />
                </div>
              )}
              {metadata.title && (
                <h3 className="text-xl font-semibold text-fog-silver">
                  {metadata.title}
                </h3>
              )}
              {!metadata.title && !metadata.route && (
                <Alert type="warning" title="Saved report details unavailable">
                  This older notification does not contain a report snapshot.
                </Alert>
              )}

              <p className="text-sm leading-6 text-cloud-grey">
                {openedNotification.message}
              </p>

              {metadata.title && (
                <dl
                  className={`grid gap-4 rounded-xl border p-4 sm:grid-cols-2 ${
                    openedSeverityStyles?.details ??
                    'border-rain-mist/20 bg-storm-navy/35'
                  }`}
                >
                  <div>
                    <dt className="text-xs text-cloud-grey">Incident type</dt>
                    <dd className="mt-1 text-sm font-medium capitalize text-fog-silver">
                      {metadata.type || 'Not recorded'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-cloud-grey">Severity</dt>
                    <dd className="mt-1">
                      {openedSeverityStyles ? (
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-sm font-medium ${openedSeverityStyles.badge}`}
                        >
                          <OpenedSeverityIcon className="h-4 w-4" />
                          {metadata.severity}
                        </span>
                      ) : (
                        <span className="text-sm font-medium text-fog-silver">
                          {metadata.severity || 'Not classified'}
                        </span>
                      )}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-cloud-grey">Location</dt>
                    <dd className="mt-1 flex items-start gap-2 text-sm text-fog-silver">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-rain-mist" />
                      {metadata.location || 'Not recorded'}
                    </dd>
                  </div>
                  {metadata.status && (
                    <div>
                      <dt className="text-xs text-cloud-grey">Status</dt>
                      <dd className="mt-1 text-sm font-medium text-fog-silver">
                        {metadata.status}
                      </dd>
                    </div>
                  )}
                  {rejectionReason && (
                    <div className="sm:col-span-2">
                      <dt className="text-xs text-cloud-grey">
                        Rejection reason
                      </dt>
                      <dd className="mt-1 whitespace-pre-wrap text-sm text-fog-silver">
                        {rejectionReason}
                      </dd>
                    </div>
                  )}
                  {metadata.coordinates && (
                    <div className="sm:col-span-2">
                      <dt className="text-xs text-cloud-grey">Coordinates</dt>
                      <dd className="mt-1 font-mono text-xs text-fog-silver">
                        {metadata.coordinates.latitude},{' '}
                        {metadata.coordinates.longitude}
                      </dd>
                    </div>
                  )}
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-cloud-grey">
                      {openedNotification.type === 'report_deleted'
                        ? 'Deleted at'
                        : openedNotification.type === 'report_rejected'
                          ? 'Rejected at'
                          : 'Notification time'}
                    </dt>
                    <dd className="mt-1 text-sm text-fog-silver">
                      {formatTimestamp(eventTime)}
                    </dd>
                  </div>
                </dl>
              )}
              {metadata.route && (
                <dl className="grid gap-3 rounded-xl border border-rain-mist/20 bg-storm-navy/35 p-4 sm:grid-cols-2">
                  {metadata.teamName && (
                    <div>
                      <dt className="text-xs text-cloud-grey">Team</dt>
                      <dd className="mt-1 text-sm font-medium text-fog-silver">
                        {metadata.teamName}
                      </dd>
                    </div>
                  )}
                  {metadata.senderName && (
                    <div>
                      <dt className="text-xs text-cloud-grey">Sender</dt>
                      <dd className="mt-1 text-sm text-fog-silver">
                        {metadata.senderName}
                      </dd>
                    </div>
                  )}
                  {metadata.messagePreview && (
                    <div className="sm:col-span-2">
                      <dt className="text-xs text-cloud-grey">
                        Message preview
                      </dt>
                      <dd className="mt-1 text-sm text-fog-silver">
                        {metadata.messagePreview}
                      </dd>
                    </div>
                  )}
                  {metadata.incident?.title && (
                    <div className="sm:col-span-2">
                      <dt className="text-xs text-cloud-grey">Incident</dt>
                      <dd className="mt-1 text-sm font-medium text-fog-silver">
                        {metadata.incident.title}
                      </dd>
                    </div>
                  )}
                  {metadata.applicationId && (
                    <div>
                      <dt className="text-xs text-cloud-grey">Application</dt>
                      <dd className="mt-1 text-sm text-fog-silver">
                        {metadata.applicationId}
                      </dd>
                    </div>
                  )}
                  {metadata.offerId && (
                    <div>
                      <dt className="text-xs text-cloud-grey">Offer</dt>
                      <dd className="mt-1 text-sm text-fog-silver">
                        {metadata.offerId}
                      </dd>
                    </div>
                  )}
                  {metadata.assignmentId && (
                    <div>
                      <dt className="text-xs text-cloud-grey">Assignment</dt>
                      <dd className="mt-1 text-sm text-fog-silver">
                        {metadata.assignmentId}
                      </dd>
                    </div>
                  )}
                  {metadata.completionId && (
                    <div>
                      <dt className="text-xs text-cloud-grey">Completion report</dt>
                      <dd className="mt-1 text-sm text-fog-silver">
                        {metadata.completionId}
                      </dd>
                    </div>
                  )}
                  {metadata.rejectionReason && (
                    <div className="sm:col-span-2">
                      <dt className="text-xs text-cloud-grey">Reason</dt>
                      <dd className="mt-1 whitespace-pre-wrap text-sm text-fog-silver">
                        {metadata.rejectionReason}
                      </dd>
                    </div>
                  )}
                </dl>
              )}
            </div>
          );
        })()}
      </Modal>
    </motion.div>
  );
};

export default Notifications;
