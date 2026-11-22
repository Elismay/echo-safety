const Skeleton = ({
  variant = 'text',
  width,
  height,
  count = 1,
  className = '',
  ...props
}) => {
  const variants = {
    text: 'rounded h-4',
    circular: 'rounded-full',
    rectangular: 'rounded-lg',
  };

  const baseStyle = 'bg-rain-blue/30 animate-pulse motion-reduce:animate-none';
  const variantClass = variants[variant] || variants.text;

  const safeCount = Math.max(1, Math.floor(count));
  const items = Array.from({ length: safeCount }, (_, i) => i);

  return (
    <div
      role="status"
      aria-label="Loading content"
      aria-busy="true"
      className={`flex flex-col gap-2 ${className}`.trim()}
      {...props}
    >
      {items.map((index) => (
        <div
          key={index}
          className={`${baseStyle} ${variantClass}`.trim()}
          style={{
            width: width ? (typeof width === 'number' ? `${width}px` : width) : undefined,
            height: height ? (typeof height === 'number' ? `${height}px` : height) : undefined,
          }}
        />
      ))}
    </div>
  );
};

export default Skeleton;