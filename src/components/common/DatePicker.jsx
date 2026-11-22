const DatePicker = ({
  label,
  error,
  type = 'datetime-local',
  name,
  value,
  onChange,
  min,
  max,
  disabled = false,
  className = '',
  inputClassName = '',
  id,
  ref,
  ...props
}) => {
  const validTypes = ['date', 'time', 'datetime-local'];
  const safeType = validTypes.includes(type) ? type : 'datetime-local';

  const inputId = id || name;

  return (
    <div className={className}>
      {label && (
        <label htmlFor={inputId} className="label">
          {label}
        </label>
      )}
      <input
        ref={ref}
        type={safeType}
        name={name}
        id={inputId}
        value={value}
        onChange={onChange}
        min={min}
        max={max}
        disabled={disabled}
        className={`input ${inputClassName}`.trim()}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${inputId}-error` : undefined}
        {...props}
      />
      {error && (
        <span id={`${inputId}-error`} className="text-red-400 text-sm mt-1 block">
          {error}
        </span>
      )}
    </div>
  );
};

export default DatePicker;