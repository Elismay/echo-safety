import { getWeatherCodeInfo } from '../../utils/weatherCodes';

const WeatherIcon = ({ code, className = 'h-10 w-10', strokeWidth = 1.5 }) => {
  const { icon: Icon } = getWeatherCodeInfo(code);
  return <Icon className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
};

export default WeatherIcon;

