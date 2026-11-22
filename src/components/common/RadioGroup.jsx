import { useId } from 'react';

const RadioGroup = ({
  label,
  name,
  value,
  onChange,
  options = [],
  direction = 'vertical',
  disabled = false,
  error,
  className = '',
  id,
  'aria-label': ariaLabel,
  ...props
}) => {
  const generatedId = useId();
  const groupId = id || name || generatedId;
  const errorId = `${groupId}-error`;

  const handleChange = (event) => {
    onChange?.(event);
  };

  const isOptionDisabled = (option) => {
    if (disabled) return true;
    if (typeof option === 'object' && option.disabled) return true;
    return false;
  };

  const getOptionValue = (option) => {
    return typeof option === 'string' ? option : option.value;
  };

  const getOptionLabel = (option) => {
    return typeof option === 'string' ? option : option.label;
  };

  const directionClass = direction === 'horizontal'
    ? 'flex flex-wrap items-center gap-4'
    : 'flex flex-col gap-3';

  return (
    <fieldset
      id={groupId}
      className={className}
      disabled={disabled}
      aria-invalid={Boolean(error)}
      aria-label={!label ? ariaLabel : undefined}
      aria-describedby={error ? errorId : undefined}
      {...props}
    >
      {label && (
        <legend className="text-sm font-medium text-fog-silver mb-3">
          {label}
        </legend>
      )}
      <div className={directionClass}>
        {options.map((option, index) => {
          const optionValue = getOptionValue(option);
          const optionLabel = getOptionLabel(option);
          const optionDisabled = isOptionDisabled(option);
          const isChecked = value === optionValue;
          const optionId = `${groupId}-${index}`;

          return (
            <div key={optionValue} className="flex items-center gap-2">
              <input
                type="radio"
                name={name || groupId}
                id={optionId}
                value={optionValue}
                checked={isChecked}
                onChange={handleChange}
                disabled={optionDisabled}
                className={`
                  w-4 h-4 mt-0.5 rounded-full border-2
                  border-cloud-grey text-rain-mist
                  focus:ring-2 focus:ring-rain-mist focus:ring-offset-2 focus:ring-offset-storm-navy
                  disabled:opacity-50 disabled:cursor-not-allowed
                  transition-colors
                  ${optionDisabled ? 'opacity-50 cursor-not-allowed' : ''}
                `}
                aria-disabled={optionDisabled}
              />
              <label
                htmlFor={optionId}
                className={`
                  text-sm cursor-pointer select-none
                  ${optionDisabled ? 'opacity-50 cursor-not-allowed' : 'text-fog-silver'}
                `}
              >
                {optionLabel}
              </label>
            </div>
          );
        })}
      </div>
      {error && (
        <span id={errorId} className="text-red-400 text-sm mt-1.5 block" role="alert">
          {error}
        </span>
      )}
    </fieldset>
  );
};

export default RadioGroup;