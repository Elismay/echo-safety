import { CalendarDays, MapPin } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatLocalizedDateTime } from '../../utils/localeFormat';
import IncidentMarker from './IncidentMarker';
import { getSeverityTranslationKey } from './mapConstants';

const IncidentPopup = ({ incident, imageUrl, onViewDetails }) => {
  const { t, i18n } = useTranslation(['reports', 'common']);

  return (
    <article className="w-[260px] max-w-[calc(100vw-48px)] rounded-xl bg-storm-navy text-fog-silver">
      {imageUrl && (
        <img
          src={imageUrl}
          alt=""
          className="h-24 w-full rounded-t-xl object-cover"
        />
      )}
      <div className="space-y-2 p-3">
        <div className="flex items-start gap-2">
          <IncidentMarker incident={incident} size={34} />
          <div className="min-w-0">
            <h3 className="line-clamp-2 text-sm font-semibold">{incident.title}</h3>
            <p className="text-xs text-rain-mist">
              {t(`reports:types.${incident.type}`, { defaultValue: incident.type })}
            </p>
          </div>
        </div>
        <p className="line-clamp-2 text-xs text-cloud-grey">{incident.description}</p>
        <div className="grid grid-cols-2 gap-1 text-[11px] text-cloud-grey">
          <span>
            {t('reports:severity')}: {t(`common:severity.${getSeverityTranslationKey(incident.severity)}`)}
          </span>
          <span>{incident.status}</span>
        </div>
        <div className="flex items-center gap-1 text-[11px] text-cloud-grey">
          <CalendarDays size={12} />
          {formatLocalizedDateTime(incident.createdAt, i18n.language) ??
            t('common:state.notAvailable')}
        </div>
        {incident.location && (
          <div className="flex items-center gap-1 text-[11px] text-cloud-grey">
            <MapPin size={12} />
            <span className="truncate">{incident.location}</span>
          </div>
        )}
        <button
          type="button"
          onClick={onViewDetails}
          className="mt-1 w-full rounded-lg bg-rain-mist px-3 py-2 text-xs font-semibold text-storm-navy"
        >
          {t('common:actions.viewDetails')}
        </button>
      </div>
    </article>
  );
};

export default IncidentPopup;
