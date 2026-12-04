import {
  createWeatherCacheKey,
  getWeatherCache,
  saveWeatherCache,
  WEATHER_CACHE_TTL_MS,
} from '../data/adapters/weatherAdapter';

const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';

export const DEFAULT_LOCATION = {
  name: 'Tinghir',
  country: 'Morocco',
  admin1: 'Drâa-Tafilalet',
  latitude: 31.51472,
  longitude: -5.53278,
};

export const searchMoroccanLocations = async (query) => {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const params = new URLSearchParams({
    name: trimmed,
    count: '8',
    language: 'en',
    format: 'json',
    countryCode: 'MA',
  });
  const response = await fetch(`${GEOCODING_URL}?${params}`);
  if (!response.ok) throw new Error('Location search failed');

  const payload = await response.json();
  return (payload.results ?? []).map((result) => ({
    name: result.name,
    country: result.country ?? 'Morocco',
    admin1: result.admin1 ?? '',
    latitude: result.latitude,
    longitude: result.longitude,
  }));
};

const normalizeForecast = (payload, location) => {
  const current = payload.current ?? {};
  const dailyTime = payload.daily?.time ?? [];
  const hourlyTime = payload.hourly?.time ?? [];

  return {
    location,
    timezone: payload.timezone,
    current: {
      temperature: current.temperature_2m,
      feelsLike: current.apparent_temperature,
      humidity: current.relative_humidity_2m,
      precipitation: current.precipitation,
      rain: current.rain,
      weatherCode: current.weather_code,
      windSpeed: current.wind_speed_10m,
      windDirection: current.wind_direction_10m,
      pressure: current.surface_pressure,
      isDay: current.is_day === 1,
    },
    hourly: hourlyTime.slice(0, 24).map((time, index) => ({
      time,
      temperature: payload.hourly.temperature_2m[index],
      precipitationProbability: payload.hourly.precipitation_probability[index],
      weatherCode: payload.hourly.weather_code[index],
      windSpeed: payload.hourly.wind_speed_10m[index],
    })),
    daily: dailyTime.slice(0, 7).map((time, index) => ({
      time,
      temperatureMax: payload.daily.temperature_2m_max[index],
      temperatureMin: payload.daily.temperature_2m_min[index],
      weatherCode: payload.daily.weather_code[index],
      precipitationProbability: payload.daily.precipitation_probability_max[index],
      uvIndex: payload.daily.uv_index_max[index],
      sunrise: payload.daily.sunrise[index],
      sunset: payload.daily.sunset[index],
    })),
  };
};

export const fetchWeatherForLocation = async (location) => {
  const params = new URLSearchParams({
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,weather_code,cloud_cover,surface_pressure,wind_speed_10m,wind_direction_10m',
    hourly: 'temperature_2m,precipitation_probability,weather_code,wind_speed_10m',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max,sunrise,sunset',
    timezone: 'auto',
    forecast_days: '7',
  });
  const response = await fetch(`${FORECAST_URL}?${params}`);
  if (!response.ok) throw new Error('Weather forecast request failed');

  const payload = await response.json();
  const data = normalizeForecast(payload, location);
  const fetchedAt = Date.now();
  const record = {
    cacheKey: createWeatherCacheKey(location),
    location: location.name,
    latitude: location.latitude,
    longitude: location.longitude,
    data,
    fetchedAt,
    expiresAt: fetchedAt + WEATHER_CACHE_TTL_MS,
    updatedAt: fetchedAt,
  };
  await saveWeatherCache(record);
  return { data, record };
};

export const loadWeatherCache = async (location) =>
  getWeatherCache(createWeatherCacheKey(location));

export const getWeatherLocationKey = (location) =>
  createWeatherCacheKey(location);

