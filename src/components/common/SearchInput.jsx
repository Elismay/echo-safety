import { useId } from 'react';

const SearchInput = ({
  value,
  onChange,
  placeholder = 'Search...',
  name,
  disabled = false,
  className = '',
  inputClassName = '',
  id,
  ref,
  'aria-label': ariaLabel = 'Search',
  ...props
}) => {
  const generatedId = useId();
  const inputId = id || name || generatedId;

  return (
    <div className={`relative ${className}`.trim()}>
      <label htmlFor={inputId} className="sr-only">
        {ariaLabel}
      </label>
      <svg
        className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-cloud-grey pointer-events-none"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
        />
      </svg>
      <input
        ref={ref}
        type="search"
        name={name}
        id={inputId}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        disabled={disabled}
        className={`input ${inputClassName} pl-10`.trim()}
        aria-label={ariaLabel}
        {...props}
      />
    </div>
  );
};

export default SearchInput;