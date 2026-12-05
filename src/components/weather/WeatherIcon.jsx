import { getWeatherCodeInfo } from '../../utils/weatherCodes';

const iconTones = {
  clear: 'text-amber-300 drop-shadow-[0_0_12px_rgba(251,191,36,0.55)]',
  partlyCloudy: 'text-sky-300 drop-shadow-[0_0_10px_rgba(56,189,248,0.5)]',
  overcast: 'text-slate-200 drop-shadow-[0_0_8px_rgba(203,213,225,0.35)]',
  fog: 'text-slate-300 drop-shadow-[0_0_8px_rgba(203,213,225,0.4)]',
  drizzle: 'text-cyan-300 drop-shadow-[0_0_10px_rgba(34,211,238,0.5)]',
  rain: 'text-blue-300 drop-shadow-[0_0_10px_rgba(96,165,250,0.5)]',
  snow: 'text-cyan-100 drop-shadow-[0_0_10px_rgba(165,243,252,0.45)]',
  thunderstorm: 'text-violet-300 drop-shadow-[0_0_12px_rgba(192,132,252,0.55)]',
  variable: 'text-teal-300 drop-shadow-[0_0_10px_rgba(45,212,191,0.45)]',
};

const WeatherIcon = ({ code, className = 'h-10 w-10', strokeWidth = 1.5 }) => {
  const { icon: Icon, labelKey } = getWeatherCodeInfo(code);
  return (
    <Icon
      className={`${iconTones[labelKey] ?? iconTones.variable} ${className}`}
      strokeWidth={strokeWidth}
      aria-hidden="true"
    />
  );
};

export default WeatherIcon;

