const Textarea = ({
  label,
  error,
  name,
  value,
  onChange,
  placeholder,
  rows = 4,
  disabled = false,
  className = '',
  textareaClassName = '',
  id,
  ref,
  ...props
}) => {
  const textareaId = id || name;

  return (
    <div className={className}>
      {label && (
        <label htmlFor={textareaId} className="label">
          {label}
        </label>
      )}
      <textarea
        ref={ref}
        name={name}
        id={textareaId}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        rows={rows}
        disabled={disabled}
        className={`input ${textareaClassName}`.trim()}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${textareaId}-error` : undefined}
        {...props}
      />
      {error && (
        <span id={`${textareaId}-error`} className="text-red-400 text-sm mt-1 block">
          {error}
        </span>
      )}
    </div>
  );
};

export default Textarea;