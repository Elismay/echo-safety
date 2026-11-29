import { useTranslation } from 'react-i18next';

const Alert = ({
  type = 'info',
  title,
  children,
  className = '',
  onClose,
  ...props
}) => {
  const { t } = useTranslation('common');
  const typeStyles = {
    success: {
      role: 'status',
      bg: 'bg-rain-blue/20',
      border: 'border-rain-mist/30',
      text: 'text-fog-silver',
      icon: '✓',
      iconClass: 'text-rain-mist',
    },
    error: {
      role: 'alert',
      bg: 'bg-red-500/15',
      border: 'border-red-500/30',
      text: 'text-red-300',
      icon: '✕',
      iconClass: 'text-red-400',
    },
    warning: {
      role: 'alert',
      bg: 'bg-amber-500/15',
      border: 'border-amber-500/30',
      text: 'text-amber-300',
      icon: '⚠',
      iconClass: 'text-amber-400',
    },
    info: {
      role: 'status',
      bg: 'bg-sky-500/15',
      border: 'border-sky-500/30',
      text: 'text-sky-300',
      icon: 'ℹ',
      iconClass: 'text-sky-400',
    },
  };

  const style = typeStyles[type] || typeStyles.info;

  return (
    <div
      role={style.role}
      className={`flex items-start gap-3 p-4 rounded-xl border ${style.bg} ${style.border} ${style.text} ${className}`.trim()}
      {...props}
    >
      <span className={`flex-shrink-0 ${style.iconClass}`} aria-hidden="true">
        {style.icon}
      </span>
      <div className="flex-1 min-w-0">
        {title && <h4 className="font-medium text-sm">{title}</h4>}
        <div className={title ? 'mt-1' : ''}>{children}</div>
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="flex-shrink-0 p-1 rounded-lg hover:bg-white/5 transition-colors"
          aria-label={t('alerts.close')}
          title={t('alerts.close')}
        >
          ✕
        </button>
      )}
    </div>
  );
};

export default Alert;