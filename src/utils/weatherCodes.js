import {
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Sun,
  Wind,
} from 'lucide-react';

export const getWeatherCodeInfo = (code) => {
  if (code === 0) return { icon: Sun, labelKey: 'clear' };
  if ([1, 2].includes(code)) return { icon: CloudSun, labelKey: 'partlyCloudy' };
  if (code === 3) return { icon: Cloud, labelKey: 'overcast' };
  if ([45, 48].includes(code)) return { icon: CloudFog, labelKey: 'fog' };
  if ([51, 53, 55, 56, 57].includes(code)) return { icon: CloudRain, labelKey: 'drizzle' };
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return { icon: CloudRain, labelKey: 'rain' };
  if ([71, 73, 75, 77, 85, 86].includes(code)) return { icon: CloudSnow, labelKey: 'snow' };
  if ([95, 96, 99].includes(code)) return { icon: CloudLightning, labelKey: 'thunderstorm' };
  return { icon: Wind, labelKey: 'variable' };
};
