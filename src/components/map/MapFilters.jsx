import { SlidersHorizontal, X } from 'lucide-react';
import { getSeverityTranslationKey } from './mapConstants';

const TYPES = ['flood', 'snowfall', 'landslide', 'wildfire', 'blocked-road', 'infrastructure', 'other'];
const SEVERITIES = ['Low', 'Moderate', 'High', 'Critical', 'Not Classified'];
const STATUSES = ['Pending', 'Verified', 'Processing', 'Resolved'];

const ToggleGroup = ({
  title,
  options,
  values,
  onChange,
  labels,
  removeBlueBorder = false,
  className = '',
}) => (
  <fieldset className={`space-y-2 ${className}`.trim()}>
    <legend className="text-xs font-semibold text-fog-silver">{title}</legend>
    <div className="flex flex-wrap gap-1.5">
      {options.map((option) => {
        const active = values.includes(option);
        return (
          <button
            key={option}
            type="button"
            onClick={() =>
              onChange(
                active
                  ? values.filter((value) => value !== option)
                  : [...values, option],
              )
            }
            className={`map-filter-option rounded-full border px-3 py-1.5 text-xs transition ${
              removeBlueBorder ? 'map-filter-option--borderless' : ''
            } ${
              active
                ? 'bg-rain-mist/20 text-fog-silver'
                : 'text-cloud-grey hover:bg-white/5'
            }`}
            aria-pressed={active}
          >
            {labels?.[option] ?? option}
          </button>
        );
      })}
    </div>
  </fieldset>
);

const MapFilters = ({
  open,
  onClose,
  filters,
  setFilters,
  count,
  t,
}) => {
  const clear = () =>
    setFilters({
      types: [],
      severities: [],
      statuses: [],
      dateRange: 'all',
      startDate: '',
      endDate: '',
    });

  return (
    <aside
      id="map-filters-panel"
      aria-labelledby="map-filters-title"
      hidden={!open}
      className="map-filters-panel map-overlay-panel absolute start-3 top-14 z-[60] flex max-h-[calc(100%-4rem)] w-[min(360px,calc(100%-5rem))] flex-col overflow-hidden rounded-xl border p-4 shadow-2xl backdrop-blur-xl"
    >
      <div className="mb-4 flex shrink-0 items-center justify-between">
        <h2 id="map-filters-title" className="flex items-center gap-2 text-sm font-semibold text-fog-silver">
          <SlidersHorizontal size={16} />
          {t('dashboard:map.filters')}
        </h2>
        <button type="button" onClick={onClose} className="rounded p-1 text-cloud-grey hover:text-fog-silver" aria-label={t('common:actions.close')}>
          <X size={16} />
        </button>
      </div>
      <div className="scroll-area min-h-0 flex-1 space-y-4 overflow-y-auto pe-1">
        <ToggleGroup
          title={t('reports:typeField')}
          options={TYPES}
          values={filters.types}
          onChange={(types) => setFilters((current) => ({ ...current, types }))}
          labels={Object.fromEntries(TYPES.map((value) => [value, t(`reports:types.${value}`, { defaultValue: value })]))}
        />
        <ToggleGroup
          title={t('reports:severityField')}
          className="map-filter-severities"
          options={SEVERITIES}
          values={filters.severities}
          onChange={(severities) => setFilters((current) => ({ ...current, severities }))}
          labels={Object.fromEntries(SEVERITIES.map((value) => [value, t(`common:severity.${getSeverityTranslationKey(value)}`, { defaultValue: value })]))}
          removeBlueBorder
        />
        <ToggleGroup
          title={t('reports:status')}
          options={STATUSES}
          values={filters.statuses}
          onChange={(statuses) => setFilters((current) => ({ ...current, statuses }))}
          labels={Object.fromEntries(STATUSES.map((value) => [value, t(`common:status.${value.toLowerCase()}`, { defaultValue: value })]))}
        />
        <fieldset className="space-y-2">
          <legend className="text-xs font-semibold text-fog-silver">{t('dashboard:map.date')}</legend>
          <select
            value={filters.dateRange}
            onChange={(event) => setFilters((current) => ({ ...current, dateRange: event.target.value }))}
            className="input map-filter-date w-full text-sm"
          >
            <option value="all">{t('dashboard:map.dateAll')}</option>
            <option value="today">{t('dashboard:map.today')}</option>
            <option value="7days">{t('dashboard:map.last7')}</option>
            <option value="30days">{t('dashboard:map.last30')}</option>
            <option value="custom">{t('dashboard:map.custom')}</option>
          </select>
          {filters.dateRange === 'custom' && (
            <div className="grid grid-cols-2 gap-2">
              <input type="date" value={filters.startDate} onChange={(event) => setFilters((current) => ({ ...current, startDate: event.target.value }))} className="input min-w-0 text-xs" />
              <input type="date" value={filters.endDate} onChange={(event) => setFilters((current) => ({ ...current, endDate: event.target.value }))} className="input min-w-0 text-xs" />
            </div>
          )}
        </fieldset>
      </div>
      <div className="mt-4 flex shrink-0 items-center justify-between border-t border-rain-mist/20 pt-3">
        <span className="text-xs text-cloud-grey">{t('dashboard:map.matchingCount', { count })}</span>
        <button type="button" onClick={clear} className="map-filter-clear text-xs font-semibold">
          {t('dashboard:map.clearFilters')}
        </button>
      </div>
    </aside>
  );
};

export default MapFilters;
