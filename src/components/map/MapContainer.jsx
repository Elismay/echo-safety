import { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import * as maplibregl from 'maplibre-gl';
import { setWorkerUrl } from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { AlertTriangle } from 'lucide-react';
import IncidentMarker from './IncidentMarker';
import IncidentPopup from './IncidentPopup';
import {
  getSavedMapView,
  getValidCoordinates,
  hasSavedMapView,
  MAP_STYLES,
  MOROCCO_VIEW,
  saveMapView,
} from '../../services/mapService';

setWorkerUrl(maplibreWorkerUrl);

const deferRootUnmount = (root) => {
  if (root) queueMicrotask(() => root.unmount());
};

const removePopup = (popupRef, popupRootRef) => {
  const popup = popupRef.current;
  popupRef.current = null;
  popup?.remove();
  deferRootUnmount(popupRootRef.current);
  popupRootRef.current = null;
};

const MapContainer = ({
  incidents,
  mapStyle,
  onSelectIncident,
  onViewIncident,
  onMapReady,
  getImageURLs,
  selectionMode,
  selectedLocation,
  userLocation,
  focusedIncident,
  selectedIncidentId,
  onMapClick,
  fitRequest,
  onStyleFallback,
  cooperative = false,
  t,
}) => {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerEntriesRef = useRef(new Map());
  const popupRootRef = useRef(null);
  const popupRef = useRef(null);
  const popupRequestIdRef = useRef(0);
  const selectionMarkerRef = useRef(null);
  const userLocationMarkerRef = useRef(null);
  const selectionModeRef = useRef(selectionMode);
  const onMapClickRef = useRef(onMapClick);
  const selectedIncidentIdRef = useRef(selectedIncidentId);
  const callbacksRef = useRef({
    onSelectIncident,
    onViewIncident,
    onMapReady,
    getImageURLs,
    t,
  });
  const onStyleFallbackRef = useRef(onStyleFallback);
  const mapStyleRef = useRef(mapStyle);
  const currentStyleRef = useRef(mapStyle);
  const initialFitDoneRef = useRef(Boolean(focusedIncident) || hasSavedMapView());
  const initialFocusedCoordinatesRef = useRef(
    getValidCoordinates(focusedIncident),
  );
  const cooperativeRef = useRef(cooperative);
  const focusedIncidentIdRef = useRef(
    focusedIncident ? String(focusedIncident.id) : null,
  );
  const pointsRef = useRef([]);
  const incidentsByIdRef = useRef(new Map());
  const styleTimerRef = useRef(null);
  const styleHadTileRef = useRef(false);
  const styleRetryCountRef = useRef(0);
  const retryStyleRef = useRef(null);
  const [mapError, setMapError] = useState('');
  const [styleWarning, setStyleWarning] = useState('');

  useEffect(() => {
    selectionModeRef.current = selectionMode;
  }, [selectionMode]);

  useEffect(() => {
    onMapClickRef.current = onMapClick;
  }, [onMapClick]);

  useEffect(() => {
    selectedIncidentIdRef.current = selectedIncidentId;
    markerEntriesRef.current.forEach((entry) => {
      if (!entry.incident) return;
      entry.element.classList.toggle(
        'map-incident-marker--selected',
        String(entry.incident.id) === String(selectedIncidentId ?? ''),
      );
    });
  }, [selectedIncidentId]);

  useEffect(() => {
    callbacksRef.current = {
      onSelectIncident,
      onViewIncident,
      onMapReady,
      getImageURLs,
      t,
    };
  }, [getImageURLs, onMapReady, onSelectIncident, onViewIncident, t]);

  useEffect(() => {
    onStyleFallbackRef.current = onStyleFallback;
  }, [onStyleFallback]);

  useEffect(() => {
    mapStyleRef.current = mapStyle;
  }, [mapStyle]);

  const points = useMemo(
    () =>
      incidents
        .map((incident) => {
          const coords = getValidCoordinates(incident);
          return coords
            ? {
                type: 'Feature',
              properties: { incidentId: String(incident.id) },
                geometry: {
                  type: 'Point',
                  coordinates: [coords.longitude, coords.latitude],
                },
              }
            : null;
        })
        .filter(Boolean),
    [incidents],
  );

  useEffect(() => {
    pointsRef.current = points;
    incidentsByIdRef.current = new Map(
      incidents.map((incident) => [String(incident.id), incident]),
    );
    const source = mapRef.current?.getSource('incident-points');
    if (source) {
      source.setData({ type: 'FeatureCollection', features: points });
    }
  }, [incidents, points]);

  useEffect(() => {
    if (!containerRef.current) return;

    const markerEntries = markerEntriesRef.current;
    const savedView = getSavedMapView();
    const focusedCoordinates = initialFocusedCoordinatesRef.current;
    let map;
    try {
      map = new maplibregl.Map({
        container: containerRef.current,
        style: MAP_STYLES[mapStyleRef.current] ?? MAP_STYLES.street,
        center: focusedCoordinates
          ? [focusedCoordinates.longitude, focusedCoordinates.latitude]
          : savedView.center,
        zoom: focusedCoordinates ? 16 : savedView.zoom,
        attributionControl: false,
        cooperativeGestures: cooperativeRef.current,
        locale: {
          'CooperativeGesturesHandler.WindowsHelpText': callbacksRef.current.t('dashboard:map.gestureDesktop'),
          'CooperativeGesturesHandler.MacHelpText': callbacksRef.current.t('dashboard:map.gestureMac'),
          'CooperativeGesturesHandler.MobileHelpText': callbacksRef.current.t('dashboard:map.gestureMobile'),
        },
      });
      mapRef.current = map;
      map.addControl(
        new maplibregl.AttributionControl({ compact: false }),
        'bottom-right',
      );
      callbacksRef.current.onMapReady?.({
        zoomIn: () => map.zoomIn(),
        zoomOut: () => map.zoomOut(),
        centerOn: (center) =>
          map.easeTo({ center, zoom: 13, duration: 700 }),
        resetView: () =>
          map.easeTo({
            center: MOROCCO_VIEW.center,
            zoom: MOROCCO_VIEW.zoom,
            duration: 700,
          }),
      });
      retryStyleRef.current = () => {
        setMapError('');
        styleRetryCountRef.current = 0;
        styleHadTileRef.current = false;
        window.clearTimeout(styleTimerRef.current);
        map.setStyle(
          MAP_STYLES[currentStyleRef.current] ?? MAP_STYLES.street,
          { diff: false },
        );
      };
    } catch (error) {
      console.error('MapLibre initialization failed:', error);
      setMapError(callbacksRef.current.t('dashboard:map.initializationError'));
      return undefined;
    }

    const resizeObserver =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => map.resize());
    resizeObserver?.observe(containerRef.current);

    const updateIncidentElement = (element, incident) => {
      const type = String(incident.type ?? '').trim().toLowerCase().replaceAll('_', '-');
      const typeLabel = callbacksRef.current.t(`reports:types.${type}`, {
        defaultValue: incident.type || callbacksRef.current.t('dashboard:map.incident'),
      });
      const severity = String(incident.severity ?? 'unclassified')
        .trim()
        .toLowerCase()
        .replaceAll(' ', '');
      const severityKey = severity === 'notclassified' ? 'unclassified' : severity;
      const severityLabel = callbacksRef.current.t(`common:severity.${severityKey}`, {
        defaultValue: incident.severity || callbacksRef.current.t('common:severity.unclassified'),
      });
      element.setAttribute(
        'aria-label',
        `${incident.title || callbacksRef.current.t('dashboard:map.incident')} - ${typeLabel} - ${severityLabel}`,
      );
      element.classList.toggle(
        'map-incident-marker--selected',
        String(incident.id) === String(selectedIncidentIdRef.current ?? ''),
      );
    };

    const renderIncidentPopup = (incident, imageUrl, longitude, latitude) => {
      let popup = popupRef.current;
      let popupRoot = popupRootRef.current;

      if (!popup || !popupRoot) {
        const popupNode = document.createElement('div');
        popupRoot = createRoot(popupNode);
        popupRootRef.current = popupRoot;
        popup = new maplibregl.Popup({
          closeButton: true,
          closeOnClick: false,
          offset: 18,
          maxWidth: '280px',
        });
        popupRef.current = popup;
        popup.on('close', () => {
          if (popupRef.current !== popup) return;
          popupRef.current = null;
          popupRootRef.current = null;
          deferRootUnmount(popupRoot);
          popupRequestIdRef.current += 1;
          callbacksRef.current.onSelectIncident?.(null);
        });
        popup.setDOMContent(popupNode).setLngLat([longitude, latitude]).addTo(map);
      } else {
        popup.setLngLat([longitude, latitude]);
      }

      popupRoot.render(
        <IncidentPopup
          incident={incident}
          imageUrl={imageUrl}
          onViewDetails={() => callbacksRef.current.onViewIncident?.(incident)}
        />,
      );
    };

    const refreshMarkers = () => {
      const source = map.getSource('incident-points');
      if (!source || !map.isStyleLoaded()) return;

      const uniqueFeatures = new Map();
      const sourceFeatures = map.querySourceFeatures('incident-points');
      sourceFeatures.forEach((feature) => {
        const key = feature.properties?.cluster
          ? `cluster-${feature.properties.cluster_id}`
          : `incident-${feature.properties?.incidentId}`;
        if (!uniqueFeatures.has(key)) {
          uniqueFeatures.set(key, feature);
        }
      });

      const currentKeys = new Set(uniqueFeatures.keys());
      markerEntriesRef.current.forEach((entry, key) => {
        if (currentKeys.has(key)) return;
        entry.marker.remove();
        deferRootUnmount(entry.root);
        markerEntriesRef.current.delete(key);
      });

      uniqueFeatures.forEach((feature, key) => {
        const [longitude, latitude] = feature.geometry.coordinates;
        const existingEntry = markerEntriesRef.current.get(key);
        if (
          existingEntry &&
          existingEntry.longitude === longitude &&
          existingEntry.latitude === latitude
        ) {
          if (feature.properties?.cluster) {
            const count = feature.properties.point_count;
            existingEntry.element.textContent = String(count);
            existingEntry.element.setAttribute(
              'aria-label',
              callbacksRef.current.t('dashboard:map.clusterCount', { count }),
            );
          } else {
            const incident = incidentsByIdRef.current.get(
              String(feature.properties?.incidentId),
            );
            if (incident && existingEntry.incident !== incident) {
              existingEntry.root.render(<IncidentMarker incident={incident} />);
              existingEntry.incident = incident;
            }
            if (incident) updateIncidentElement(existingEntry.element, incident);
          }
          return;
        }
        if (existingEntry) {
          existingEntry.marker.remove();
          deferRootUnmount(existingEntry.root);
          markerEntriesRef.current.delete(key);
        }

        const element = document.createElement('button');
        element.type = 'button';
        element.className = 'map-cluster-marker';

        if (feature.properties?.cluster) {
          const count = feature.properties.point_count;
          const diameter =
            count < 10 ? 36 : count < 50 ? 44 : count < 100 ? 54 : 64;
          element.style.width = `${diameter}px`;
          element.style.height = `${diameter}px`;
          element.textContent = String(count);
          element.setAttribute(
            'aria-label',
            callbacksRef.current.t('dashboard:map.clusterCount', { count }),
          );
          element.addEventListener('click', (event) => {
            event.stopPropagation();
            expandCluster(feature);
          });
          const marker = new maplibregl.Marker({ element })
            .setLngLat([longitude, latitude])
            .addTo(map);
          markerEntriesRef.current.set(key, {
            marker,
            element,
            longitude,
            latitude,
          });
          return;
        }

        const id = feature.properties?.incidentId;
        const incident = incidentsByIdRef.current.get(String(id));
        if (!incident) return;
        element.className = 'map-incident-marker';
        updateIncidentElement(element, incident);
        const root = createRoot(element);
        root.render(<IncidentMarker incident={incident} />);

        const marker = new maplibregl.Marker({ element })
          .setLngLat([longitude, latitude])
          .addTo(map);
        element.addEventListener('click', async (event) => {
          event.stopPropagation();
          const popupRequestId = ++popupRequestIdRef.current;
          callbacksRef.current.onSelectIncident?.(incident);
          renderIncidentPopup(incident, null, longitude, latitude);

          const imageIds = Array.isArray(incident.images)
            ? incident.images.filter(Boolean)
            : [];
          if (imageIds.length === 0 || !callbacksRef.current.getImageURLs) return;

          let imageUrl;
          try {
            const images = await callbacksRef.current.getImageURLs([imageIds[0]]);
            imageUrl = images?.[0]?.url ?? null;
          } catch (error) {
            console.error('Unable to load the incident preview image:', error);
            return;
          }

          if (popupRequestId !== popupRequestIdRef.current) return;
          renderIncidentPopup(incident, imageUrl, longitude, latitude);
        });
        markerEntriesRef.current.set(key, {
          marker,
          root,
          incident,
          element,
          longitude,
          latitude,
        });
      });
    };

    const openFocusedIncident = () => {
      const incidentId = focusedIncidentIdRef.current;
      if (!incidentId) return;
      const entry = markerEntriesRef.current.get(`incident-${incidentId}`);
      if (!entry) return;
      focusedIncidentIdRef.current = null;
      entry.element.click();
    };

    const scheduleStyleRecovery = () => {
      if (styleTimerRef.current !== null) return;
      styleTimerRef.current = window.setTimeout(() => {
        styleTimerRef.current = null;
        if (styleHadTileRef.current) return;

        if (styleRetryCountRef.current < 1) {
          styleRetryCountRef.current += 1;
          map.setStyle(
            MAP_STYLES[currentStyleRef.current] ?? MAP_STYLES.street,
            { diff: false },
          );
          return;
        }

        styleRetryCountRef.current = 0;
        if (currentStyleRef.current !== 'street') {
          setStyleWarning(callbacksRef.current.t('dashboard:map.styleFallback'));
          currentStyleRef.current = 'street';
          mapStyleRef.current = 'street';
          onStyleFallbackRef.current?.('street');
          map.setStyle(MAP_STYLES.street, { diff: false });
        } else {
          setMapError(callbacksRef.current.t('dashboard:map.tileLoadError'));
        }
      }, 12000);
    };

    const attachIncidentLayers = () => {
      if (!map.getSource('incident-points')) {
        map.addSource('incident-points', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: pointsRef.current },
          cluster: true,
          clusterRadius: 52,
          clusterMaxZoom: 14,
        });
        map.addLayer({
          id: 'incident-clusters',
          type: 'circle',
          source: 'incident-points',
          filter: ['has', 'point_count'],
          paint: {
            'circle-color': '#0ea5e9',
            'circle-radius': [
              'step',
              ['get', 'point_count'],
              18,
              10, 22,
              50, 27,
              100, 32,
            ],
            'circle-stroke-width': 2,
            'circle-stroke-color': '#ffffff',
          },
        });
        map.addLayer({
          id: 'incident-unclustered-points',
          type: 'circle',
          source: 'incident-points',
          filter: ['!', ['has', 'point_count']],
          paint: {
            'circle-radius': 1,
            'circle-opacity': 0,
            'circle-stroke-opacity': 0,
          },
        });
      }

      map.off('click', 'incident-clusters', handleClusterClick);
      map.on('click', 'incident-clusters', handleClusterClick);
      map.off('mouseenter', 'incident-clusters', handleClusterCursor);
      map.off('mouseleave', 'incident-clusters', handleClusterCursor);
      map.on('mouseenter', 'incident-clusters', handleClusterCursor);
      map.on('mouseleave', 'incident-clusters', handleClusterCursor);
      if (!initialFitDoneRef.current && pointsRef.current.length > 0) {
        const bounds = new maplibregl.LngLatBounds();
        pointsRef.current.forEach((point) => bounds.extend(point.geometry.coordinates));
        if (pointsRef.current.length === 1) {
          map.easeTo({
            center: pointsRef.current[0].geometry.coordinates,
            zoom: 12,
            duration: 700,
          });
        } else {
          map.fitBounds(bounds, { padding: 70, maxZoom: 13, duration: 700 });
        }
        initialFitDoneRef.current = true;
      }
      refreshMarkers();
      styleHadTileRef.current = false;
      window.clearTimeout(styleTimerRef.current);
      styleTimerRef.current = null;
      scheduleStyleRecovery();
      openFocusedIncident();
      setMapError('');
    };

    const expandCluster = async (feature) => {
      if (!feature) return;
      const clusterId = feature.properties.cluster_id;
      const source = map.getSource('incident-points');
      try {
        const zoom = await source.getClusterExpansionZoom(clusterId);
        map.easeTo({
          center: feature.geometry.coordinates,
          zoom: Math.min(zoom, 18),
          duration: 700,
        });
      } catch {
        setMapError(callbacksRef.current.t('dashboard:map.clusterError'));
      }
    };

    const handleClusterClick = (event) => expandCluster(event.features?.[0]);

    const handleClusterCursor = (event) => {
      map.getCanvas().style.cursor = event.type === 'mouseenter' ? 'pointer' : '';
    };

    const handleMapError = (event) => {
      const error = event.error;
      const errorMessage = String(error?.message ?? error ?? '');
      if (
        error?.name === 'AbortError' ||
        error?.code === 'ERR_ABORTED' ||
        /\bERR_ABORTED\b|\babort(?:ed|error)?\b|\bcancel(?:led|ed)\b/i.test(errorMessage)
      ) {
        return;
      }
      if (error) console.error('MapLibre resource error:', error);
      if (
        event.sourceId === currentStyleRef.current ||
        (!event.sourceId && !map.isStyleLoaded())
      ) {
        styleHadTileRef.current = false;
        scheduleStyleRecovery();
      }
    };

    const handleSourceData = (event) => {
      if (
        event.sourceId === currentStyleRef.current &&
        event.isSourceLoaded === true
      ) {
        styleHadTileRef.current = true;
        styleRetryCountRef.current = 0;
        setMapError('');
        setStyleWarning('');
        window.clearTimeout(styleTimerRef.current);
        styleTimerRef.current = null;
      }
      if (event.sourceId === 'incident-points') {
        window.requestAnimationFrame(() => {
          refreshMarkers();
          openFocusedIncident();
        });
      }
    };

    const handleMoveEnd = () => {
      refreshMarkers();
      openFocusedIncident();
      const center = map.getCenter();
      saveMapView({
        center: [center.lng, center.lat],
        zoom: map.getZoom(),
        style: currentStyleRef.current,
      });
    };
    const handleClick = (event) => {
      if (selectionModeRef.current) {
        onMapClickRef.current?.({ latitude: event.lngLat.lat, longitude: event.lngLat.lng });
      }
    };

    map.on('style.load', attachIncidentLayers);
    map.on('error', handleMapError);
    map.on('sourcedata', handleSourceData);
    map.on('moveend', handleMoveEnd);
    map.on('click', handleClick);
    if (map.isStyleLoaded()) attachIncidentLayers();

    return () => {
      resizeObserver?.disconnect();
      window.clearTimeout(styleTimerRef.current);
      popupRequestIdRef.current += 1;
      removePopup(popupRef, popupRootRef);
      selectionMarkerRef.current?.remove();
      markerEntries.forEach((entry) => {
        entry.marker.remove();
        deferRootUnmount(entry.root);
      });
      markerEntries.clear();
      map.off('style.load', attachIncidentLayers);
      map.off('error', handleMapError);
      map.off('sourcedata', handleSourceData);
      map.off('moveend', handleMoveEnd);
      map.off('click', 'incident-clusters', handleClusterClick);
      map.off('mouseenter', 'incident-clusters', handleClusterCursor);
      map.off('mouseleave', 'incident-clusters', handleClusterCursor);
      map.off('click', handleClick);
      const center = map.getCenter();
      saveMapView({
        center: [center.lng, center.lat],
        zoom: map.getZoom(),
        style: currentStyleRef.current,
      });
      callbacksRef.current.onMapReady?.(null);
      map.remove();
      mapRef.current = null;
      retryStyleRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const nextStyle = MAP_STYLES[mapStyle] ?? MAP_STYLES.street;
    if (currentStyleRef.current !== mapStyle) {
      const center = map.getCenter();
      saveMapView({
        center: [center.lng, center.lat],
        zoom: map.getZoom(),
        style: mapStyle,
      });
      currentStyleRef.current = mapStyle;
      mapStyleRef.current = mapStyle;
      styleRetryCountRef.current = 0;
      styleHadTileRef.current = false;
      window.clearTimeout(styleTimerRef.current);
      styleTimerRef.current = null;
      map.setStyle(nextStyle);
    }
  }, [mapStyle]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusedIncident) return;
    const coordinates = getValidCoordinates(focusedIncident);
    if (!coordinates) return;

    focusedIncidentIdRef.current = String(focusedIncident.id);
    map.easeTo({
      center: [coordinates.longitude, coordinates.latitude],
      zoom: Math.max(map.getZoom(), 16),
      duration: 700,
    });
  }, [focusedIncident]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (selectedLocation) {
      const element = document.createElement('div');
      element.className =
        'h-9 w-9 rounded-full border-2 border-white bg-emerald-500 shadow-xl';
      element.setAttribute('role', 'img');
      element.setAttribute(
        'aria-label',
        callbacksRef.current.t('dashboard:map.selectedLocationMarker'),
      );
      element.title = callbacksRef.current.t('dashboard:map.selectedLocationMarker');
      selectionMarkerRef.current?.remove();
      selectionMarkerRef.current = new maplibregl.Marker({
        element,
        anchor: 'center',
      })
        .setLngLat([selectedLocation.longitude, selectedLocation.latitude])
        .addTo(map);
      map.easeTo({
        center: [selectedLocation.longitude, selectedLocation.latitude],
        zoom: Math.max(map.getZoom(), 13),
        duration: 700,
      });
    } else {
      selectionMarkerRef.current?.remove();
      selectionMarkerRef.current = null;
    }
  }, [selectedLocation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!userLocation) {
      userLocationMarkerRef.current?.remove();
      userLocationMarkerRef.current = null;
      return;
    }

    const coordinates = getValidCoordinates(userLocation);
    if (!coordinates) return;
    const element = document.createElement('span');
    element.className = 'map-user-location-marker';
    element.setAttribute('role', 'img');
    element.setAttribute('aria-label', callbacksRef.current.t('dashboard:map.currentLocation'));
    element.title = callbacksRef.current.t('dashboard:map.currentLocation');
    element.innerHTML = '<span></span>';
    userLocationMarkerRef.current?.remove();
    userLocationMarkerRef.current = new maplibregl.Marker({
      element,
      anchor: 'center',
    })
      .setLngLat([coordinates.longitude, coordinates.latitude])
      .addTo(map);
  }, [userLocation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || fitRequest === null) return;

    if (fitRequest === 'morocco') {
      map.easeTo({ center: MOROCCO_VIEW.center, zoom: MOROCCO_VIEW.zoom, duration: 700 });
      return;
    }
    if (Array.isArray(fitRequest) && fitRequest.length >= 2) {
      if (fitRequest.length === 1) {
        map.easeTo({
          center: fitRequest[0],
          zoom: 13,
          duration: 700,
        });
      } else {
        const bounds = new maplibregl.LngLatBounds();
        fitRequest.forEach((coordinate) => bounds.extend(coordinate));
        map.fitBounds(bounds, { padding: 70, maxZoom: 13, duration: 700 });
      }
    }
  }, [fitRequest]);

  return (
    <div className="map-canvas relative h-full min-h-[420px] w-full overflow-hidden sm:min-h-[520px]">
      <div ref={containerRef} className="map-canvas-container h-full min-h-[420px] w-full sm:min-h-[520px]" />
      {mapError && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-storm-navy/95 p-6 text-center">
          <div className="space-y-2 text-cloud-grey">
            <AlertTriangle className="mx-auto text-amber-400" />
            <p>{mapError}</p>
            <button
              type="button"
              onClick={() => retryStyleRef.current?.()}
              className="rounded-lg border border-rain-mist/40 px-3 py-2 text-sm text-fog-silver"
            >
              {t('dashboard:map.retryMap')}
            </button>
          </div>
        </div>
      )}
      {styleWarning && !mapError && (
        <div role="status" className="absolute bottom-3 start-1/2 z-20 -translate-x-1/2 rounded-lg border border-amber-300/30 bg-storm-navy/95 px-3 py-2 text-xs text-amber-100 shadow-lg">
          {styleWarning}
        </div>
      )}
      {selectionMode && (
        <div className="pointer-events-none absolute start-1/2 top-3 z-10 -translate-x-1/2 rounded-lg border border-emerald-300/40 bg-emerald-950/90 px-3 py-2 text-xs text-emerald-100 shadow-lg">
          {t('dashboard:map.selectLocationHint')}
        </div>
      )}
    </div>
  );
};

export default MapContainer;
