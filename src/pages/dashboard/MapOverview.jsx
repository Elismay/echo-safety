import { lazy, Suspense, useCallback, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useOutletContext } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useInView } from 'framer-motion';
import { useIncidents } from '../../context/incidentsContext';
import { useAuth } from '../../hooks/useAuth';
import Spinner from '../../components/common/Spinner';
import Alert from '../../components/common/Alert';
import MapFilters from '../../components/map/MapFilters';
import MapSearch from '../../components/map/MapSearch';
import MapControls from '../../components/map/MapControls';
import MapStatistics from '../../components/map/MapStatistics';
import MapLegend from '../../components/map/MapLegend';
import {
  filterIncidents,
  getSavedMapView,
  getValidCoordinates,
} from '../../services/mapService';

const MapContainer = lazy(() => import('../../components/map/MapContainer'));

const MapOverview = ({ embedded = false }) => {
  const navigate = useNavigate();
  const routeLocation = useLocation();
  const outletContext = useOutletContext() ?? {};
  const sidebarOpen = outletContext.sidebarOpen ?? false;
  const setSidebarOpen = outletContext.setSidebarOpen ?? (() => {});
  const { t } = useTranslation(['dashboard', 'reports', 'common']);
  const { incidents, isLoading, error, refresh, getImageURLs } = useIncidents();
  const { isAuthenticated, isAdmin } = useAuth();
  const mapPageClassName = embedded
    ? 'map-page map-page--embedded'
    : 'map-page';
  const mapContainerRef = useRef(null);
  const mapFrameRef = useRef(null);
  const shouldLoadMap = useInView(mapFrameRef, { once: true, amount: 0.1 });
  const mapActionsRef = useRef(null);
  const isLocatingRef = useRef(false);
  const locationDeniedRef = useRef(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filters, setFilters] = useState({
    types: [],
    severities: [],
    statuses: [],
    dateRange: 'all',
    startDate: '',
    endDate: '',
  });
  const [mapStyle, setMapStyle] = useState(() => getSavedMapView().style);
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [userLocation, setUserLocation] = useState(null);
  const [fitRequest, setFitRequest] = useState(null);
  const [geolocationError, setGeolocationError] = useState('');
  const [isLocating, setIsLocating] = useState(false);

  const filtersVisible = filtersOpen && !sidebarOpen;
  const cooperativeGestures =
    embedded &&
    typeof window !== 'undefined' &&
    window.matchMedia?.('(pointer: coarse)').matches === true;

  const filteredIncidents = useMemo(
    () => filterIncidents(incidents, filters, isAdmin),
    [incidents, filters, isAdmin],
  );

  const requestedIncidentId =
    routeLocation.state?.incidentId ??
    new URLSearchParams(routeLocation.search).get('incidentId');
  const focusedIncident = useMemo(
    () =>
      requestedIncidentId == null
        ? null
        : filteredIncidents.find(
            (incident) => String(incident.id) === String(requestedIncidentId),
          ) ?? null,
    [filteredIncidents, requestedIncidentId],
  );
  const focusedCoordinates = getValidCoordinates(focusedIncident);
  const focusNotice =
    requestedIncidentId != null && !focusedCoordinates
      ? t('dashboard:map.incidentLocationUnavailable')
      : '';

  const handleSelectedIncident = useCallback(
    (incident) => setSelectedIncident(incident),
    [],
  );
  const handleViewIncident = useCallback(
    (incident) => navigate(`/reports/${incident.id}`),
    [navigate],
  );

  const handleSearchSelection = (result) => {
    setFitRequest([[result.longitude, result.latitude]]);
  };

  const handleMapReady = useCallback((actions) => {
    mapActionsRef.current = actions;
  }, []);

  const centerMapOnLocation = useCallback((location) => {
    const center = [location.longitude, location.latitude];
    if (mapActionsRef.current?.centerOn) {
      mapActionsRef.current.centerOn(center);
    } else {
      setFitRequest([center]);
    }
  }, []);

  const handleLocate = () => {
    if (userLocation) {
      setGeolocationError('');
      centerMapOnLocation(userLocation);
      return;
    }

    if (isLocatingRef.current) return;
    setGeolocationError('');
    if (!navigator.geolocation) {
      setGeolocationError(t('dashboard:map.locationUnavailable'));
      return;
    }

    if (locationDeniedRef.current) {
      setGeolocationError(t('dashboard:map.locationDenied'));
      return;
    }

    isLocatingRef.current = true;
    setIsLocating(true);
    const failLocation = (message) => {
      isLocatingRef.current = false;
      setIsLocating(false);
      setGeolocationError(message);
    };
    const requestLocation = () => navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const location = {
          latitude: coords.latitude,
          longitude: coords.longitude,
        };
        isLocatingRef.current = false;
        setIsLocating(false);
        setUserLocation(location);
        setGeolocationError('');
        centerMapOnLocation(location);
      },
      (locationError) => {
        const permissionDenied =
          locationError.code === locationError.PERMISSION_DENIED;
        if (permissionDenied) locationDeniedRef.current = true;
        failLocation(
          permissionDenied
            ? t('dashboard:map.locationDenied')
            : t('dashboard:map.locationUnavailable'),
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 },
    );

    if (!navigator.permissions?.query) {
      requestLocation();
      return;
    }

    navigator.permissions
      .query({ name: 'geolocation' })
      .then((permission) => {
        if (permission.state === 'denied') {
          locationDeniedRef.current = true;
          failLocation(t('dashboard:map.locationDenied'));
          return;
        }
        requestLocation();
      })
      .catch(requestLocation);
  };

  const handleMapClick = useCallback((location) => {
    setSelectedLocation(location);
  }, []);

  const confirmSelection = () => {
    if (!selectedLocation) return;
    navigate('/reports/create', {
      state: {
        latitude: selectedLocation.latitude,
        longitude: selectedLocation.longitude,
      },
    });
  };

  const closeSidebar = () => {
    if (sidebarOpen) setSidebarOpen(false);
  };

  const handleAddIncident = () => {
    closeSidebar();
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    setSelectionMode((active) => !active);
    setSelectedLocation(null);
  };

  if (isLoading) {
    return (
      <section className={`${mapPageClassName} map-page--state min-h-[520px]`}>
        <div className="glass-surface flex h-[520px] items-center justify-center rounded-xl border border-rain-mist/30">
          <Spinner size="lg" label={t('common:actions.loading')} />
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className={`${mapPageClassName} map-page--state min-h-[520px]`}>
        <div className="glass-surface flex h-[520px] items-center justify-center rounded-xl border border-rain-mist/30 p-4">
          <Alert type="error" title={t('common:actions.error')}>
            {error}
            <button type="button" onClick={refresh} className="mt-4 block text-sm text-rain-mist hover:underline">
              {t('common:actions.retry')}
            </button>
          </Alert>
        </div>
      </section>
    );
  }

  const coordinateIncidents = filteredIncidents
    .map((incident) => {
      const coordinates = getValidCoordinates(incident);
      return coordinates
        ? [coordinates.longitude, coordinates.latitude]
        : null;
    })
    .filter(Boolean);

  const fitFiltered = () => {
    if (coordinateIncidents.length === 0) {
      setFitRequest('morocco');
    } else {
      setFitRequest(coordinateIncidents);
    }
  };

  return (
    <section className={`${mapPageClassName} space-y-3`}>
      {!embedded && (
        <header className="space-y-1">
          <h1 className="text-xl font-semibold text-fog-silver sm:text-2xl">
            {t('dashboard:map.title')}
          </h1>
          <p className="max-w-2xl text-sm text-cloud-grey">
            {t('dashboard:map.description')}
          </p>
        </header>
      )}
      <MapStatistics incidents={filteredIncidents} t={t} />
      <div
        ref={mapContainerRef}
        className="map-layout relative h-[min(76vh,700px)] min-h-[420px] sm:min-h-[520px]"
      >
        <div
          ref={mapFrameRef}
          className="map-frame glass-surface relative h-full min-h-[420px] overflow-hidden rounded-xl border border-rain-mist/40 sm:min-h-[520px]"
        >
          <Suspense
            fallback={
              <div className="flex h-full min-h-[420px] items-center justify-center">
                <Spinner size="lg" label={t('common:actions.loading')} />
              </div>
            }
          >
            {shouldLoadMap ? (
              <MapContainer
                incidents={filteredIncidents}
                mapStyle={mapStyle}
                onSelectIncident={handleSelectedIncident}
                onViewIncident={handleViewIncident}
                onMapReady={handleMapReady}
                getImageURLs={getImageURLs}
                selectionMode={selectionMode}
                selectedLocation={selectedLocation}
                userLocation={userLocation}
                focusedIncident={focusedCoordinates ? focusedIncident : null}
                selectedIncidentId={selectedIncident?.id ?? focusedIncident?.id}
                onMapClick={handleMapClick}
                fitRequest={fitRequest}
                onStyleFallback={setMapStyle}
                cooperative={cooperativeGestures}
                t={t}
              />
            ) : (
              <div className="flex h-full min-h-[420px] items-center justify-center">
                <Spinner size="lg" label={t('common:actions.loading')} />
              </div>
            )}
          </Suspense>

          <div className="map-search-region absolute start-3 end-3 top-3 z-30">
            <MapSearch
              t={t}
              onSelect={handleSearchSelection}
              onFocus={closeSidebar}
            />
          </div>

          <MapLegend t={t} />

          {selectionMode && !selectedLocation && (
            <div
              role="status"
              className="map-selection-hint pointer-events-none absolute bottom-3 start-3 end-3 z-40 rounded-lg border border-rain-mist/45 bg-storm-navy/95 px-3 py-2 text-center text-xs text-fog-silver shadow-xl"
            >
              {t('dashboard:map.selectLocationHintTouch')}
            </div>
          )}

          {selectionMode && selectedLocation && (
            <div className="map-confirm-panel absolute bottom-3 start-3 end-3 z-40 flex items-center justify-between gap-2 rounded-lg border border-rain-mist/45 bg-storm-navy/98 p-3 shadow-xl sm:start-auto sm:justify-start">
              <div className="min-w-0 text-xs text-cloud-grey">
                <p>{t('dashboard:map.selectedCoordinates')}</p>
                <p className="font-mono text-fog-silver">
                  {selectedLocation.latitude.toFixed(5)}, {selectedLocation.longitude.toFixed(5)}
                </p>
              </div>
              <button type="button" onClick={confirmSelection} className="shrink-0 rounded-lg bg-rain-mist px-4 py-2.5 text-xs font-semibold text-storm-navy">
                {t('common:actions.confirm')}
              </button>
            </div>
          )}

          {(geolocationError || focusNotice) && (
            <div
              role={geolocationError ? 'alert' : 'status'}
              className="absolute bottom-[4.75rem] start-1/2 z-40 w-[min(320px,calc(100%-5rem))] -translate-x-1/2 rounded-lg border border-amber-300/40 bg-amber-950/95 px-3 py-2 text-center text-xs text-amber-100 shadow-xl"
            >
              {geolocationError || focusNotice}
            </div>
          )}
        </div>
        <MapControls
          t={t}
          onZoomIn={() => mapActionsRef.current?.zoomIn()}
          onZoomOut={() => mapActionsRef.current?.zoomOut()}
          onReset={() => mapActionsRef.current?.resetView()}
          onLocate={() => {
            closeSidebar();
            handleLocate();
          }}
          onFullscreen={() => {
            const element = mapContainerRef.current;
            if (document.fullscreenElement === element) {
              void document.exitFullscreen();
            } else {
              void element?.requestFullscreen?.();
            }
          }}
          onFilters={() => {
            closeSidebar();
            setFiltersOpen((open) => sidebarOpen || !open);
          }}
          onSelectLocation={handleAddIncident}
          selectionMode={selectionMode}
          mapStyle={mapStyle}
          onMapStyle={setMapStyle}
          isAuthenticated={isAuthenticated}
          isAdmin={isAdmin}
          isFiltersOpen={filtersVisible}
          isLocating={isLocating}
        />
        {coordinateIncidents.length > 0 && (
          <button
            type="button"
            onClick={fitFiltered}
            className="map-fit-incidents absolute bottom-3 start-1/2 z-20 -translate-x-1/2 rounded-lg border border-rain-mist/30 bg-storm-navy/95 px-3 py-2 text-xs text-fog-silver shadow-lg"
          >
            {t('dashboard:map.fitIncidents')}
          </button>
        )}
        <MapFilters
          open={filtersVisible}
          onClose={() => setFiltersOpen(false)}
          filters={filters}
          setFilters={setFilters}
          count={filteredIncidents.length}
          t={t}
        />
      </div>
      <p className="text-[11px] text-cloud-grey">
        Map: &copy; OpenStreetMap; satellite/topographic tiles: Esri. Geocoding: OpenStreetMap Nominatim.
      </p>
    </section>
  );
};

export default MapOverview;
