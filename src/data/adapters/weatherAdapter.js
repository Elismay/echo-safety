import { openWeatherDB } from '../storage/weatherDB';

export const WEATHER_CACHE_STORE = 'weather-cache';
export const WEATHER_CACHE_TTL_MS = 72 * 60 * 60 * 1000;

export const createWeatherCacheKey = (location) =>
  `${Number(location.latitude).toFixed(4)},${Number(location.longitude).toFixed(4)}`;

export const getWeatherCache = async (cacheKey) => {
  const database = await openWeatherDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(WEATHER_CACHE_STORE, 'readonly');
    const request = transaction.objectStore(WEATHER_CACHE_STORE).get(cacheKey);

    transaction.oncomplete = () => resolve(request.result ?? null);
    transaction.onerror = () => reject(new Error('Failed to read weather cache'));
    transaction.onabort = () => reject(new Error('Weather cache read was aborted'));
  });
};

export const saveWeatherCache = async (record) => {
  const database = await openWeatherDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(WEATHER_CACHE_STORE, 'readwrite');
    const request = transaction.objectStore(WEATHER_CACHE_STORE).put(record);

    transaction.oncomplete = () => resolve(request.result);
    transaction.onerror = () => reject(new Error('Failed to save weather cache'));
    transaction.onabort = () => reject(new Error('Weather cache write was aborted'));
  });
};

