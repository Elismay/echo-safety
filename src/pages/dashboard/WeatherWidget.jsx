import { Droplets, MapPin, Wind } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import WeatherIcon from '../../components/weather/WeatherIcon';
import AnimatedNumber from '../../components/common/AnimatedNumber';
import { WeatherWidgetSkeleton } from '../../components/skeletons/WeatherSkeletons';
import { getWeatherCodeInfo } from '../../utils/weatherCodes';
import { useWeather } from '../../hooks/useWeather';

const WeatherWidget = () => {
  const { t, i18n } = useTranslation('dashboard');
  const navigate = useNavigate();
  const { selectedLocation, weather, loading, isOnline, isStale, cacheRecord } = useWeather();

  const current = weather?.current;
  const codeInfo = getWeatherCodeInfo(current?.weatherCode);
  const status = !isOnline ? t('weather.status.offline') : isStale ? t('weather.status.cached') : t('weather.status.live');
  const statusTone = !isOnline ? 'offline' : isStale ? 'stale' : 'live';

  return (
    <div className="weather-widget glass-surface rounded-xl h-full overflow-hidden">
      <div className="weather-widget-header flex items-center justify-between gap-2 p-4 border-b border-rain-mist/30">
        <h2 className="text-lg font-medium text-fog-silver">{t('weather.title')}</h2>
        <span className={`weather-widget-status weather-widget-status--${statusTone}`}>{status}</span>
      </div>
      {loading && !current ? (
        <WeatherWidgetSkeleton label={t('weather.loading')} />
      ) : !current ? (
        <div className="p-6 text-center text-sm text-cloud-grey">{t('weather.unavailable')}</div>
      ) : (
        <div className="weather-widget-content p-4 space-y-4">
          <p className="col-span-2 flex items-center gap-1 text-xs text-cloud-grey">
            <MapPin className="weather-widget-location-icon h-3 w-3 text-rain-mist" />
            {selectedLocation.name}
          </p>
          <div className="weather-widget-icon text-center">
            <WeatherIcon code={current.weatherCode} className="mx-auto h-16 w-16 text-rain-mist" />
          </div>
          <div className="weather-widget-readings text-center">
            <div className="text-4xl font-bold text-fog-silver tabular-nums">
              <AnimatedNumber value={Math.round(current.temperature)} locale={i18n.language} suffix="°C" />
            </div>
            <div className="text-cloud-grey text-sm">{t(`weather.conditions.${codeInfo.labelKey}`)}</div>
            <div className="text-xs text-cloud-grey mt-1">
              {t('weather.feelsLike')}{' '}
              <AnimatedNumber value={Math.round(current.feelsLike)} locale={i18n.language} suffix="°C" />
            </div>
          </div>
          <div className="weather-widget-metrics grid grid-cols-2 gap-2">
            <div className="glass-surface rounded-lg p-2 text-center border border-rain-mist/20">
              <div className="weather-widget-metric-label text-xs text-cloud-grey mb-1">
                <Droplets aria-hidden="true" size={14} />
                {t('weather.humidity')}
              </div>
              <div className="text-sm font-semibold text-fog-silver tabular-nums">
                <AnimatedNumber
                  value={current.humidity}
                  locale={i18n.language}
                  suffix="%"
                  fallback="--%"
                />
              </div>
            </div>
            <div className="glass-surface rounded-lg p-2 text-center border border-rain-mist/20">
              <div className="weather-widget-metric-label text-xs text-cloud-grey mb-1">
                <Wind aria-hidden="true" size={14} />
                {t('weather.windSpeed')}
              </div>
              <div className="text-sm font-semibold text-fog-silver tabular-nums">
                <AnimatedNumber value={Math.round(current.windSpeed ?? 0)} locale={i18n.language} suffix=" km/h" />
              </div>
            </div>
          </div>
          {weather.hourly?.length > 0 && (
            <div className="weather-widget-forecast col-span-2 flex justify-between gap-2 border-t border-rain-mist/20 pt-3">
              {weather.hourly.slice(1, 4).map((hour) => (
                <div key={hour.time} className="text-center">
                  <WeatherIcon code={hour.weatherCode} className="weather-widget-hourly-icon mx-auto h-6 w-6 text-rain-mist" />
                  <div className="mt-1 text-xs tabular-nums">
                    <AnimatedNumber value={Math.round(hour.temperature)} locale={i18n.language} suffix="°" />
                  </div>
                </div>
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={() => navigate('/weather')}
            className="col-span-2 w-full rounded-lg border border-rain-mist/30 bg-white/5 px-3 py-2 text-sm text-fog-silver hover:bg-white/10"
          >
            {t('weather.openWeather')}
          </button>
          {cacheRecord && (
            <p className="col-span-2 text-center text-xs text-cloud-grey">
              {t('weather.lastUpdated')}: {new Intl.DateTimeFormat(undefined, { dateStyle: 'short', timeStyle: 'short' }).format(cacheRecord.updatedAt)}
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default WeatherWidget;