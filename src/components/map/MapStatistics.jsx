import { memo, useMemo } from 'react';
import { Activity, AlertTriangle, CheckCircle2, Radio } from 'lucide-react';
import AnimatedNumber from '../common/AnimatedNumber';

const MapStatistics = ({ incidents, t }) => {
  const items = useMemo(() => {
    const critical = incidents.filter((incident) => incident.severity === 'Critical').length;
    const active = incidents.filter((incident) => !['Resolved', 'Rejected'].includes(incident.status)).length;
    const resolved = incidents.filter((incident) => incident.status === 'Resolved').length;

    return [
      { label: t('dashboard:map.totalIncidents'), value: incidents.length, tone: '#38bdf8', Icon: Activity },
      { label: t('dashboard:map.criticalIncidents'), value: critical, tone: '#f87171', Icon: AlertTriangle },
      { label: t('dashboard:map.activeIncidents'), value: active, tone: '#fbbf24', Icon: Radio },
      { label: t('dashboard:map.resolvedIncidents'), value: resolved, tone: '#34d399', Icon: CheckCircle2 },
    ];
  }, [incidents, t]);

  return (
    <div className="map-statistics" role="group" aria-label={t('dashboard:map.title')}>
      {items.map(({ label, value, tone, Icon }) => (
        <div key={label} className="map-statistics-item" style={{ '--tone': tone }}>
          <div className="map-statistics-copy">
            <AnimatedNumber className="map-statistics-value" value={value} />
            <p className="map-statistics-label">{label}</p>
          </div>
          <span className="map-statistics-icon">
            <Icon aria-hidden="true" size={22} strokeWidth={2.2} />
          </span>
        </div>
      ))}
    </div>
  );
};

export default memo(MapStatistics);
