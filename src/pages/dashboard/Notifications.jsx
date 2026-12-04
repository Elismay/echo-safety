import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bell, CheckCheck, Circle, Clock3, MapPin, Trash2 } from 'lucide-react';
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
import { useTranslation } from 'react-i18next';
import { formatLocalizedDateTime, formatLocalizedNumber } from '../../utils/localeFormat';

const Notifications = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const { t, i18n } = useTranslation([
    'notifications',
    'common',
    'reports',
    'volunteers',
  ]);
  const shouldReduceMotion = useReducedMotion();
  const { getById } = useIncidents();
  const [openedNotification, setOpenedNotification] = useState(null);
  const [interactionError, setInteractionError] = useState(null);
  const [removalError, setRemovalError] = useState(null);
  const [removingNotificationId, setRemovingNotificationId] = useState(null);
  const handledNotificationId = useRef(null);
  const {
    notifications,
    unreadCount,
    isLoading,
    error,
    markRead,
    removeNotification,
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
  const formatTimestamp = (value) =>
    formatLocalizedDateTime(value, i18n.language, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }) ?? t('common:actions.unknownTime');
  const getNotificationTitle = (notification) => {
    const metadata = notification.metadata ?? {};
    if (notification.type === 'team_message') {
      return t('notifications:teamMessageTitle', {
        teamName: metadata.teamName ?? t('common:state.unknown'),
      });
    }
    const eventType = notification.type.startsWith('volunteer_')
      ? notification.type.slice('volunteer_'.length)
      : notification.type;
    return t(`notifications:eventTitles.${eventType}`, {
      defaultValue: notification.title,
      teamName: metadata.teamName ?? '',
    });
  };
  const getNotificationMessage = (notification) => {
    if (notification.type === 'team_message') {
      const metadata = notification.metadata ?? {};
      return t('notifications:teamMessageBody', {
        sender: metadata.senderName ?? t('common:state.unknown'),
        teamName: metadata.teamName ?? t('common:state.unknown'),
        preview: metadata.messagePreview ?? notification.message,
      });
    }
    const metadata = notification.metadata ?? {};
    const eventType = notification.type.startsWith('volunteer_')
      ? notification.type.slice('volunteer_'.length)
      : notification.type;
    if (eventType === 'team_membership_added' && metadata.membership) {
      const membership = metadata.membership;
      return t('notifications:eventMessages.team_membership_added', {
        teamName: metadata.teamName ?? t('common:state.unknown'),
        joinedAt: formatTimestamp(membership.joinedAt),
        specialization:
          membership.specialization === 'General response'
            ? t('volunteers:missionDashboard.generalResponse')
            : membership.specialization ?? t('common:state.unknown'),
        operatingAreas: membership.operatingAreas?.length
          ? membership.operatingAreas.join(', ')
          : t('notifications:noOperatingAreas'),
      });
    }
    if (
      ['assignment_started', 'completion_submitted'].includes(eventType) &&
      metadata.task &&
      metadata.incidentTitle
    ) {
      return t(`notifications:eventMessages.${eventType}`, {
        volunteerName: metadata.volunteerName ?? t('common:state.unknown'),
        task: metadata.task,
        incidentTitle: metadata.incidentTitle,
      });
    }
    return notification.message;
  };
  const getSeverityLabel = (severity) =>
    t(`common:severity.${String(severity).toLowerCase()}`, { defaultValue: severity });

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
        setInteractionError(t('notifications:unavailable'));
        clearNotificationQuery();
        return;
      }

      try {
        if (!notification.isRead) await markRead(notification.id);
        setOpenedNotification(notification);
      } catch (err) {
        setInteractionError(err.message ?? t('notifications:openFailed'));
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
    t,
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
      setInteractionError(err.message ?? t('notifications:openFailed'));
    }
  };

  const handleNotificationRemoval = async (notification) => {
    setRemovalError(null);
    setRemovingNotificationId(notification.id);

    try {
      const removed = await removeNotification(notification.id);
      if (!removed) setRemovalError(t('notifications:unavailable'));
    } catch (err) {
      setRemovalError(err.message ?? t('notifications:removeFailed'));
    } finally {
      setRemovingNotificationId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[420px] items-center justify-center">
        <Spinner size="lg" label={t('common:actions.loading')} />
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
              <p className="text-xs font-medium text-rain-mist">{t('notifications:center')}</p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight text-fog-silver">
                {t('notifications:title')}
              </h1>
              <p className="mt-1 text-sm text-cloud-grey">
                {unreadCount > 0
                  ? t('notifications:unreadCount', {
                      count: unreadCount,
                      formattedCount: formatLocalizedNumber(unreadCount, i18n.language),
                    })
                  : t('notifications:allCaughtUp')}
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
            {t('notifications:markAllRead')}
          </Button>
        </div>
      </header>

      {error && (
        <Alert type="error" title={t('notifications:errorTitle')}>
          {error}
        </Alert>
      )}

      {interactionError && (
        <Alert type="error" title={t('notifications:openFailed')}>
          {interactionError}
        </Alert>
      )}

      {removalError && (
        <Alert type="error" title={t('notifications:removeFailed')}>
          {removalError}
        </Alert>
      )}

      {notifications.length === 0 ? (
        <EmptyState
          title={t('notifications:emptyTitle')}
          description={t('notifications:emptyDescription')}
          icon={<Bell className="h-7 w-7" />}
        />
      ) : (
        <div className="space-y-3">
          <AnimatePresence initial={false} mode="popLayout">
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
                  exit={shouldReduceMotion ? undefined : { opacity: 0 }}
                  className={`rounded-[20px] border p-4 backdrop-blur-xl transition-colors ${surface} ${
                    !notification.isRead
                      ? 'shadow-[0_14px_34px_rgba(6,20,35,0.16)]'
                      : ''
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => handleNotificationClick(notification)}
                      className="flex min-w-0 flex-1 items-start gap-3 rounded-xl text-left transition-[background-color,transform] duration-150 ease-out hover:bg-white/[0.03] active:scale-[0.99] focus-visible:outline focus-visible:outline-2 focus-visible:outline-rain-mist motion-reduce:transform-none"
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
                              {getNotificationTitle(notification)}
                            </h2>
                          </div>
                          {severityStyles && (
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${severityStyles.badge}`}
                            >
                              <SeverityIcon className="h-3.5 w-3.5" />
                              {t('notifications:severityBadge', {
                                severity: getSeverityLabel(getNotificationSeverity(notification)),
                              })}
                            </span>
                          )}
                        </div>
                        <p
                          className={`mt-1 text-sm leading-6 ${
                            severityStyles ? 'text-fog-silver' : 'text-cloud-grey'
                          }`}
                        >
                          {getNotificationMessage(notification)}
                        </p>
                        <p className="mt-2 flex items-center gap-1.5 text-xs text-cloud-grey">
                          <Clock3 className="h-3.5 w-3.5" />
                          {formatTimestamp(notification.createdAt)}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNotificationRemoval(notification)}
                      disabled={removingNotificationId === notification.id}
                      className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-red-300/20 px-3 py-2 text-xs font-medium text-red-200 transition-colors hover:bg-red-400/15 hover:text-red-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rain-mist disabled:cursor-not-allowed disabled:opacity-50"
                      aria-label={t('notifications:removeNotification', {
                        title: getNotificationTitle(notification),
                      })}
                      title={t('notifications:remove')}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      {t('notifications:remove')}
                    </button>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      <Modal
        isOpen={Boolean(openedNotification)}
        onClose={() => setOpenedNotification(null)}
        title={openedNotification ? getNotificationTitle(openedNotification) : t('notifications:details')}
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
                <Alert type="warning" title={t('notifications:savedReportUnavailable')}>
                  {t('notifications:missingSnapshot')}
                </Alert>
              )}

              <p className="text-sm leading-6 text-cloud-grey">
                {getNotificationMessage(openedNotification)}
              </p>

              {metadata.title && (
                <dl
                  className={`grid gap-4 rounded-xl border p-4 sm:grid-cols-2 ${
                    openedSeverityStyles?.details ??
                    'border-rain-mist/20 bg-storm-navy/35'
                  }`}
                >
                  <div>
                    <dt className="text-xs text-cloud-grey">{t('notifications:fields.incidentType')}</dt>
                    <dd className="mt-1 text-sm font-medium capitalize text-fog-silver">
                      {metadata.type
                        ? t(`reports:types.${metadata.type}`, { defaultValue: metadata.type })
                        : t('common:state.notAvailable')}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-cloud-grey">{t('common:actions.severity')}</dt>
                    <dd className="mt-1">
                      {openedSeverityStyles ? (
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-sm font-medium ${openedSeverityStyles.badge}`}
                        >
                          <OpenedSeverityIcon className="h-4 w-4" />
                          {getSeverityLabel(metadata.severity)}
                        </span>
                      ) : (
                        <span className="text-sm font-medium text-fog-silver">
                          {metadata.severity
                            ? getSeverityLabel(metadata.severity)
                            : t('common:severity.unclassified')}
                        </span>
                      )}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-cloud-grey">{t('reports:location')}</dt>
                    <dd className="mt-1 flex items-start gap-2 text-sm text-fog-silver">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-rain-mist" />
                      {metadata.location || t('common:state.notAvailable')}
                    </dd>
                  </div>
                  {metadata.status && (
                    <div>
                      <dt className="text-xs text-cloud-grey">{t('common:actions.status')}</dt>
                      <dd className="mt-1 text-sm font-medium text-fog-silver">
                        {t(`common:status.${String(metadata.status).toLowerCase()}`, { defaultValue: metadata.status })}
                      </dd>
                    </div>
                  )}
                  {rejectionReason && (
                    <div className="sm:col-span-2">
                      <dt className="text-xs text-cloud-grey">
                        {t('admin:rejectionReason')}
                      </dt>
                      <dd className="mt-1 whitespace-pre-wrap text-sm text-fog-silver">
                        {rejectionReason}
                      </dd>
                    </div>
                  )}
                  {metadata.coordinates && (
                    <div className="sm:col-span-2">
                      <dt className="text-xs text-cloud-grey">{t('notifications:fields.coordinates')}</dt>
                      <dd className="mt-1 font-mono text-xs text-fog-silver">
                        {metadata.coordinates.latitude},{' '}
                        {metadata.coordinates.longitude}
                      </dd>
                    </div>
                  )}
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-cloud-grey">
                      {openedNotification.type === 'report_deleted'
                        ? t('notifications:fields.deletedAt')
                        : openedNotification.type === 'report_rejected'
                          ? t('notifications:fields.rejectedAt')
                          : t('notifications:fields.notificationTime')}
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
                      <dt className="text-xs text-cloud-grey">{t('volunteers:team')}</dt>
                      <dd className="mt-1 text-sm font-medium text-fog-silver">
                        {metadata.teamName}
                      </dd>
                    </div>
                  )}
                  {metadata.senderName && (
                    <div>
                      <dt className="text-xs text-cloud-grey">{t('notifications:fields.sender')}</dt>
                      <dd className="mt-1 text-sm text-fog-silver">
                        {metadata.senderName}
                      </dd>
                    </div>
                  )}
                  {metadata.messagePreview && (
                    <div className="sm:col-span-2">
                      <dt className="text-xs text-cloud-grey">
                        {t('notifications:fields.messagePreview')}
                      </dt>
                      <dd className="mt-1 text-sm text-fog-silver">
                        {metadata.messagePreview}
                      </dd>
                    </div>
                  )}
                  {metadata.incident?.title && (
                    <div className="sm:col-span-2">
                      <dt className="text-xs text-cloud-grey">{t('notifications:fields.incident')}</dt>
                      <dd className="mt-1 text-sm font-medium text-fog-silver">
                        {metadata.incident.title}
                      </dd>
                    </div>
                  )}
                  {metadata.applicationId && (
                    <div>
                      <dt className="text-xs text-cloud-grey">{t('notifications:fields.application')}</dt>
                      <dd className="mt-1 text-sm text-fog-silver">
                        {metadata.applicationId}
                      </dd>
                    </div>
                  )}
                  {metadata.offerId && (
                    <div>
                      <dt className="text-xs text-cloud-grey">{t('notifications:fields.offer')}</dt>
                      <dd className="mt-1 text-sm text-fog-silver">
                        {metadata.offerId}
                      </dd>
                    </div>
                  )}
                  {metadata.assignmentId && (
                    <div>
                      <dt className="text-xs text-cloud-grey">{t('notifications:fields.assignment')}</dt>
                      <dd className="mt-1 text-sm text-fog-silver">
                        {metadata.assignmentId}
                      </dd>
                    </div>
                  )}
                  {metadata.completionId && (
                    <div>
                      <dt className="text-xs text-cloud-grey">{t('notifications:fields.completionReport')}</dt>
                      <dd className="mt-1 text-sm text-fog-silver">
                        {metadata.completionId}
                      </dd>
                    </div>
                  )}
                  {metadata.rejectionReason && (
                    <div className="sm:col-span-2">
                      <dt className="text-xs text-cloud-grey">{t('notifications:fields.reason')}</dt>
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
