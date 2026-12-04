import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_LOCATION,
  fetchWeatherForLocation,
  getWeatherLocationKey,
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
  const activeConsumers = useRef(0);
  const loadedLocationKey = useRef(null);
  const pendingRequest = useRef(null);

  const loadLocation = useCallback(async (location, forceRefresh = false) => {
    const version = ++requestVersion.current;
    setLoading(true);
    setError('');
    setLocationError('');

    try {
      const cached = await loadWeatherCache(location);
      if (version === requestVersion.current && cached) {
        setWeather(cached.data);
        setCacheRecord(cached);
        setIsStale(cached.expiresAt <= Date.now());
      }

      if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
        return true;
      }

      if (globalThis.navigator?.onLine === false) {
        if (version === requestVersion.current && !cached) {
          setWeather(null);
          setCacheRecord(null);
        }
        return true;
      }

      const result = await fetchWeatherForLocation(location);
      if (version === requestVersion.current) {
        setWeather(result.data);
        setCacheRecord(result.record);
        setIsStale(false);
      }
      return version === requestVersion.current;
    } catch (requestError) {
      if (version === requestVersion.current) {
        setError(requestError.message || 'Weather information is unavailable');
      }
      return false;
    } finally {
      if (version === requestVersion.current) setLoading(false);
    }
  }, []);

  const ensureLoaded = useCallback((location) => {
    const key = getWeatherLocationKey(location);
    if (loadedLocationKey.current === key) return Promise.resolve(true);
    if (pendingRequest.current?.key === key) {
      return pendingRequest.current.promise;
    }

    const promise = loadLocation(location).then((success) => {
      if (success) loadedLocationKey.current = key;
      return success;
    }).finally(() => {
      if (pendingRequest.current?.promise === promise) {
        pendingRequest.current = null;
      }
    });
    pendingRequest.current = { key, promise };
    return promise;
  }, [loadLocation]);

  const registerConsumer = useCallback(() => {
    activeConsumers.current += 1;
    return () => {
      activeConsumers.current = Math.max(0, activeConsumers.current - 1);
    };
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
    const handleOnline = () => {
      setIsOnline(true);
      if (activeConsumers.current > 0) {
        loadedLocationKey.current = null;
        void ensureLoaded(selectedLocation);
      }
    };
    const handleOffline = () => setIsOnline(false);

    globalThis.addEventListener?.('online', handleOnline);
    globalThis.addEventListener?.('offline', handleOffline);
    return () => {
      globalThis.removeEventListener?.('online', handleOnline);
      globalThis.removeEventListener?.('offline', handleOffline);
    };
  }, [ensureLoaded, selectedLocation]);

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

  const refresh = useCallback(
    () => loadLocation(selectedLocation, true),
    [loadLocation, selectedLocation],
  );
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
    ensureLoaded,
    registerConsumer,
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
    ensureLoaded,
    registerConsumer,
    searchLocations,
  ]);

  return <WeatherContext.Provider value={value}>{children}</WeatherContext.Provider>;
};

