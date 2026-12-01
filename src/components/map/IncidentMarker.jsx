import { DEFAULT_INCIDENT_ICON, INCIDENT_TYPE_ICONS, SEVERITY_COLORS } from './mapConstants';

const IncidentMarker = ({ incident, size = 38 }) => {
  const severityKey = Object.keys(SEVERITY_COLORS).find(
    (value) => value.toLowerCase() === String(incident?.severity ?? '').trim().toLowerCase(),
  );
  const severity = severityKey ?? 'Not Classified';
  const incidentType = String(incident?.type ?? '')
    .trim()
    .toLowerCase()
    .replaceAll('_', '-');
  const Icon = INCIDENT_TYPE_ICONS[incidentType] ?? DEFAULT_INCIDENT_ICON;

  return (
    <span
      className="flex items-center justify-center rounded-full border-2 border-white/90 shadow-lg"
      style={{
        width: size,
        height: size,
        backgroundColor: SEVERITY_COLORS[severity],
        color: 'white',
      }}
      aria-hidden="true"
    >
      <Icon size={Math.max(16, size * 0.48)} strokeWidth={2.4} />
    </span>
  );
};

export default IncidentMarker;
