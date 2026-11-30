import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

const Input = ({
  label,
  error,
  type = 'text',
  name,
  value,
  onChange,
  placeholder,
  disabled = false,
  showPasswordToggle = true,
  className = '',
  inputClassName = '',
  id,
  ref,
  ...props
}) => {
  const inputId = id || name;
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === 'password';
  const hasPasswordToggle = isPassword && showPasswordToggle;
  const inputType = hasPasswordToggle && showPassword ? 'text' : type;

  return (
    <div className={className}>
      {label && (
        <label htmlFor={inputId} className="label">
          {label}
        </label>
      )}
      <div className={hasPasswordToggle ? 'relative' : undefined}>
        <input
          ref={ref}
          type={inputType}
          name={name}
          id={inputId}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          disabled={disabled}
          className={`input ${hasPasswordToggle ? 'pr-12' : ''} ${inputClassName}`.trim()}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${inputId}-error` : undefined}
          {...props}
        />
        {hasPasswordToggle && (
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => setShowPassword((visible) => !visible)}
            disabled={disabled}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-cloud-grey transition-colors hover:text-fog-silver focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rain-mist disabled:cursor-not-allowed"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            aria-pressed={showPassword}
            aria-controls={inputId}
          >
            {showPassword ? (
              <EyeOff className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Eye className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        )}
      </div>
      {error && (
        <span id={`${inputId}-error`} className="text-red-400 text-sm mt-1 block">
          {error}
        </span>
      )}
    </div>
  );
};

export default Input;