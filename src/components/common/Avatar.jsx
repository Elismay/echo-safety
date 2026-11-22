import { useState, useEffect } from 'react';

const Avatar = ({
  src,
  name,
  size = 'md',
  className = '',
  alt,
  ref,
  ...props
}) => {
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    setImageError(false);
  }, [src]);

  const sizeClasses = {
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm',
    lg: 'w-12 h-12 text-base',
    xl: 'w-16 h-16 text-lg',
  };

  const avatarSize = sizeClasses[size] || sizeClasses.md;

  const getInitials = (fullName) => {
    if (!fullName) return 'U';
    const words = fullName.trim().split(/\s+/);
    if (words.length === 1) return words[0].charAt(0).toUpperCase();
    return (words[0].charAt(0) + words[1].charAt(0)).toUpperCase();
  };

  const initials = getInitials(name);

  const fallbackAlt = alt || (name ? `${name}'s avatar` : 'User avatar');

  const handleError = () => {
    setImageError(true);
  };

  if (!src || imageError) {
    return (
      <div
        ref={ref}
        role="img"
        className={`flex items-center justify-center rounded-full bg-rain-blue text-fog-silver font-medium ${avatarSize} ${className}`.trim()}
        aria-label={fallbackAlt}
        {...props}
      >
        {initials}
      </div>
    );
  }

  return (
    <img
      ref={ref}
      src={src}
      alt={fallbackAlt}
      className={`rounded-full object-cover ${avatarSize} ${className}`.trim()}
      onError={handleError}
      {...props}
    />
  );
};

export default Avatar;