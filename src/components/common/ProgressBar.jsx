const ProgressBar = ({
  value = 0,
  max = 100,
  label,
  showPercentage = false,
  size = 'md',
  variant = 'primary',
  className = '',
  'aria-label': ariaLabel,
  ...props
}) => {
  const safeMax = Math.max(0, max);
  const clampedValue = Math.max(0, Math.min(value, safeMax));
  const percentage = safeMax > 0 ? Math.round((clampedValue / safeMax) * 100) : 0;

  const sizeClasses = {
    sm: 'h-1.5',
    md: 'h-2.5',
    lg: 'h-4',
  };

  const variantClasses = {
    primary: 'bg-rain-mist',
    success: 'bg-[var(--color-status-verified)]',
    warning: 'bg-[var(--color-status-pending)]',
    danger: 'bg-[var(--color-status-rejected)]',
  };

  const trackBg = 'bg-rain-blue/30';
  const trackBorder = 'border-rain-mist/30';

  const barSize = sizeClasses[size] || sizeClasses.md;
  const barVariant = variantClasses[variant] || variantClasses.primary;

  return (
    <div
      className={`w-full ${className}`.trim()}
      {...props}
    >
      {(label || showPercentage) && (
        <div className="flex items-center justify-between mb-1.5 text-sm">
          {label && <span className="text-fog-silver font-medium">{label}</span>}
          {showPercentage && (
            <span className="text-cloud-grey font-mono tabular-nums" aria-hidden="true">
              {percentage}%
            </span>
          )}
        </div>
      )}
      <div
        role="progressbar"
        aria-valuenow={clampedValue}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-label={ariaLabel || label || 'Progress'}
        className={`
          relative w-full rounded-full overflow-hidden
          ${trackBg} ${trackBorder}
          border ${barSize}
          motion-reduce:transition-none transition-all duration-300 ease-out
        `.trim()}
      >
        <div
          className={`
            h-full rounded-full ${barVariant}
            motion-reduce:transition-none transition-all duration-300 ease-out
            ${percentage === 0 ? 'opacity-0' : ''}
          `.trim()}
          style={{ width: `${percentage}%` }}
          aria-hidden="true"
        />
      </div>
    </div>
  );
};

export default ProgressBar;