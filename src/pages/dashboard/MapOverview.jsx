import { useState, useMemo, useEffect } from 'react';
import { useIncidents } from '../../context/incidentsContext';
import { useTranslation } from 'react-i18next';
import { formatLocalizedDateTime } from '../../utils/localeFormat';
import Spinner from '../../components/common/Spinner';
import Alert from '../../components/common/Alert';

function CloseIcon({ className }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}

function LocationIcon({ className }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
      />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
  );
}

function CalendarIcon({ className }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
      />
    </svg>
  );
}

function InfoIcon({ className }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
      />
    </svg>
  );
}

function FloodIcon({ className }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M3 15c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 3 2M3 19c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 3 2"
      />
    </svg>
  );
}

function SnowfallIcon({ className }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M12 3v18M5.636 5.636l12.728 12.728M18.364 5.636L5.636 18.364"
      />
    </svg>
  );
}

function LandslideIcon({ className }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 19l7-11 4 6 3-4 4 9H3z" />
    </svg>
  );
}

function WildfireIcon({ className }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M17.657 18.657A8 8 0 016.343 7.343S7 9 9 10c0-2 .5-5 2.986-7C14 5 16.09 5.777 17.656 7.343A7.975 7.975 0 0120 13a7.975 7.975 0 01-2.343 5.657z"
      />
    </svg>
  );
}

function BlockedRoadIcon({ className }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9" strokeWidth={2} />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h8" />
    </svg>
  );
}

function HeavyRainIcon({ className }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M8 19v2m4-2v2m4-2v2"
      />
    </svg>
  );
}

function InfrastructureIcon({ className }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M13 10V3L4 14h7v7l9-11h-7z"
      />
    </svg>
  );
}

function TypeIcon({ icon, className }) {
  if (!icon) {
    return (
      <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="10" strokeWidth={2} />
      </svg>
    );
  }

  if (typeof icon === 'function' || (typeof icon === 'object' && '$$typeof' in icon)) {
    const IconComponent = icon;
    return <IconComponent className={className} />;
  }

  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10" strokeWidth={2} />
    </svg>
  );
}

function clampPercent(value) {
  return Math.min(100, Math.max(0, value));
}

const EmptyState = ({ message }) => {
  const { t } = useTranslation(['dashboard', 'common']);
  return (
  <div className="flex flex-col items-center justify-center h-full text-center p-8">
    <svg
      className="w-16 h-16 mx-auto mb-4 opacity-30"
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.5}
        d="M9 20l-5.447-5.447A1 1 0 013 12.383V6.617a1 1 0 01.553-.894L9 4m0 0l5.447-5.447A1 1 0 0121 6.617v5.766a1 1 0 01-.553.894L15 20M9 4v12M15 4v12"
      />
    </svg>
    <p className="text-lg font-medium text-fog-silver">{t('dashboard:map.noIncidents')}</p>
    <p className="text-cloud-grey text-sm mt-1">{message ?? t('dashboard:map.empty')}</p>
  </div>
  );
};

const typeColors = {
  flood: 'bg-blue-500',
  snowfall: 'bg-indigo-500',
  landslide: 'bg-amber-500',
  wildfire: 'bg-red-500',
  'blocked-road': 'bg-orange-500',
  'heavy-rain': 'bg-sky-500',
  infrastructure: 'bg-purple-500',
};

const typeIcons = {
  flood: FloodIcon,
  snowfall: SnowfallIcon,
  landslide: LandslideIcon,
  wildfire: WildfireIcon,
  'blocked-road': BlockedRoadIcon,
  'heavy-rain': HeavyRainIcon,
  infrastructure: InfrastructureIcon,
};

const statusBgs = {
  Pending: 'bg-amber-500/20',
  Verified: 'bg-sky-500/20',
  Processing: 'bg-blue-500/20',
  Resolved: 'bg-cyan-500/20',
  Rejected: 'bg-red-500/20',
};

const statusRings = {
  Pending: 'ring-amber-400',
  Verified: 'ring-sky-400',
  Processing: 'ring-blue-400',
  Resolved: 'ring-cyan-400',
  Rejected: 'ring-red-400',
};

const SEVERITY_LEVELS = ['Low', 'Moderate', 'High', 'Critical'];

function getTypeColor(type) {
  return typeColors[type] ?? 'bg-gray-500';
}

function getTypeIcon(type) {
  return typeIcons[type] ?? null;
}

