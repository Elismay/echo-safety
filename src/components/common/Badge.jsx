const Badge = ({
  children,
  variant = 'pending',
  className = '',
  ...props
}) => {
  const variantClasses = {
    pending: 'badge-pending',
    verified: 'badge-verified',
    processing: 'badge-processing',
    resolved: 'badge-resolved',
    rejected: 'badge-rejected',
  };

  const baseClass = 'badge';
  const variantClass = variantClasses[variant] || variantClasses.pending;
  const combinedClass = `${baseClass} ${variantClass} ${className}`.trim();

  return (
    <span className={combinedClass} {...props}>
      {children}
    </span>
  );
};

export default Badge;