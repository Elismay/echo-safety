import { useEffect, useMemo, useState } from 'react';
import cloudyImage from '../../assets/claudy.webp';
import nightImage from '../../assets/night.webp';
import rainyImage from '../../assets/rainy.webp';
import snowyImage from '../../assets/snowy.webp';
import sunnyImage from '../../assets/sunny.webp';
import thunderstormImage from '../../assets/thunderstorm.webp';
import { useWeather } from '../../hooks/useWeather';
import {
  getWeatherBackgroundImageKey,
  getWeatherCodeInfo,
} from '../../utils/weatherCodes';

const WEATHER_BACKGROUND_IMAGES = {
  sunny: sunnyImage,
  cloudy: cloudyImage,
  rainy: rainyImage,
  thunderstorm: thunderstormImage,
  foggy: cloudyImage,
  snowy: snowyImage,
  night: nightImage,
};
const DEFAULT_BACKGROUND = { src: cloudyImage, category: 'cloudy' };
const CROSSFADE_DURATION_MS = 700;

const WeatherBackground = () => {
  const { weather } = useWeather();
  const currentWeather = weather?.current;
  const selectedBackground = useMemo(() => {
    if (!currentWeather) return DEFAULT_BACKGROUND;

    const category = getWeatherCodeInfo(currentWeather.weatherCode).backgroundKey;
    const imageKey = getWeatherBackgroundImageKey(category, currentWeather.isDay);
    return {
      src: WEATHER_BACKGROUND_IMAGES[imageKey] ?? cloudyImage,
      category,
    };
  }, [currentWeather]);
  const [currentBackground, setCurrentBackground] = useState(DEFAULT_BACKGROUND);
  const [incomingBackground, setIncomingBackground] = useState(null);

  useEffect(() => {
    if (
      selectedBackground.src === currentBackground.src &&
      selectedBackground.category === currentBackground.category
    ) {
      return undefined;
    }

    let cancelled = false;
    let animationFrame;
    let transitionTimer;
    const preloadedImage = new globalThis.Image();

    preloadedImage.onload = () => {
      if (cancelled) return;

      setIncomingBackground({ ...selectedBackground, visible: false });
      animationFrame = globalThis.requestAnimationFrame(() => {
        if (cancelled) return;
        setIncomingBackground({ ...selectedBackground, visible: true });
        transitionTimer = globalThis.setTimeout(() => {
          if (cancelled) return;
          setCurrentBackground(selectedBackground);
          setIncomingBackground(null);
        }, CROSSFADE_DURATION_MS);
      });
    };
    preloadedImage.onerror = () => {
      if (!cancelled) {
        console.error('Failed to preload weather background image:', selectedBackground.src);
      }
    };
    preloadedImage.src = selectedBackground.src;

    return () => {
      cancelled = true;
      if (animationFrame !== undefined) {
        globalThis.cancelAnimationFrame(animationFrame);
      }
      if (transitionTimer !== undefined) {
        globalThis.clearTimeout(transitionTimer);
      }
      preloadedImage.onload = null;
      preloadedImage.onerror = null;
    };
  }, [currentBackground, selectedBackground]);

  return (
    <div className="weather-background" aria-hidden="true">
      <div
        className={`weather-background__layer weather-background__layer--${currentBackground.category}`}
        style={{ backgroundImage: `url("${currentBackground.src}")` }}
      />
      {incomingBackground &&
        incomingBackground.src === selectedBackground.src &&
        incomingBackground.category === selectedBackground.category &&
        (incomingBackground.src !== currentBackground.src ||
          incomingBackground.category !== currentBackground.category) && (
        <div
          className={[
            'weather-background__layer',
            'weather-background__layer--incoming',
            `weather-background__layer--${incomingBackground.category}`,
            incomingBackground.visible ? 'weather-background__layer--visible' : '',
          ].filter(Boolean).join(' ')}
          style={{ backgroundImage: `url("${incomingBackground.src}")` }}
        />
      )}
    </div>
  );
};

export default WeatherBackground;