function getStatusBg(status) {
  return statusBgs[status] ?? 'bg-gray-500/20';
}

function getStatusRing(status) {
  return statusRings[status] ?? 'ring-gray-400';
}

function formatTypeLabel(type) {
  if (!type) return 'Unknown';
  return type.charAt(0).toUpperCase() + type.slice(1).replace('-', ' ');
}

function getTypeInfo(type, typeMap) {
  if (!type) return null;
  if (typeMap?.has(type)) {
    return typeMap.get(type);
  }
  return {
    id: type,
    label: formatTypeLabel(type),
    color: getTypeColor(type),
    icon: getTypeIcon(type),
  };
}

function getStatusInfo(status, statusMap) {
  if (!status) return null;
  if (statusMap?.has(status)) {
    return statusMap.get(status);
  }
  return {
    id: status,
    label: status,
    bg: getStatusBg(status),
    ring: getStatusRing(status),
  };
}

const MapOverview = () => {
  const { t, i18n } = useTranslation(['dashboard', 'reports', 'common']);
  const { incidents, isLoading, error, refresh } = useIncidents();
  const [selectedIncidentId, setSelectedIncidentId] = useState(null);
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const typeMap = useMemo(() => {
    const map = new Map();
    for (const incident of incidents) {
      const typeId = incident.type;
      if (typeId && !map.has(typeId)) {
        map.set(typeId, {
          id: typeId,
          label: formatTypeLabel(typeId),
          color: getTypeColor(typeId),
          icon: getTypeIcon(typeId),
        });
      }
    }
    return map;
  }, [incidents]);

  const statusMap = useMemo(() => {
    const map = new Map();
    for (const incident of incidents) {
      const statusId = incident.status;
      if (statusId && !map.has(statusId)) {
        map.set(statusId, {
          id: statusId,
          label: statusId,
          bg: getStatusBg(statusId),
          ring: getStatusRing(statusId),
        });
      }
    }
    return map;
  }, [incidents]);

  const filteredIncidents = useMemo(() => {
    return incidents.filter((incident) => {
      const typeMatch = typeFilter === 'all' || incident.type === typeFilter;
      const statusMatch = statusFilter === 'all' || incident.status === statusFilter;
      return typeMatch && statusMatch;
    });
  }, [incidents, typeFilter, statusFilter]);

  const selectedIncident = useMemo(
    () => filteredIncidents.find((i) => i.id === selectedIncidentId) ?? null,
    [filteredIncidents, selectedIncidentId]
  );

  useEffect(() => {
    if (!selectedIncident) return;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setSelectedIncidentId(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedIncident]);

  if (isLoading) {
    return (
      <section className="min-h-[600px]">
        <div className="glass-surface rounded-xl border border-rain-mist/30 h-full flex items-center justify-center">
          <Spinner size="lg" label="Loading incidents..." />
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="min-h-[600px]">
        <div className="glass-surface rounded-xl border border-rain-mist/30 h-full flex items-center justify-center p-4">
          <Alert type="error" title={t('common:actions.error')}>
            {error}
            <button
              type="button"
              onClick={refresh}
              className="mt-4 text-sm text-rain-mist hover:underline"
            >
              {t('common:actions.retry')}
            </button>
          </Alert>
        </div>
      </section>
    );
  }

  return (
    <section className="min-h-[600px]">
      <div className="glass-surface rounded-xl border border-rain-mist/30 h-full flex flex-col">
        <div className="p-4 border-b border-rain-mist/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <h2 className="text-lg font-medium text-fog-silver">{t('dashboard:map.title')}</h2>

          <div className="flex flex-wrap gap-2">
            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setSelectedIncidentId(null);
              }}
              className="input text-sm py-1.5 px-3 min-w-[150px]"
              aria-label={t('reports:typeField')}
            >
              <option value="all">{t('reports:allTypes')}</option>
              {Array.from(typeMap.values()).map((type) => (
                <option key={type.id} value={type.id}>{t(`reports:types.${type.id}`, type.label)}</option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setSelectedIncidentId(null);
              }}
              className="input text-sm py-1.5 px-3 min-w-[150px]"
              aria-label={t('reports:status')}
            >
              <option value="all">{t('reports:allStatuses')}</option>
              {Array.from(statusMap.values()).map((status) => (
                <option key={status.id} value={status.id}>{t(`common:status.${status.id.toLowerCase()}`, status.label)}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-1 min-h-[520px] relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-rain-blue/10 via-rain-blue/5 to-storm-navy/10 pointer-events-none" />

          {incidents.length > 0 ? (
            <div className="relative h-full w-full p-4">
              {filteredIncidents.length > 0 ? (
                filteredIncidents.map((incident) => {
                  const rawX = incident.x;
                  const rawY = incident.y;
                  const hasValidCoords =
                    typeof rawX === 'number' &&
                    typeof rawY === 'number' &&
                    Number.isFinite(rawX) &&
                    Number.isFinite(rawY);

                  if (!hasValidCoords) return null;

                  const x = clampPercent(rawX);
                  const y = clampPercent(rawY);
                  const typeInfo = getTypeInfo(incident.type, typeMap);
                  const statusInfo = getStatusInfo(incident.status, statusMap);
                  const typeLabel = incident.type
                    ? t(`reports:types.${incident.type}`, { defaultValue: typeInfo?.label ?? incident.type })
                    : t('common:state.unknown');
                  const statusLabel = incident.status
                    ? t(`common:status.${incident.status.toLowerCase()}`, { defaultValue: statusInfo?.label ?? incident.status })
                    : t('common:state.unknown');
                  const severityLabel = SEVERITY_LEVELS.includes(incident.severity)
                    ? t(`common:severity.${incident.severity.toLowerCase()}`)
                    : t('common:severity.unclassified');
                  const isSelected = incident.id === selectedIncidentId;

                  return (
                    <button
                      key={incident.id}
                      type="button"
                      onClick={() => setSelectedIncidentId(incident.id)}
                      className={`absolute transition-all duration-200 hover:scale-110 focus:outline-none focus:ring-2 focus:ring-rain-mist focus:ring-offset-2 focus:ring-offset-storm-navy ${
                        isSelected ? 'z-20 scale-110' : 'z-10'
                      }`}
                      style={{
                        left: `calc(${x}% - 24px)`,
                        top: `calc(${y}% - 24px)`,
                      }}
                      aria-label={`${typeLabel} - ${statusLabel} - ${t('reports:severityLabel', { severity: severityLabel })}`}
                      aria-pressed={isSelected}
                    >
                      <div className="relative group">
                        <div
                          className={`w-12 h-12 rounded-full flex items-center justify-center ${
                            typeInfo?.color ?? getTypeColor(incident.type)
                          } ${statusInfo?.ring ?? getStatusRing(incident.status)} ring-2 ring-offset-2 ring-offset-storm-navy shadow-lg`}
                        >
                          <TypeIcon icon={typeInfo?.icon} className="w-5 h-5 text-white" />
                        </div>
                        <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-max px-2 py-1 text-xs font-medium text-storm-navy bg-white/90 rounded shadow-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
                          {typeLabel} - {severityLabel}
                        </div>
                      </div>
                    </button>
                  );
                })
              ) : (
                <EmptyState message={t('dashboard:map.empty')} />
              )}
            </div>
          ) : (
            <EmptyState />
          )}

          {selectedIncident && (
            <div className="absolute inset-0 z-30 flex items-end justify-center p-4 lg:items-center lg:justify-start  lg:p-6 pointer-events-none">
              <div className="w-full lg:w-80 bg-[#182B40]/95 backdrop-blur-2xl rounded-xl border border-[#A9C5D8]/40 shadow-2xl animate-slide-up pointer-events-auto">
                <div className="p-4 border-b border-rain-mist/30 flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-semibold text-fog-silver">
                      {selectedIncident.title ?? t('common:state.unknown')}
                    </h3>
                    <p className="text-sm text-cloud-grey mt-1">
                      {selectedIncident.location ?? t('common:actions.unknownLocation')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedIncidentId(null)}
                    className="p-1 text-cloud-grey hover:text-fog-silver hover:bg-white/5 rounded-lg transition-colors shrink-0"
                    aria-label={t('common:actions.close')}
                  >
                    <CloseIcon className="w-5 h-5" />
                  </button>
                </div>
                <div className="p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <InfoIcon className="w-4 h-4 text-rain-mist flex-shrink-0" />
                    <span className="text-sm text-cloud-grey">{t('common:actions.type')}:</span>
                    <span className="text-sm font-medium text-fog-silver">
                      {selectedIncident.type
                        ? t(`reports:types.${selectedIncident.type}`, { defaultValue: getTypeInfo(selectedIncident.type, typeMap)?.label ?? selectedIncident.type })
                        : t('common:state.unknown')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-3 h-3 rounded-full ring-2 ring-offset-1 ring-offset-storm-navy ${
                        getStatusInfo(selectedIncident.status, statusMap)?.bg ?? getStatusBg(selectedIncident.status)
                      } ${
                        getStatusInfo(selectedIncident.status, statusMap)?.ring ?? getStatusRing(selectedIncident.status)
                      }`}
                      aria-hidden="true"
                    />
                    <span className="text-sm text-cloud-grey">{t('common:actions.status')}:</span>
                    <span className="text-sm font-medium text-fog-silver capitalize">
                      {selectedIncident.status
                        ? t(`common:status.${selectedIncident.status.toLowerCase()}`, { defaultValue: getStatusInfo(selectedIncident.status, statusMap)?.label ?? selectedIncident.status })
                        : t('common:state.unknown')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <InfoIcon className="w-4 h-4 text-rain-mist flex-shrink-0" />
                    <span className="text-sm text-cloud-grey">{t('common:actions.severity')}:</span>
                    <span className="text-sm font-medium text-fog-silver">
                      {SEVERITY_LEVELS.includes(selectedIncident.severity)
                        ? t(`common:severity.${selectedIncident.severity.toLowerCase()}`)
                        : t('common:severity.unclassified')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <LocationIcon className="w-4 h-4 text-cloud-grey flex-shrink-0" />
                    <span className="text-sm text-cloud-grey">
                      {selectedIncident.location ?? t('common:actions.unknownLocation')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CalendarIcon className="w-4 h-4 text-cloud-grey flex-shrink-0" />
                    <span className="text-sm text-cloud-grey">{t('dashboard:map.reported')}:</span>
                    <span className="text-sm font-mono text-fog-silver">
                      {formatLocalizedDateTime(selectedIncident.createdAt, i18n.language) ?? t('common:actions.unknownDate')}
                    </span>
                  </div>
                  <div className="pt-3 border-t border-rain-mist/30">
                    <p className="text-sm text-cloud-grey">
                      {selectedIncident.description ?? t('reports:descriptionEmpty')}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="z-20 absolute bottom-4 start-4 end-4 lg:start-auto lg:end-4 lg:bottom-auto lg:top-4 lg:w-56 lg:flex lg:flex-col lg:items-end pointer-events-none">
            <div className="glass-surface rounded-lg border border-rain-mist/30 p-3 mb-2 lg:mb-0 w-full pointer-events-auto">
              <h4 className="text-xs font-semibold text-fog-silver mb-2 flex items-center gap-1">
                <InfoIcon className="w-3 h-3" />
                {t('dashboard:map.legend')}
              </h4>
              <div className="space-y-2 text-xs">
                {Array.from(typeMap.values()).length > 0 || Array.from(statusMap.values()).length > 0 ? (
                  <>
                    {Array.from(typeMap.values()).length > 0 && (
                      <div className="space-y-2">
                        {Array.from(typeMap.values()).map((type) => (
                          <div key={type.id} className="flex items-center gap-2">
                            <div
                              className={`w-3 h-3 rounded-full ${
                                type.color ?? 'bg-gray-500'
                              } ring-1 ring-white/30`}
                            />
                            <span className="text-cloud-grey">{t(`reports:types.${type.id}`, type.label)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {Array.from(statusMap.values()).length > 0 && (
                      <div className={Array.from(typeMap.values()).length > 0 ? 'pt-2 border-t border-rain-mist/20' : ''}>
                        <h5 className="text-[10px] font-semibold text-cloud-grey uppercase tracking-wider mb-1">
                          {t('common:actions.status')}
                        </h5>
                        <div className="space-y-1">
                          {Array.from(statusMap.values()).map((status) => (
                            <div key={status.id} className="flex items-center gap-2">
                              <div
                                className={`w-3 h-3 rounded-full ring-2 ring-offset-1 ring-offset-storm-navy ${
                                  status.bg ?? 'bg-gray-500/20'
                                } ${status.ring ?? 'ring-gray-400'}`}
                              />
                              <span className="text-cloud-grey capitalize">{t(`common:status.${status.id.toLowerCase()}`, status.label)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-cloud-grey text-center py-2">{t('dashboard:map.noLegend')}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default MapOverview;