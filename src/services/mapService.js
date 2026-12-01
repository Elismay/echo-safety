export const MOROCCO_VIEW = {
  center: [-6.8498, 31.7917],
  zoom: 5.4,
};

let savedMapView = null;

export const MAP_STYLES = {
  street: {
    version: 8,
    sources: {
      street: {
        type: 'raster',
        tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
        tileSize: 256,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>',
      },
    },
    layers: [{ id: 'street', type: 'raster', source: 'street' }],
  },
  satellite: {
    version: 8,
    sources: {
      satellite: {
        type: 'raster',
        tiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        attribution:
          'Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community',
      },
    },
    layers: [{ id: 'satellite', type: 'raster', source: 'satellite' }],
  },
  terrain: {
    version: 8,
    sources: {
      terrain: {
        type: 'raster',
        tiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        attribution:
          'Sources: Esri, HERE, Garmin, Intermap, increment P Corp., GEBCO, USGS, FAO, NPS, NRCAN, GeoBase, IGN, Kadaster NL, Ordnance Survey, Esri Japan, METI, Esri China (Hong Kong), OpenStreetMap contributors, and the GIS User Community',
      },
    },
    layers: [{ id: 'terrain', type: 'raster', source: 'terrain' }],
  },
};

export const getSavedMapView = () =>
  savedMapView
    ? { ...savedMapView, center: [...savedMapView.center] }
    : { center: [...MOROCCO_VIEW.center], zoom: MOROCCO_VIEW.zoom, style: 'street' };

export const hasSavedMapView = () => savedMapView !== null;

export const saveMapView = ({ center, zoom, style }) => {
  const longitude = Number(center?.[0]);
  const latitude = Number(center?.[1]);
  const numericZoom = Number(zoom);

  if (
    !Number.isFinite(longitude) ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(numericZoom) ||
    longitude < -180 ||
    longitude > 180 ||
    latitude < -90 ||
    latitude > 90
  ) {
    throw new TypeError('A valid map center and zoom are required.');
  }

  savedMapView = {
    center: [longitude, latitude],
    zoom: Math.min(22, Math.max(0, numericZoom)),
    style: Object.hasOwn(MAP_STYLES, style) ? style : 'street',
  };
};

export const getValidCoordinates = (incident) => {
  if (
    incident?.latitude == null ||
    incident?.longitude == null ||
    incident.latitude === '' ||
    incident.longitude === ''
  ) {
    return null;
  }

  const latitude = Number(incident.latitude);
  const longitude = Number(incident.longitude);
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return null;
  }

  return { latitude, longitude };
};

export const isIncidentPublic = (incident, isAdmin) =>
  isAdmin || String(incident?.status ?? '').toLowerCase() !== 'rejected';

export const filterIncidents = (
  incidents,
  { types = [], severities = [], statuses = [], dateRange = 'all', startDate = '', endDate = '' },
  isAdmin,
) =>
  incidents.filter((incident) => {
    if (!isIncidentPublic(incident, isAdmin)) return false;

    if (types.length > 0 && !types.includes(incident.type)) return false;
    if (
      severities.length > 0 &&
      !severities.includes(incident.severity || 'Not Classified')
    ) {
      return false;
    }
    if (statuses.length > 0 && !statuses.includes(incident.status)) return false;

    const createdAt = new Date(incident.createdAt);
    if (Number.isNaN(createdAt.getTime())) return dateRange === 'all';

    const now = new Date();
    if (dateRange === 'today') {
      if (createdAt.toDateString() !== now.toDateString()) return false;
    } else if (dateRange === '7days') {
      if (createdAt < new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)) return false;
    } else if (dateRange === '30days') {
      if (createdAt < new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)) return false;
    } else if (dateRange === 'custom') {
      if (startDate && createdAt < new Date(`${startDate}T00:00:00`)) return false;
      if (endDate && createdAt > new Date(`${endDate}T23:59:59.999`)) return false;
    }

    return true;
  });

export const searchMoroccoLocations = async (query, signal) => {
  const normalized = query.trim();
  if (normalized.length < 2) return [];

  const params = new URLSearchParams({
    format: 'jsonv2',
    q: normalized,
    countrycodes: 'ma',
    addressdetails: '1',
    limit: '8',
    'accept-language': 'ar,en,fr',
  });
  const response = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, {
    signal,
    headers: { 'Accept-Language': 'ar,en,fr' },
  });
  if (!response.ok) throw new Error('Location search is unavailable.');
  const results = await response.json();
  return results.map((result) => ({
    id: result.place_id,
    name: result.display_name,
    latitude: Number(result.lat),
    longitude: Number(result.lon),
  }));
};
