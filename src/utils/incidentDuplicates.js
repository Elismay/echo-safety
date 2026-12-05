export const DUPLICATE_INCIDENT_RADIUS_METERS = 100;

const EARTH_RADIUS_METERS = 6_371_000;
const DISTANCE_TOLERANCE_METERS = 0.000001;

const parseCoordinate = (value, min, max) => {
  if (value === null || value === undefined || value === '') return null;
  const coordinate = Number(value);
  return Number.isFinite(coordinate) && coordinate >= min && coordinate <= max
    ? coordinate
    : null;
};

const getCoordinates = (incident) => {
  if (!incident || typeof incident !== 'object') return null;
  const latitude = parseCoordinate(incident.latitude, -90, 90);
  const longitude = parseCoordinate(incident.longitude, -180, 180);
  return latitude === null || longitude === null
    ? null
    : { latitude, longitude };
};

export const calculateHaversineDistanceMeters = (first, second) => {
  const firstCoordinates = getCoordinates(first);
  const secondCoordinates = getCoordinates(second);

  if (!firstCoordinates || !secondCoordinates) {
    throw new TypeError('Both incidents must have valid latitude and longitude coordinates.');
  }

  const toRadians = (degrees) => (degrees * Math.PI) / 180;
  const latitudeDelta = toRadians(
    secondCoordinates.latitude - firstCoordinates.latitude,
  );
  const longitudeDelta = toRadians(
    secondCoordinates.longitude - firstCoordinates.longitude,
  );
  const firstLatitude = toRadians(firstCoordinates.latitude);
  const secondLatitude = toRadians(secondCoordinates.latitude);
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(firstLatitude) *
      Math.cos(secondLatitude) *
      Math.sin(longitudeDelta / 2) ** 2;
  const clampedHaversine = Math.min(1, Math.max(0, haversine));
  const centralAngle =
    2 *
    Math.atan2(
      Math.sqrt(clampedHaversine),
      Math.sqrt(1 - clampedHaversine),
    );

  return EARTH_RADIUS_METERS * centralAngle;
};

const isExcludedIncident = (incident) => {
  const status = String(incident.status ?? '').trim().toLowerCase();
  return (
    status === 'rejected' ||
    status === 'deleted' ||
    Boolean(incident.deletedAt) ||
    incident.isDeleted === true ||
    incident.deleted === true
  );
};

export const findPotentialDuplicateIncidents = (
  incident,
  existingIncidents,
  radiusMeters = DUPLICATE_INCIDENT_RADIUS_METERS,
) => {
  if (!Array.isArray(existingIncidents)) {
    throw new TypeError('Existing incidents must be provided as an array.');
  }
  if (!Number.isFinite(radiusMeters) || radiusMeters < 0) {
    throw new RangeError('The duplicate detection radius must be a non-negative number.');
  }

  const coordinates = getCoordinates(incident);
  if (
    !coordinates ||
    typeof incident.type !== 'string' ||
    incident.type.trim() === ''
  ) {
    return [];
  }

  return existingIncidents
    .filter(
      (candidate) =>
        candidate &&
        typeof candidate === 'object' &&
        candidate.type === incident.type &&
        !isExcludedIncident(candidate) &&
        getCoordinates(candidate),
    )
    .map((candidate) => ({
      incident: candidate,
      distanceMeters: calculateHaversineDistanceMeters(coordinates, candidate),
    }))
    .filter(
      ({ distanceMeters }) =>
        distanceMeters <= radiusMeters + DISTANCE_TOLERANCE_METERS,
    )
    .sort((first, second) => first.distanceMeters - second.distanceMeters);
};
