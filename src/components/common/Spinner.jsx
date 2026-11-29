import { useTranslation } from 'react-i18next';

const Spinner = ({
  size = 'md',
  className = '',
  label,
  ...props
}) => {
  const { t } = useTranslation('common');
  const accessibleLabel = label ?? t('actions.loading');
  const sizeClasses = {
    sm: 'w-4 h-4',
    md: 'w-8 h-8',
    lg: 'w-12 h-12',
  };

  const spinnerSize = sizeClasses[size] || sizeClasses.md;

  return (
    <div
      className={`flex flex-col items-center gap-2 ${className}`.trim()}
      role="status"
      aria-label={accessibleLabel}
      {...props}
    >
      <svg
        className={`${spinnerSize} animate-spin motion-reduce:animate-none text-rain-mist`}
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <circle
          className="opacity-25"
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          strokeWidth="4"
        />
        <path
          className="opacity-75"
          fill="currentColor"
          d="M12 2a10 10 0 1010 10A10 10 0 0012 2zm0 2a8 8 0 018 8 8 8 0 01-8 8 8 8 0 01-8-8 8 8 0 018-8z"
        />
      </svg>
      <span className="text-sm text-cloud-grey">{accessibleLabel}</span>
    </div>
  );
};

export default Spinner;