const Card = ({
  children,
  className = '',
  onClick,
  padding = true,
  ...props
}) => {
  const baseClass = 'glass-card';
  const paddingClass = padding ? 'p-4' : '';
  const combinedClass = `${baseClass} ${paddingClass} ${className}`.trim();

  return (
    <div
      className={combinedClass}
      onClick={onClick}
      {...props}
    >
      {children}
    </div>
  );
};

export default Card;