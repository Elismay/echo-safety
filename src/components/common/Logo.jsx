import { useId } from 'react';

const Logo = ({ className = '', compact = false }) => {
  const id = useId().replaceAll(':', '');
  const markGradientId = `${id}-mark`;
  const textGradientId = `${id}-wordmark`;
  const textGlowId = `${id}-glow`;

  return (
    <svg
        viewBox={compact ? '0 0 48 48' : '0 0 220 48'}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="Echo Safety"
        role="img"
        className={className}
      >
        <defs>
          <linearGradient
            id={markGradientId}
            x1="0"
            y1="0"
            x2="40"
            y2="40"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#7DD3FC" />
          </linearGradient>
          <linearGradient id={textGradientId} x1="56" y1="8" x2="178" y2="39">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="48%" stopColor="#EAF4FA" />
            <stop offset="100%" stopColor="#A9C5D8" />
          </linearGradient>
          <filter
            id={textGlowId}
            filterUnits="userSpaceOnUse"
            x="48"
            y="0"
            width="172"
            height="48"
          >
            <feGaussianBlur stdDeviation="2.2" result="blur" />
            <feFlood floodColor="#7DD3FC" floodOpacity="0.35" />
            <feComposite in2="blur" operator="in" />
            <feMerge>
              <feMergeNode />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <rect
          x="4"
          y="4"
          width="40"
          height="40"
          rx="10"
          fill={`url(#${markGradientId})`}
        />
        <path
          d="M29 14.5C27.2 13.5 25.1 13 23 13C16.9249 13 12 17.9249 12 24C12 30.0751 16.9249 35 23 35C25.1 35 27.2 34.5 29 33.5"
          stroke="#0F172A"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <path
          d="M26.5 18.5C25.5 17.9 24.3 17.5 23 17.5C19.4101 17.5 16.5 20.4101 16.5 24C16.5 27.5899 19.4101 30.5 23 30.5C24.3 30.5 25.5 30.1 26.5 29.5"
          stroke="#0F172A"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <circle cx="23.5" cy="24" r="2.8" fill="#0F172A" />
        <path
          d="M31.5 19.5C32.8 20.7 33.5 22.3 33.5 24C33.5 25.7 32.8 27.3 31.5 28.5"
          stroke="#E0F2FE"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {!compact && (
          <text
            x="56"
            y="31"
            fill={`url(#${textGradientId})`}
            filter={`url(#${textGlowId})`}
            fontFamily="DM Sans, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
            fontSize="21"
            fontWeight="750"
            letterSpacing="-0.3"
          >
            Echo Safety
          </text>
        )}
    </svg>
  );
};

export default Logo;
