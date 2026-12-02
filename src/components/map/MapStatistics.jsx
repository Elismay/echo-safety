const MapStatistics = ({ incidents, t }) => {
  const critical = incidents.filter((incident) => incident.severity === 'Critical').length;
  const active = incidents.filter((incident) => !['Resolved', 'Rejected'].includes(incident.status)).length;
  const resolved = incidents.filter((incident) => incident.status === 'Resolved').length;
  const items = [
    { label: t('dashboard:map.totalIncidents'), value: incidents.length, tone: '#7dc8e8' },
    { label: t('dashboard:map.criticalIncidents'), value: critical, tone: '#ef4444' },
    { label: t('dashboard:map.activeIncidents'), value: active, tone: '#f97316' },
    { label: t('dashboard:map.resolvedIncidents'), value: resolved, tone: '#22c55e' },
  ].map((item) => item);

  return (
    <div className="map-statistics" role="group" aria-label={t('dashboard:map.title')}>
      {items.map(({ label, value, tone }) => (
        <div key={label} className="map-statistics-item" style={{ '--tone': tone }}>
          <p className="map-statistics-value">{value}</p>
          <p className="map-statistics-label">{label}</p>
        </div>
      ))}
    </div>
  );
};

export default MapStatistics;
