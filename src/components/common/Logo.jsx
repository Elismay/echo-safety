import { useId } from 'react';
import { useTranslation } from 'react-i18next';

const Logo = ({
  className = '',
  compact = false,
  iconScale = 1.18,
  highlightSpeed = '5s',
  highlightOpacity = 0.9,
  animateHighlight = true,
}) => {
  const { t, i18n } = useTranslation('common');
  const id = useId().replaceAll(':', '');
  const brandName = t('brandName');
  const isArabic = i18n.resolvedLanguage === 'ar';
  const glassBodyId = `${id}-glass-body`;
  const glassRimId = `${id}-glass-rim`;
  const highlightSweepId = `${id}-highlight-sweep`;
  const glassGlowId = `${id}-glass-glow`;
  const clipId = `${id}-clip`;
  const textGradientId = `${id}-wordmark`;
  const textGlowId = `${id}-glow`;

  return (
    <svg
      viewBox={compact ? '0 0 48 48' : '0 0 232 48'}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label={brandName}
      role="img"
      dir="ltr"
      style={{
        transform: 'none',
        '--echo-highlight-speed': highlightSpeed,
        '--echo-highlight-opacity': highlightOpacity,
      }}
      className={className}
    >
      <defs>
        <style>{`
          .${id}-glass {
            fill: url(#${glassBodyId});
            stroke: url(#${glassRimId});
            stroke-width: 0.7;
            filter: url(#${glassGlowId});
          }
          .${id}-highlight {
            fill: url(#${highlightSweepId});
            opacity: var(--echo-highlight-opacity, 0.9);
            mix-blend-mode: screen;
            animation: ${id}-sweep var(--echo-highlight-speed, 5s) linear infinite;
            animation-play-state: ${animateHighlight ? 'running' : 'paused'};
          }
          @keyframes ${id}-sweep {
            0% {
              transform: translateX(-34px) skewX(-18deg);
            }
            100% {
              transform: translateX(74px) skewX(-18deg);
            }
          }
        `}</style>

        <linearGradient
          id={glassBodyId}
          x1="4"
          y1="4"
          x2="44"
          y2="44"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.92" />
          <stop offset="50%" stopColor="#BAE6FD" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.78" />
        </linearGradient>

        <linearGradient
          id={glassRimId}
          x1="4"
          y1="4"
          x2="44"
          y2="44"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
          <stop offset="50%" stopColor="#E0F2FE" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.85" />
        </linearGradient>

        <linearGradient
          id={highlightSweepId}
          x1="0%"
          y1="0%"
          x2="100%"
          y2="0%"
        >
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="40%" stopColor="#FFFFFF" stopOpacity="0.2" />
          <stop offset="50%" stopColor="#FFFFFF" stopOpacity="1" />
          <stop offset="60%" stopColor="#FFFFFF" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>

        <filter
          id={glassGlowId}
          filterUnits="userSpaceOnUse"
          x="0"
          y="0"
          width="48"
          height="48"
        >
          <feGaussianBlur stdDeviation="1.2" result="blur" />
          <feFlood floodColor="#0284C7" floodOpacity="0.28" result="glow" />
          <feComposite in="glow" in2="blur" operator="in" result="shadow" />
          <feMerge>
            <feMergeNode in="shadow" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>

        <clipPath id={clipId}>
          <path d="M 10 24 A 14 14 0 1 1 38 24 A 14 14 0 0 1 36.6 28.2 L 34.4 27.2 A 11.8 11.8 0 1 0 12.2 24 Z" />
          <path d="M 13.5 32.2 A 14 14 0 0 0 35.2 30 L 33.4 28.8 A 11.8 11.8 0 0 1 15.2 30.8 Z" />
          <path d="M 15 23.2 Q 19.5 21.5 22.6 16.5 Q 24 14.8 25.4 16.5 L 27.2 18.8 L 29.2 16.8 Q 30.5 15.2 31.8 17 Q 34.2 21 37.5 23.5 Q 33.8 22 30.4 18.2 L 27.8 21 Q 25.5 22.8 23.2 23.4 Q 25.2 21.6 26.2 19.8 L 24.2 17.8 Q 21 22 15 23.2 Z" />
          <path d="M 9 27.8 Q 16.5 22 25.5 26.5 Q 33.5 30.5 40.5 25.5 Q 35 32.2 25 29 Q 16.5 26 9 27.8 Z" />
          <path d="M 12 29.4 Q 18.8 26.8 25.6 30.4 Q 31.8 33.4 37 30.6 Q 32 35.2 24.6 31.8 Q 18.2 29 12 29.4 Z" />
        </clipPath>

        <linearGradient id={textGradientId} x1="64" y1="8" x2="196" y2="39">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="48%" stopColor="#EAF4FA" />
          <stop offset="100%" stopColor="#A9C5D8" />
        </linearGradient>

        <filter
          id={textGlowId}
          filterUnits="userSpaceOnUse"
          x="56"
          y="0"
          width="176"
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

      <g
        transform={`translate(${!compact && isArabic ? 184 : 0} 0) translate(24 24) scale(${iconScale}) translate(-24 -24)`}
      >
        <g>
          <path
            className={`${id}-glass`}
            d="M 10 24 A 14 14 0 1 1 38 24 A 14 14 0 0 1 36.6 28.2 L 34.4 27.2 A 11.8 11.8 0 1 0 12.2 24 Z"
          />
          <path
            className={`${id}-glass`}
            d="M 13.5 32.2 A 14 14 0 0 0 35.2 30 L 33.4 28.8 A 11.8 11.8 0 0 1 15.2 30.8 Z"
          />
          <path
            className={`${id}-glass`}
            d="M 15 23.2 Q 19.5 21.5 22.6 16.5 Q 24 14.8 25.4 16.5 L 27.2 18.8 L 29.2 16.8 Q 30.5 15.2 31.8 17 Q 34.2 21 37.5 23.5 Q 33.8 22 30.4 18.2 L 27.8 21 Q 25.5 22.8 23.2 23.4 Q 25.2 21.6 26.2 19.8 L 24.2 17.8 Q 21 22 15 23.2 Z"
          />
          <path
            className={`${id}-glass`}
            d="M 9 27.8 Q 16.5 22 25.5 26.5 Q 33.5 30.5 40.5 25.5 Q 35 32.2 25 29 Q 16.5 26 9 27.8 Z"
          />
          <path
            className={`${id}-glass`}
            d="M 12 29.4 Q 18.8 26.8 25.6 30.4 Q 31.8 33.4 37 30.6 Q 32 35.2 24.6 31.8 Q 18.2 29 12 29.4 Z"
          />
        </g>

        <g clipPath={`url(#${clipId})`}>
          <rect
            className={`${id}-highlight`}
            x="6"
            y="8"
            width="14"
            height="32"
          />
        </g>
      </g>

      {!compact && (
        <text
          x={isArabic ? '176' : '64'}
          y="31.5"
          fill={`url(#${textGradientId})`}
          filter={`url(#${textGlowId})`}
          fontFamily="DM Sans, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
          fontSize="22.5"
          fontWeight="750"
          letterSpacing="-0.3"
          direction={isArabic ? 'rtl' : 'ltr'}
          textAnchor="start"
        >
          {brandName}
        </text>
      )}
    </svg>
  );
};

export default Logo;