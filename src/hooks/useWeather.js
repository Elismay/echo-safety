import { useContext, useEffect } from 'react';
import { WeatherContext } from '../context/weatherContextValue';

export const useWeather = () => {
  const context = useContext(WeatherContext);
  if (!context) throw new Error('useWeather must be used within WeatherProvider');
  const { ensureLoaded, registerConsumer, selectedLocation } = context;

  useEffect(() => {
    const unregister = registerConsumer();
    void ensureLoaded(selectedLocation);
    return unregister;
  }, [ensureLoaded, registerConsumer, selectedLocation]);

  return context;
};
