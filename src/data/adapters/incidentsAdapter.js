
import { mockIncidents } from '../mock/incidents';

const STORAGE_KEY = 'echo-safety-incidents';

const getLocalStorage = () => {
  if (typeof globalThis === 'undefined') {
    throw new Error('localStorage is not available in this environment');
  }

  let storage;

  try {
    storage = globalThis.localStorage;
  } catch (error) {
    throw new Error('Failed to access localStorage', { cause: error });
  }

  if (!storage) {
    throw new Error('localStorage is not available in this environment');
  }

  return storage;
};

const readStorage = () => {
  const storage = getLocalStorage();
  const raw = storage.getItem(STORAGE_KEY);

  if (raw === null) {
    return { exists: false, data: null };
  }

  let parsed;

  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Stored incidents data contains invalid JSON');
  }

  if (!Array.isArray(parsed)) {
    throw new Error('Stored incidents data is not an array');
  }

  return { exists: true, data: parsed };
};

const writeStorage = (incidents) => {
  const storage = getLocalStorage();

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(incidents));
  } catch (error) {
    throw new Error('Failed to write incidents to storage', { cause: error });
  }
};

const generateId = (incidents) => {
  const numericIds = incidents
    .map((item) => item?.id)
    .filter((id) => typeof id === 'number' && Number.isFinite(id));

  if (numericIds.length === 0) return 1;

  return Math.max(...numericIds) + 1;
};

const validateImages = (images) => {
  if (!Array.isArray(images)) {
    throw new Error('images must be an array');
  }

  for (const id of images) {
    if (typeof id !== 'string' || id.trim() === '') {
      throw new Error('Each image ID must be a non-empty string');
    }
  }

  return images;
};

export const initializeIncidents = async () => {
  const { exists } = readStorage();

  if (!exists) {
    if (!Array.isArray(mockIncidents)) {
      throw new Error('Mock incidents data is not an array');
    }

    writeStorage(mockIncidents);
  }
};

export const getAllIncidents = async () => {
  const { exists, data } = readStorage();

  if (!exists) {
    throw new Error('Storage not initialized');
  }

  return data;
};

export const getIncidentById = async (id) => {
  const { exists, data } = readStorage();

  if (!exists) {
    throw new Error('Storage not initialized');
  }

  return data.find((item) => item?.id === id) ?? null;
};

export const createIncident = async (incident) => {
  if (!incident || typeof incident !== 'object') {
    throw new Error('Invalid incident payload');
  }

  const { exists, data } = readStorage();

  if (!exists) {
    throw new Error('Storage not initialized');
  }

  const validatedImages = validateImages(incident.images ?? []);
  const createdAt = incident.createdAt ?? new Date().toISOString();
  const id = generateId(data);

  const newIncident = {
    ...incident,
    id,
    createdAt,
    updatedAt: incident.updatedAt ?? createdAt,
    images: validatedImages,
    activity: [
      {
        id: `report-created-${id}`,
        incidentId: id,
        type: 'report_created',
        title: 'Report created',
        description: 'Incident report submitted.',
        actorId: incident.reporterId ?? null,
        actorName: incident.reporterName ?? null,
        createdAt,
      },
    ],
  };

  const updated = [...data, newIncident];

  writeStorage(updated);

  return newIncident;
};

export const updateIncident = async (id, updates) => {
  if (!updates || typeof updates !== 'object') {
    throw new Error('Invalid updates payload');
  }

  const { exists, data } = readStorage();

  if (!exists) {
    throw new Error('Storage not initialized');
  }

  const index = data.findIndex((item) => item?.id === id);

  if (index === -1) {
    return null;
  }

const { images, ...allowedUpdates } = updates;
delete allowedUpdates.createdAt;
delete allowedUpdates.id;
  const validatedImages =
    images !== undefined ? validateImages(images) : data[index].images;

  const updatedIncident = {
    ...data[index],
    ...allowedUpdates,
    id: data[index].id,
    createdAt: data[index].createdAt,
    images: validatedImages,
  };

  const updated = data.map((item, i) =>
    i === index ? updatedIncident : item
  );

  writeStorage(updated);

  return updatedIncident;
};

export const deleteIncident = async (id) => {
  const { exists, data } = readStorage();

  if (!exists) {
    throw new Error('Storage not initialized');
  }

  const index = data.findIndex((item) => item?.id === id);

  if (index === -1) {
    return false;
  }

  const updated = data.filter((_, i) => i !== index);

  writeStorage(updated);

  return true;
};
