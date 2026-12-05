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
  if (code === 0) return { icon: Sun, labelKey: 'clear', backgroundKey: 'sunny' };
  if (code === 1) return { icon: CloudSun, labelKey: 'partlyCloudy', backgroundKey: 'sunny' };
  if (code === 2) return { icon: CloudSun, labelKey: 'partlyCloudy', backgroundKey: 'cloudy' };
  if (code === 3) return { icon: Cloud, labelKey: 'overcast', backgroundKey: 'cloudy' };
  if ([45, 48].includes(code)) return { icon: CloudFog, labelKey: 'fog', backgroundKey: 'foggy' };
  if ([51, 53, 55, 56, 57].includes(code)) return { icon: CloudRain, labelKey: 'drizzle', backgroundKey: 'rainy' };
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return { icon: CloudRain, labelKey: 'rain', backgroundKey: 'rainy' };
  if ([71, 73, 75, 77, 85, 86].includes(code)) return { icon: CloudSnow, labelKey: 'snow', backgroundKey: 'snowy' };
  if ([95, 96, 99].includes(code)) return { icon: CloudLightning, labelKey: 'thunderstorm', backgroundKey: 'thunderstorm' };
  return { icon: Wind, labelKey: 'variable', backgroundKey: 'cloudy' };
};

export const getWeatherBackgroundImageKey = (backgroundKey, isDay) =>
  isDay === false && ['sunny', 'cloudy', 'foggy'].includes(backgroundKey)
    ? 'night'
    : backgroundKey;
