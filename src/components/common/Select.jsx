const Select = ({
  label,
  error,
  name,
  value,
  onChange,
  options = [],
  placeholder = 'Select an option',
  disabled = false,
  className = '',
  selectClassName = '',
  id,
  ref,
  ...props
}) => {
  const selectId = id || name;

  return (
    <div className={className}>
      {label && (
        <label htmlFor={selectId} className="label">
          {label}
        </label>
      )}
      <select
        ref={ref}
        name={name}
        id={selectId}
        value={value}
        onChange={onChange}
        disabled={disabled}
        className={`input ${selectClassName}`.trim()}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${selectId}-error` : undefined}
        {...props}
      >
        <option value="" disabled>
          {placeholder}
        </option>
        {options.map((option, index) => {
          const optValue = typeof option === 'string' ? option : option.value;
          const optLabel = typeof option === 'string' ? option : option.label;
          return (
            <option key={optValue ?? index} value={optValue}>
              {optLabel}
            </option>
          );
        })}
      </select>
      {error && (
        <span id={`${selectId}-error`} className="text-red-400 text-sm mt-1 block">
          {error}
        </span>
      )}
    </div>
  );
};

export default Select;