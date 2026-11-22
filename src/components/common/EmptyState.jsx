const EmptyState = ({
  title = 'No data found',
  description,
  icon,
  action,
  className = '',
  ...props
}) => {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center text-center py-12 px-4 glass-surface rounded-2xl ${className}`.trim()}
      {...props}
    >
      {icon && (
        <div className="w-16 h-16 rounded-full flex items-center justify-center bg-rain-blue/20 text-rain-mist mb-4" aria-hidden="true">
          {icon}
        </div>
      )}
      <h3 className="text-lg font-semibold text-fog-silver mb-2">{title}</h3>
      {description && (
        <p className="text-cloud-grey max-w-sm mb-6">{description}</p>
      )}
      {action && (
        <div className="mt-2">{action}</div>
      )}
    </div>
  );
};

export default EmptyState;