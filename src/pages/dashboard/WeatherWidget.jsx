import { useTranslation } from 'react-i18next';

const WeatherWidget = () => {
  const { t } = useTranslation('dashboard');
  return (
    <div className="glass-surface rounded-xl border border-rain-mist/30 h-full">
      <div className="p-4 border-b border-rain-mist/30">
        <h2 className="text-lg font-medium text-fog-silver">{t('weather.title')}</h2>
      </div>
      <div className="p-4 space-y-4">
        <div className="text-center py-4">
          <svg className="w-20 h-20 mx-auto text-rain-mist opacity-80" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 15.5A5.5 5.5 0 017.5 10a5.5 5.5 0 0111 0 5.5 5.5 0 01-11 0zM7 15v5M11 15v5M15 15v5M19 15v5" />
          </svg>
        </div>

        <div className="text-center space-y-1">
          <div className="text-4xl font-bold text-fog-silver font-mono tabular-nums">--°C</div>
          <div className="text-cloud-grey text-sm uppercase tracking-wide">--</div>
        </div>

        <div className="grid grid-cols-2 gap-4 pt-2">
          <div className="glass-surface rounded-lg p-3 text-center border border-rain-mist/20">
            <div className="text-xs text-cloud-grey uppercase tracking-wider mb-1">{t('weather.humidity')}</div>
            <div className="text-lg font-semibold text-fog-silver font-mono tabular-nums">--%</div>
          </div>
          <div className="glass-surface rounded-lg p-3 text-center border border-rain-mist/20">
            <div className="text-xs text-cloud-grey uppercase tracking-wider mb-1">{t('weather.windSpeed')}</div>
            <div className="text-lg font-semibold text-fog-silver font-mono tabular-nums">-- km/h</div>
          </div>
        </div>

        <div className="pt-4 border-t border-rain-mist/30">
          <p className="text-cloud-grey text-sm text-center">{t('weather.integrationComingSoon')}</p>
        </div>
      </div>
    </div>
  );
};

export default WeatherWidget;