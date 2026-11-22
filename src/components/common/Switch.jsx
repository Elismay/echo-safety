import { useId } from 'react';

const Switch = ({
  label,
  checked,
  onChange,
  name,
  value,
  disabled = false,
  error,
  className = '',
  id,
  ref,
  description,
  'aria-label': ariaLabel,
  ...props
}) => {
  const generatedId = useId();
  const switchId = id || name || generatedId;
  const descriptionId = `${switchId}-description`;
  const errorId = `${switchId}-error`;

  const handleChange = (event) => {
    onChange?.(event);
  };

  return (
    <div className={className}>
      <div className="flex items-start gap-3">
        <div className="relative flex items-center">
          <input
            ref={ref}
            type="checkbox"
            name={name}
            id={switchId}
            checked={checked}
            onChange={handleChange}
            disabled={disabled}
            value={value}
            className="peer sr-only"
            aria-invalid={Boolean(error)}
            aria-label={!label ? ariaLabel : undefined}
            aria-describedby={[
              error ? errorId : null,
              description ? descriptionId : null,
            ].filter(Boolean).join(' ') || undefined}
            {...props}
          />
          <label
            htmlFor={switchId}
            className={`
              relative inline-flex items-center cursor-pointer transition-colors motion-reduce:transition-none
              ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
            `}
            aria-hidden="true"
          >
            <span
              className={`
                relative w-11 h-6 rounded-full border-2 transition-colors duration-200 motion-reduce:transition-none
                ${checked
                  ? 'bg-rain-mist border-rain-mist'
                  : 'bg-rain-blue/50 border-rain-mist/30'
                }
                ${disabled ? 'opacity-50' : ''}
              `}
            >
              <span
                className={`
                  absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-md
                  transition-transform duration-200 motion-reduce:transition-none
                  ${checked ? 'translate-x-5' : 'translate-x-0'}
                `}
                aria-hidden="true"
              />
            </span>
          </label>
        </div>
        <div className="flex flex-col gap-1 mt-0.5 min-w-0">
          {label && (
            <label
              htmlFor={switchId}
              className="text-fog-silver text-sm font-medium cursor-pointer select-none"
            >
              {label}
            </label>
          )}
          {description && (
            <span
              id={descriptionId}
              className="text-cloud-grey text-xs line-clamp-2"
            >
              {description}
            </span>
          )}
        </div>
      </div>
      {error && (
        <span id={errorId} className="text-red-400 text-sm mt-1.5 block ml-14">
          {error}
        </span>
      )}
    </div>
  );
};

export default Switch;