import { Activity, CheckCircle2, Siren, TriangleAlert } from 'lucide-react';

const MapStatistics = ({ incidents, t }) => {
  const critical = incidents.filter((incident) => incident.severity === 'Critical').length;
  const active = incidents.filter((incident) => !['Resolved', 'Rejected'].includes(incident.status)).length;
  const resolved = incidents.filter((incident) => incident.status === 'Resolved').length;
  const items = [
    { label: t('dashboard:map.totalIncidents'), value: incidents.length, icon: Activity },
    { label: t('dashboard:map.criticalIncidents'), value: critical, icon: Siren },
    { label: t('dashboard:map.activeIncidents'), value: active, icon: TriangleAlert },
    { label: t('dashboard:map.resolvedIncidents'), value: resolved, icon: CheckCircle2 },
  ];

  return (
    <div className="map-statistics flex gap-2 overflow-x-auto overflow-y-hidden pb-1 sm:grid sm:grid-cols-2 sm:overflow-visible lg:grid-cols-4">
      {items.map(({ label, value, icon: Icon }) => (
        <div key={label} className="flex min-w-[136px] items-center gap-2 rounded-lg border border-rain-mist/30 bg-storm-navy/35 p-2.5 sm:min-w-0">
          <Icon size={16} className="shrink-0 text-rain-mist" />
          <div>
            <p className="text-base font-semibold leading-tight text-fog-silver">{value}</p>
            <p className="text-[11px] text-cloud-grey">{label}</p>
          </div>
        </div>
      ))}
    </div>
  );
};

export default MapStatistics;
