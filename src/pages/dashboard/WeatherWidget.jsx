import { CloudFog } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const WeatherWidget = () => {
  const { t } = useTranslation('dashboard');
  return (
    <div className="weather-widget glass-surface rounded-xl border border-rain-mist/30 h-full">
      <div className="weather-widget-header p-4 border-b border-rain-mist/30">
        <h2 className="text-lg font-medium text-fog-silver">{t('weather.title')}</h2>
      </div>
      <div className="weather-widget-content p-4 space-y-4">
        <div className="weather-widget-icon text-center py-4">
          <CloudFog
            className="mx-auto h-20 w-20 text-rain-mist opacity-80"
            strokeWidth={1.5}
            aria-hidden="true"
          />
        </div>

        <div className="weather-widget-readings text-center space-y-1">
          <div className="text-4xl font-bold text-fog-silver font-mono tabular-nums">--°C</div>
          <div className="text-cloud-grey text-sm uppercase tracking-wide">--</div>
        </div>

        <div className="weather-widget-metrics grid grid-cols-2 gap-4 pt-2">
          <div className="glass-surface rounded-lg p-3 text-center border border-rain-mist/20">
            <div className="text-xs text-cloud-grey uppercase tracking-wider mb-1">{t('weather.humidity')}</div>
            <div className="text-lg font-semibold text-fog-silver font-mono tabular-nums">--%</div>
          </div>
          <div className="glass-surface rounded-lg p-3 text-center border border-rain-mist/20">
            <div className="text-xs text-cloud-grey uppercase tracking-wider mb-1">{t('weather.windSpeed')}</div>
            <div className="text-lg font-semibold text-fog-silver font-mono tabular-nums">-- km/h</div>
          </div>
        </div>

        <div className="weather-widget-note pt-4 border-t border-rain-mist/30">
          <p className="text-cloud-grey text-sm text-center">{t('weather.integrationComingSoon')}</p>
        </div>
      </div>
    </div>
  );
};

export default WeatherWidget;