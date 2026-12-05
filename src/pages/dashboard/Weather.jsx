import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import {
  Navigation,
  RefreshCw,
  Search,
  Droplets,
  Wind,
  Gauge,
  Umbrella,
  TriangleAlert,
  MapPin,
} from 'lucide-react';
import Button from '../../components/common/Button';
import AnimatedNumber from '../../components/common/AnimatedNumber';
import ChartViewport from '../../components/common/ChartViewport';
import Spinner from '../../components/common/Spinner';
import WeatherIcon from '../../components/weather/WeatherIcon';
import { getWeatherCodeInfo } from '../../utils/weatherCodes';
import { useWeather } from '../../hooks/useWeather';

const WeatherChart = lazy(() => import('./WeatherCharts'));

const formatTime = (value, locale) => {
  if (!value) return '--';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(date);
};

const formatDay = (value, locale) => {
  if (!value) return '--';
  const date = new Date(`${value}T12:00:00`);
  return new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric' }).format(date);
};

const windDirection = (degrees, t) => {
  if (!Number.isFinite(degrees)) return '--';
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return t(`weather.directions.${points[Math.round(degrees / 45) % 8]}`);
};

const Weather = () => {
  const { t, i18n } = useTranslation('dashboard');
  const shouldReduceMotion = useReducedMotion();
  const {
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
  } = useWeather();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (query.trim().length < 2) {
      return undefined;
    }
    const timer = globalThis.setTimeout(async () => {
      setSearching(true);
      try {
        setResults(await searchLocations(query));
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 350);
    return () => globalThis.clearTimeout(timer);
  }, [query, searchLocations]);

  const locale = i18n.language === 'ar' ? 'ar-MA' : i18n.language === 'fr' ? 'fr-MA' : 'en-MA';

  const advisories = (() => {
    if (!weather) return [];
    const items = [];
    if (weather.current.windSpeed >= 50) items.push(t('weather.advisories.highWind'));
    if (weather.current.precipitation >= 5) items.push(t('weather.advisories.heavyPrecipitation'));
    if (weather.current.temperature >= 40) items.push(t('weather.advisories.extremeHeat'));
    if (weather.current.temperature <= 0) items.push(t('weather.advisories.freezing'));
    if ([71, 73, 75, 77, 85, 86].includes(weather.current.weatherCode)) {
      items.push(t('weather.advisories.snow'));
    }
    return items;
  })();

  const chartHourly = useMemo(
    () =>
      weather?.hourly.slice(0, 24).map((hour) => ({
        time: formatTime(hour.time, locale),
        temperature: hour.temperature,
        precipitation: hour.precipitationProbability,
      })) ?? [],
    [locale, weather?.hourly],
  );
  const chartLoadingFallback = (
    <div className="flex h-full items-center justify-center">
      <Spinner size="sm" label={t('common:actions.loading')} />
    </div>
  );

  const statusKey = !isOnline
    ? 'offline'
    : isStale
      ? 'cached'
      : weather
        ? 'live'
        : 'offline';

  const currentCode = weather?.current.weatherCode;
  const codeInfo = getWeatherCodeInfo(currentCode);
  const condition = t(`weather.conditions.${codeInfo.labelKey}`);

  return (
    <div className="weather-page min-w-0 space-y-5">
      <header className="weather-header glass-surface-strong rounded-2xl p-5">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-fog-silver">{t('weather.pageTitle')}</h1>
            <p className="mt-1 max-w-2xl text-sm text-cloud-grey">{t('weather.pageDescription')}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`weather-status weather-status--${statusKey}`}>
              {t(`weather.status.${statusKey}`)}
            </span>
            <Button variant="secondary" onClick={refresh} disabled={loading}>
              <RefreshCw className={`h-4 w-4 text-sky-300 ${loading ? 'animate-spin' : ''}`} />
              <span className="ms-2">{t('weather.refresh')}</span>
            </Button>
          </div>
        </div>

        <div className="mt-5 grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cyan-300" />
            <input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setResults([]);
              }}
              placeholder={t('weather.searchPlaceholder')}
              className="weather-search w-full rounded-xl border border-rain-mist/30 bg-white/5 py-3 ps-10 pe-3 text-fog-silver outline-none placeholder:text-cloud-grey/70 focus:border-rain-mist/70"
            />
            {query.trim().length >= 2 && (
              <div className="weather-search-results absolute z-30 mt-2 max-h-64 w-full overflow-y-auto rounded-xl border border-rain-mist/30 bg-[#10243A]/95 p-1 shadow-2xl backdrop-blur-xl">
                {searching ? (
                  <p className="px-3 py-2 text-sm text-cloud-grey">{t('weather.searching')}</p>
                ) : results.length ? results.map((location) => (
                  <button
                    type="button"
                    key={`${location.latitude}-${location.longitude}`}
                    onClick={() => {
                      selectLocation(location);
                      setQuery('');
                      setResults([]);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-start text-sm text-fog-silver hover:bg-white/10"
                  >
                    <MapPin className="h-4 w-4 text-cyan-300" />
                    <span>{location.name}<span className="block text-xs text-cloud-grey">{location.admin1} {location.country}</span></span>
                  </button>
                )) : (
                  <p className="px-3 py-2 text-sm text-cloud-grey">{t('weather.noLocations')}</p>
                )}
              </div>
            )}
          </div>
          <Button variant="secondary" onClick={useCurrentLocation}>
            <Navigation className="h-4 w-4 text-cyan-300" />
            <span className="ms-2">{t('weather.useLocation')}</span>
          </Button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-cloud-grey">
          <span className="flex items-center gap-2 text-fog-silver"><MapPin className="h-4 w-4 text-cyan-300" />{selectedLocation.name}, {selectedLocation.country}</span>
          {cacheRecord && <span>{t('weather.lastUpdated')}: {new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(cacheRecord.updatedAt)}</span>}
        </div>
        {locationError && <p className="mt-2 text-sm text-amber-200">{t(`weather.locationErrors.${locationError}`)}</p>}
      </header>

      {!weather && loading && (
        <div className="glass-card flex min-h-64 items-center justify-center text-cloud-grey">
          {t('weather.loading')}
        </div>
      )}

      {!weather && !loading && (
        <div className="glass-card min-h-64 text-center">
          <Umbrella className="mx-auto h-10 w-10 text-rain-mist" />
          <h2 className="mt-3 text-lg font-semibold">{t('weather.noDataTitle')}</h2>
          <p className="mt-1 text-sm text-cloud-grey">{isOnline ? (error || t('weather.noDataDescription')) : t('weather.offlineNoCache')}</p>
        </div>
      )}

      {weather && (
        <>
          {(!isOnline || isStale) && (
            <div className="weather-notice rounded-xl border border-amber-200/30 bg-amber-300/10 px-4 py-3 text-sm text-amber-100">
              {!isOnline ? t('weather.offlineCached') : t('weather.expiredCached')}
            </div>
          )}

          <section className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(280px,.65fr)]" aria-label={t('weather.overview')}>
            <div className="weather-overview glass-surface-strong rounded-2xl p-6">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm text-cloud-grey">{condition}</p>
                  <div className="mt-1 text-6xl font-semibold tabular-nums text-fog-silver">
                    <AnimatedNumber value={Math.round(weather.current.temperature)} locale={locale} suffix="°C" />
                  </div>
                  <p className="mt-2 text-sm text-cloud-grey">
                    {t('weather.feelsLike')}{' '}
                    <AnimatedNumber value={Math.round(weather.current.feelsLike)} locale={locale} suffix="°C" />
                  </p>
                </div>
                <WeatherIcon code={currentCode} className="h-24 w-24" strokeWidth={1.5} />
              </div>
              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  [Droplets, t('weather.humidity'), weather.current.humidity, '%', '--%', 'text-cyan-300'],
                  [Wind, t('weather.windSpeed'), Math.round(weather.current.windSpeed ?? 0), ' km/h', undefined, 'text-teal-300'],
                  [Umbrella, t('weather.rainChance'), weather.hourly[0]?.precipitationProbability, '%', '--%', 'text-sky-300'],
                  [Gauge, t('weather.pressure'), Math.round(weather.current.pressure ?? 0), ' hPa', undefined, 'text-amber-300'],
                ].map(([Icon, label, value, suffix, fallback = '—', iconTone]) => (
                  <div key={label} className="rounded-xl border border-rain-mist/20 bg-white/5 p-3">
                    <Icon className={`h-5 w-5 ${iconTone}`} />
                    <p className="mt-2 text-xs text-cloud-grey">{label}</p>
                    <p className="mt-1 font-semibold tabular-nums text-fog-silver">
                      <AnimatedNumber
                        value={value}
                        locale={locale}
                        suffix={suffix}
                        fallback={fallback}
                        maximumFractionDigits={2}
                      />
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="weather-details glass-surface rounded-2xl p-5">
              <h2 className="text-lg font-semibold">{t('weather.details')}</h2>
              <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-5">
                {                [
                  { label: t('weather.uvIndex'), value: weather.daily[0]?.uvIndex, maximumFractionDigits: 1 },
                  { label: t('weather.windDirection'), text: windDirection(weather.current.windDirection, t) },
                  { label: t('weather.precipitation'), value: weather.current.precipitation ?? 0, suffix: ' mm', maximumFractionDigits: 2 },
                  { label: t('weather.todayRange'), range: [weather.daily[0]?.temperatureMin, weather.daily[0]?.temperatureMax] },
                  { label: t('weather.sunrise'), text: formatTime(weather.daily[0]?.sunrise, locale) },
                  { label: t('weather.sunset'), text: formatTime(weather.daily[0]?.sunset, locale) },
                ].map(({ label, value, text, suffix = '', range, maximumFractionDigits = 0 }) => (
                  <div key={label}>
                    <dt className="text-xs text-cloud-grey">{label}</dt>
                    <dd className="mt-1 font-semibold tabular-nums text-fog-silver">
                      {range ? (
                        <>
                          <AnimatedNumber value={Math.round(range[0])} locale={locale} suffix="°" fallback="--°" />
                          {' / '}
                          <AnimatedNumber value={Math.round(range[1])} locale={locale} suffix="°" fallback="--°" />
                        </>
                      ) : text !== undefined ? (
                        text
                      ) : (
                        <AnimatedNumber
                          value={value}
                          locale={locale}
                          suffix={suffix}
                          maximumFractionDigits={maximumFractionDigits}
                        />
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>

          <section className="glass-surface rounded-2xl p-5" aria-label={t('weather.hourly')}>
            <h2 className="text-lg font-semibold">{t('weather.hourly')}</h2>
            <div className="mt-4 flex gap-3 overflow-x-auto pb-2">
              {weather.hourly.map((hour) => (
                <div key={hour.time} className="min-w-24 rounded-xl border border-rain-mist/20 bg-white/5 px-3 py-3 text-center">
                  <p className="text-xs text-cloud-grey">{formatTime(hour.time, locale)}</p>
                  <WeatherIcon code={hour.weatherCode} className="mx-auto mt-2 h-8 w-8" />
                  <p className="mt-2 font-semibold tabular-nums">
                    <AnimatedNumber value={Math.round(hour.temperature)} locale={locale} suffix="°C" />
                  </p>
                  <p className="mt-1 text-xs text-cloud-grey">
                    <AnimatedNumber value={hour.precipitationProbability ?? 0} locale={locale} suffix="%" />
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="grid gap-5 xl:grid-cols-2">
            <div className="glass-surface rounded-2xl p-5">
              <h2 className="text-lg font-semibold">{t('weather.temperatureChart')}</h2>
              <ChartViewport
                className="mt-4 h-64"
                shouldReduceMotion={shouldReduceMotion}
              >
                {(isAnimationActive) => (
                  <Suspense fallback={chartLoadingFallback}>
                    <WeatherChart
                      type="temperature"
                      data={chartHourly}
                      isAnimationActive={isAnimationActive}
                    />
                  </Suspense>
                )}
              </ChartViewport>
            </div>
            <div className="glass-surface rounded-2xl p-5">
              <h2 className="text-lg font-semibold">{t('weather.precipitationChart')}</h2>
              <ChartViewport
                className="mt-4 h-64"
                shouldReduceMotion={shouldReduceMotion}
              >
                {(isAnimationActive) => (
                  <Suspense fallback={chartLoadingFallback}>
                    <WeatherChart
                      type="precipitation"
                      data={chartHourly}
                      isAnimationActive={isAnimationActive}
                    />
                  </Suspense>
                )}
              </ChartViewport>
            </div>
          </section>

          <section className="glass-surface rounded-2xl p-5" aria-label={t('weather.daily')}>
            <h2 className="text-lg font-semibold">{t('weather.daily')}</h2>
            <div className="mt-4 divide-y divide-rain-mist/20">
              {weather.daily.map((day) => (
                <div key={day.time} className="grid grid-cols-[1fr_auto_auto] items-center gap-4 py-3 first:pt-0 last:pb-0">
                  <div>
                    <p className="font-medium">{formatDay(day.time, locale)}</p>
                    <p className="text-xs text-cloud-grey">{t(`weather.conditions.${getWeatherCodeInfo(day.weatherCode).labelKey}`)}</p>
                  </div>
                  <WeatherIcon code={day.weatherCode} className="h-8 w-8" />
                  <div className="text-end tabular-nums">
                    <span className="font-semibold">
                      <AnimatedNumber value={Math.round(day.temperatureMax)} locale={locale} suffix="°" />
                    </span>{' '}
                    <span className="text-cloud-grey">
                      <AnimatedNumber value={Math.round(day.temperatureMin)} locale={locale} suffix="°" />
                    </span>
                    <p className="text-xs text-cloud-grey">
                      <AnimatedNumber value={day.precipitationProbability ?? 0} locale={locale} suffix="%" />
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="glass-surface rounded-2xl p-5" aria-label={t('weather.advisories.title')}>
            <div className="flex items-center gap-3">
              <TriangleAlert className="h-5 w-5 text-amber-200" />
              <h2 className="text-lg font-semibold">{t('weather.advisories.title')}</h2>
            </div>
            {advisories.length ? (
              <ul className="mt-3 list-disc ps-5 text-sm text-cloud-grey">
                {advisories.map((item) => <li key={item}>{item}</li>)}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-cloud-grey">{t('weather.advisories.none')}</p>
            )}
            <p className="mt-3 text-xs text-cloud-grey">{t('weather.advisories.disclaimer')}</p>
          </section>
        </>
      )}
    </div>
  );
};

export default Weather;
