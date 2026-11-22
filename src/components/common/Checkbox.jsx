import { useId } from 'react';

const Checkbox = ({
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
  ...props
}) => {
  const generatedId = useId();
  const checkboxId = id || name || generatedId;

  return (
    <div className={className}>
      <div className="flex items-start gap-3">
        <input
          ref={ref}
          type="checkbox"
          name={name}
          id={checkboxId}
          checked={checked}
          onChange={onChange}
          disabled={disabled}
          value={value}
          className="w-5 h-5 mt-0.5 rounded border-cloud-grey text-rain-mist focus:ring-2 focus:ring-rain-mist focus:ring-offset-2 focus:ring-offset-storm-navy disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${checkboxId}-error` : undefined}
          {...props}
        />
        {label && (
          <label
            htmlFor={checkboxId}
            className="text-fog-silver text-sm cursor-pointer select-none"
          >
            {label}
          </label>
        )}
      </div>
      {error && (
        <span id={`${checkboxId}-error`} className="text-red-400 text-sm mt-1 block ml-8">
          {error}
        </span>
      )}
    </div>
  );
};

export default Checkbox;