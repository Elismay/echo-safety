import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_LOCATION,
  fetchWeatherForLocation,
  loadWeatherCache,
  searchMoroccanLocations,
} from '../services/weatherService';

import { WeatherContext } from './weatherContextValue';
const LOCATION_STORAGE_KEY = 'echo-safety-weather-location';

const readStoredLocation = () => {
  try {
    const value = globalThis.localStorage?.getItem(LOCATION_STORAGE_KEY);
    return value ? JSON.parse(value) : DEFAULT_LOCATION;
  } catch {
    return DEFAULT_LOCATION;
  }
};

export const WeatherProvider = ({ children }) => {
  const [selectedLocation, setSelectedLocation] = useState(readStoredLocation);
  const [weather, setWeather] = useState(null);
  const [cacheRecord, setCacheRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [locationError, setLocationError] = useState('');
  const [isOnline, setIsOnline] = useState(() => globalThis.navigator?.onLine !== false);
  const [isStale, setIsStale] = useState(false);
  const requestVersion = useRef(0);

  const loadLocation = useCallback(async (location, refresh = true) => {
    const version = ++requestVersion.current;
    setLoading(true);
    setError('');
    setLocationError('');

    try {
      const cached = await loadWeatherCache(location);
      if (version === requestVersion.current && cached) {
        setWeather(cached.data);
        setCacheRecord(cached);
        setIsStale(cached.expiresAt < Date.now());
      }

      if (!refresh || !globalThis.navigator?.onLine) {
        if (version === requestVersion.current && !cached) {
          setWeather(null);
          setCacheRecord(null);
        }
        return;
      }

      const result = await fetchWeatherForLocation(location);
      if (version === requestVersion.current) {
        setWeather(result.data);
        setCacheRecord(result.record);
        setIsStale(false);
      }
    } catch (requestError) {
      if (version === requestVersion.current) {
        setError(requestError.message || 'Weather information is unavailable');
      }
    } finally {
      if (version === requestVersion.current) setLoading(false);
    }
  }, []);

  const selectLocation = useCallback((location) => {
    setSelectedLocation(location);
    try {
      globalThis.localStorage?.setItem(LOCATION_STORAGE_KEY, JSON.stringify(location));
    } catch {
      // Location preference storage is optional.
    }
  }, []);

  useEffect(() => {
    const timer = globalThis.setTimeout(() => {
      void loadLocation(selectedLocation, true);
    }, 0);
    return () => globalThis.clearTimeout(timer);
  }, [loadLocation, selectedLocation]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      void loadLocation(selectedLocation, true);
    };
    const handleOffline = () => setIsOnline(false);

    globalThis.addEventListener?.('online', handleOnline);
    globalThis.addEventListener?.('offline', handleOffline);
    return () => {
      globalThis.removeEventListener?.('online', handleOnline);
      globalThis.removeEventListener?.('offline', handleOffline);
    };
  }, [selectedLocation, loadLocation]);

  const useCurrentLocation = useCallback(() =>
    new Promise((resolve) => {
      if (!globalThis.navigator?.geolocation) {
        const message = 'locationUnavailable';
        setLocationError(message);
        resolve(null);
        return;
      }

      globalThis.navigator.geolocation.getCurrentPosition(
        (position) => {
          const location = {
            name: 'Current location',
            country: 'Morocco',
            admin1: '',
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          };
          selectLocation(location);
          resolve(location);
        },
        (geoError) => {
          const message =
            geoError.code === geoError.PERMISSION_DENIED
              ? 'locationDenied'
              : 'locationUnavailable';
          setLocationError(message);
          resolve(null);
        },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
      );
    }), [selectLocation]);

  const refresh = useCallback(() => loadLocation(selectedLocation, true), [loadLocation, selectedLocation]);
  const searchLocations = useCallback((query) => searchMoroccanLocations(query), []);

  const value = useMemo(() => ({
    selectedLocation,
    weather,
    cacheRecord,
    loading,
    error,
    locationError,
    isOnline,
    isStale,
    selectLocation,
    useCurrentLocation,
    refresh,
    searchLocations,
  }), [
    selectedLocation,
    weather,
    cacheRecord,
    loading,
    error,
    locationError,
    isOnline,
    isStale,
    selectLocation,
    useCurrentLocation,
    refresh,
    searchLocations,
  ]);

  return <WeatherContext.Provider value={value}>{children}</WeatherContext.Provider>;
};

