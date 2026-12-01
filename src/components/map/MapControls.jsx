import {
  LocateFixed,
  Maximize,
  Minus,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  MapPin,
} from 'lucide-react';

const MapControls = ({
  t,
  onZoomIn,
  onZoomOut,
  onReset,
  onLocate,
  onFullscreen,
  onFilters,
  onSelectLocation,
  selectionMode,
  mapStyle,
  onMapStyle,
  isAuthenticated,
  isAdmin,
  isFiltersOpen,
  isLocating,
}) => (
  <div className="map-control-rail absolute end-3 top-14 z-50 flex max-h-[calc(100%-4.25rem)] flex-col items-end gap-2 overflow-y-auto">
    <div
      role="group"
      aria-label={t('dashboard:map.mapControls')}
      className="flex flex-col rounded-xl bg-storm-navy/95 p-1 shadow-xl backdrop-blur-xl"
    >
      <div className="map-zoom-controls">
        <button
          type="button"
          onClick={onZoomIn}
          className="map-control"
          aria-label={t('dashboard:map.zoomIn')}
          title={t('dashboard:map.zoomIn')}
        >
          <Plus size={18} />
        </button>
        <button
          type="button"
          onClick={onZoomOut}
          className="map-control"
          aria-label={t('dashboard:map.zoomOut')}
          title={t('dashboard:map.zoomOut')}
        >
          <Minus size={18} />
        </button>
      </div>
      <button
        type="button"
        onClick={onReset}
        className="map-control"
        aria-label={t('dashboard:map.resetView')}
        title={t('dashboard:map.resetView')}
      >
        <RotateCcw size={17} />
      </button>
    </div>

    <div className="flex flex-col gap-1.5">
      <button
        type="button"
        onClick={onLocate}
        disabled={isLocating}
        className="map-action"
        aria-label={t('dashboard:map.locateMe')}
        title={t('dashboard:map.locateMe')}
      >
        <LocateFixed size={18} />
      </button>
      <button
        type="button"
        onClick={onFullscreen}
        className="map-action"
        aria-label={t('dashboard:map.fullscreen')}
        title={t('dashboard:map.fullscreen')}
      >
        <Maximize size={17} />
      </button>
      <button
        type="button"
        onClick={onFilters}
        className={`map-action ${isFiltersOpen ? 'map-action--active' : ''}`}
        aria-label={t('dashboard:map.filters')}
        title={t('dashboard:map.filters')}
        aria-expanded={isFiltersOpen}
        aria-controls="map-filters-panel"
      >
        <SlidersHorizontal size={17} />
      </button>
      {isAuthenticated && !isAdmin && (
        <button
          type="button"
          onClick={onSelectLocation}
          className={`map-action ${selectionMode ? 'map-action--active' : ''}`}
          aria-label={t('dashboard:map.selectLocation')}
          title={t('dashboard:map.selectLocation')}
          aria-pressed={selectionMode}
        >
          <MapPin size={17} />
          <span className="hidden text-xs font-medium sm:inline">
            {t('dashboard:map.selectLocation')}
          </span>
        </button>
      )}
    </div>

    <label className="map-style-control">
      <span className="sr-only">{t('dashboard:map.mapStyle')}</span>
      <select
        value={mapStyle}
        onChange={(event) => onMapStyle(event.target.value)}
        className="map-style-select"
        aria-label={t('dashboard:map.mapStyle')}
        title={t('dashboard:map.mapStyle')}
      >
        <option value="street">{t('dashboard:map.street')}</option>
        <option value="satellite">{t('dashboard:map.satellite')}</option>
        <option value="terrain">{t('dashboard:map.terrain')}</option>
      </select>
    </label>
  </div>
);

export default MapControls;
