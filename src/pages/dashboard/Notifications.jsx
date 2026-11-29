import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Bell, CheckCheck, Circle, Clock3 } from 'lucide-react';
import { useNotifications } from '../../context/notificationsContext';
import Alert from '../../components/common/Alert';
import EmptyState from '../../components/common/EmptyState';
import Spinner from '../../components/common/Spinner';
import Button from '../../components/common/Button';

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
  const shouldReduceMotion = useReducedMotion();
  const {
    notifications,
    unreadCount,
    isLoading,
    error,
    markRead,
    markAllRead,
  } = useNotifications();

  const handleNotificationClick = async (notification) => {
    if (!notification.isRead) {
      await markRead(notification.id);
    }
    if (notification.incidentId != null) {
      navigate(`/reports/${notification.incidentId}`);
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

      {notifications.length === 0 ? (
        <EmptyState
          title="No notifications"
          description="New report and status updates will appear here."
          icon={<Bell className="h-7 w-7" />}
        />
      ) : (
        <div className="space-y-3">
          <AnimatePresence initial={false}>
            {notifications.map((notification) => (
              <motion.article
                key={notification.id}
                layout={!shouldReduceMotion}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className={`rounded-[20px] border p-4 backdrop-blur-xl transition-colors ${
                  notification.isRead
                    ? 'border-rain-mist/15 bg-[#163047]/72'
                    : 'border-rain-mist/35 bg-[#1D3E5A]/82 shadow-[0_14px_34px_rgba(6,20,35,0.16)]'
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
                    <h2 className="font-semibold text-fog-silver">
                      {notification.title}
                    </h2>
                    <p className="mt-1 text-sm leading-6 text-cloud-grey">
                      {notification.message}
                    </p>
                    <p className="mt-2 flex items-center gap-1.5 text-xs text-cloud-grey">
                      <Clock3 className="h-3.5 w-3.5" />
                      {formatTimestamp(notification.createdAt)}
                    </p>
                  </div>
                </button>
              </motion.article>
            ))}
          </AnimatePresence>
        </div>
      )}
    </motion.div>
  );
};

export default Notifications;
