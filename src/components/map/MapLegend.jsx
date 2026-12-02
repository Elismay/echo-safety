import { getSeverityTranslationKey, SEVERITY_COLORS } from './mapConstants';

const MapLegend = ({ t }) => (
  <div
    role="group"
    aria-label={t('dashboard:map.legend')}
    className="map-legend map-overlay-panel absolute bottom-3 start-3 z-20 max-w-[220px] rounded-lg border p-3 shadow-xl backdrop-blur-xl"
  >
    <p className="mb-2 text-sm font-semibold text-fog-silver">
      {t('reports:severity')}
    </p>
    <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
      {Object.entries(SEVERITY_COLORS).map(([severity, color]) => (
        <span key={severity} className="flex items-center gap-2 text-xs leading-tight text-fog-silver">
          <span className="h-3 w-3 shrink-0 rounded-full shadow-[0_0_0_1px_rgba(255,255,255,0.35)]" style={{ backgroundColor: color }} />
          {t(`common:severity.${getSeverityTranslationKey(severity)}`, { defaultValue: severity })}
        </span>
      ))}
    </div>
    <div className="mt-3 flex items-center gap-2 border-t border-white/15 pt-2.5 text-xs text-fog-silver">
      <span className="map-location-key" aria-hidden="true"><span /></span>
      {t('dashboard:map.currentLocation')}
    </div>
  </div>
);

export default MapLegend;
