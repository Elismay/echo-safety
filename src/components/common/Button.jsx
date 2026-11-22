const Button = ({
  children,
  variant = 'primary',
  onClick,
  disabled = false,
  type = 'button',
  className = '',
  ref,
  ...props
}) => {
  const variantClasses = {
    primary: 'btn-primary',
    secondary: 'btn-secondary',
    ghost: 'btn-ghost',
    danger: 'btn-danger',
  };

  const baseClass = 'btn';
  const variantClass = variantClasses[variant] || variantClasses.primary;
  const combinedClass = `${baseClass} ${variantClass} ${className}`.trim();

  return (
    <button
      ref={ref}
      type={type}
      className={combinedClass}
      onClick={onClick}
      disabled={disabled}
      {...props}
    >
      {children}
    </button>
  );
};

export default Button;