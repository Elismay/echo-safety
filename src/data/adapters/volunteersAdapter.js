const STORAGE_KEY = 'echo-safety-volunteers';
const STORAGE_VERSION = 4;
const COLLECTIONS = [
  'applications',
  'profiles',
  'teams',
  'teamMessages',
  'offers',
  'assignments',
  'completions',
  'incidentReviews',
  'incidentEvents',
];

const createEmptyState = () => ({
  version: STORAGE_VERSION,
  applications: [],
  profiles: [],
  teams: [],
  teamMessages: [],
  offers: [],
  assignments: [],
  completions: [],
  incidentReviews: [],
  incidentEvents: [],
});

const normalizeApplicationStatus = (status) => {
  if (typeof status !== 'string') return status;
  const normalized = status.trim().toLowerCase();
  return ['pending', 'approved', 'rejected'].includes(normalized)
    ? normalized
    : status;
};

const getLocalStorage = () => {
  if (typeof globalThis === 'undefined' || !globalThis.localStorage) {
    throw new Error('localStorage is not available in this environment');
  }

  return globalThis.localStorage;
};

const readState = () => {
  const raw = getLocalStorage().getItem(STORAGE_KEY);
  if (raw === null) return { exists: false, state: null };

  let state;
  try {
    state = JSON.parse(raw);
  } catch (error) {
    throw new Error('Stored volunteer data contains invalid JSON', {
      cause: error,
    });
  }

  if (
    !state ||
    typeof state !== 'object' ||
    Array.isArray(state) ||
    !Number.isInteger(state.version)
  ) {
    throw new Error('Stored volunteer data has an invalid format');
  }

  if (state.version > STORAGE_VERSION) {
    throw new Error('Stored volunteer data was created by a newer application');
  }

  const originalVersion = state.version;
  const migrated = { ...createEmptyState(), ...state, version: STORAGE_VERSION };
  for (const collection of COLLECTIONS) {
    if (!Array.isArray(migrated[collection])) {
      if (originalVersion < STORAGE_VERSION) {
        migrated[collection] = [];
      } else {
        throw new Error(`Stored volunteer ${collection} data is not an array`);
      }
    }
  }

  let applicationStatusesChanged = false;
  migrated.applications = migrated.applications.map((application) => {
    const status = normalizeApplicationStatus(application?.status);
    if (status === application?.status) return application;
    applicationStatusesChanged = true;
    return { ...application, status };
  });
  if (originalVersion !== STORAGE_VERSION || applicationStatusesChanged) {
    writeState(migrated);
  }

  return { exists: true, state: migrated, originalVersion: STORAGE_VERSION };
};

const writeState = (state) => {
  try {
    getLocalStorage().setItem(
      STORAGE_KEY,
      JSON.stringify({ ...state, version: STORAGE_VERSION }),
    );
  } catch (error) {
    throw new Error('Failed to write volunteer data to storage', {
      cause: error,
    });
  }
};

const validateCollection = (collection) => {
  if (!COLLECTIONS.includes(collection)) {
    throw new Error('Invalid volunteer data collection');
  }
};

const applyRecordChanges = (state, upserts = {}, deletions = {}) => {
  if (
    !upserts ||
    typeof upserts !== 'object' ||
    Array.isArray(upserts) ||
    !deletions ||
    typeof deletions !== 'object' ||
    Array.isArray(deletions)
  ) {
    throw new Error('Invalid volunteer data changes');
  }

  const nextState = { ...state };
  for (const [collection, records] of Object.entries(upserts)) {
    validateCollection(collection);
    if (!Array.isArray(records)) {
      throw new Error(`Volunteer ${collection} changes must be an array`);
    }

    const collectionRecords = [...nextState[collection]];
    for (const record of records) {
      if (
        !record ||
        typeof record !== 'object' ||
        Array.isArray(record) ||
        typeof record.id !== 'string' ||
        !record.id.trim()
      ) {
        throw new Error(`Invalid record in volunteer ${collection}`);
      }

      const index = collectionRecords.findIndex(
        (existing) => existing.id === record.id,
      );
      if (index === -1) collectionRecords.push(record);
      else collectionRecords[index] = record;
    }
    nextState[collection] = collectionRecords;
  }

  const removedCounts = {};
  for (const [collection, ids] of Object.entries(deletions)) {
    validateCollection(collection);
    if (!Array.isArray(ids) || ids.some((id) => typeof id !== 'string')) {
      throw new Error('Volunteer record IDs must be an array of strings');
    }

    const idSet = new Set(ids);
    const records = nextState[collection].filter(
      (record) => !idSet.has(record.id),
    );
    removedCounts[collection] = nextState[collection].length - records.length;
    nextState[collection] = records;
  }

  return { nextState, removedCounts };
};

const createLegacyProfile = (userId) => ({
  id: `legacy-profile-${userId}`,
  userId,
  description: '',
  skills: [],
  operatingAreas: [],
  assistanceTypes: [],
  languages: [],
  experience: '',
  equipment: [],
  availability: 'unavailable',
  suspension: {
    isSuspended: false,
    reason: null,
    until: null,
    updatedAt: null,
    updatedBy: null,
  },
  verification: {
    identityStatus: 'unverified',
    experienceStatus: 'unverified',
    certificates: [],
    evidenceIds: [],
    notes: '',
    updatedAt: null,
    updatedBy: null,
  },
  createdAt: null,
  updatedAt: null,
  migrated: true,
});

const migrateLegacyUsers = (users) => {
  if (!Array.isArray(users)) {
    throw new Error('User records are required to initialize volunteer data');
  }

  const state = createEmptyState();
  for (const user of users) {
    if (
      user?.role !== 'user' ||
      !['pending', 'approved', 'rejected'].includes(user.volunteerStatus)
    ) {
      continue;
    }

    const userId = Number(user.id);
    if (!Number.isInteger(userId)) continue;

    state.applications.push({
      id: `legacy-application-${userId}`,
      userId,
      status: user.volunteerStatus,
      submittedAt: null,
      reviewedAt: null,
      reviewedBy: null,
      rejectionReason: null,
      profileSnapshot: null,
      migrated: true,
    });

    if (user.volunteerStatus === 'approved') {
      state.profiles.push(createLegacyProfile(userId));
    }
  }

  return state;
};

export const initializeVolunteerData = async (users) => {
  const { exists } = readState();
  if (exists) return;

  writeState(migrateLegacyUsers(users));
};

export const getVolunteerRecords = async (collection) => {
  validateCollection(collection);
  const { exists, state } = readState();
  if (!exists) throw new Error('Volunteer storage is not initialized');
  return state[collection];
};

export const getVolunteerRecord = async (collection, id) => {
  validateCollection(collection);
  if (typeof id !== 'string' || !id.trim()) {
    throw new Error('Invalid volunteer record ID');
  }

  const records = await getVolunteerRecords(collection);
  return records.find((record) => record.id === id) ?? null;
};

export const applyVolunteerRecordChanges = async (changes = {}) => {
  if (!changes || typeof changes !== 'object' || Array.isArray(changes)) {
    throw new Error('Invalid volunteer data changes');
  }
  const { upsert = {}, delete: deletions = {} } = changes;
  const { exists, state } = readState();
  if (!exists) throw new Error('Volunteer storage is not initialized');
  const { nextState } = applyRecordChanges(state, upsert, deletions);
  writeState(nextState);
  return nextState;
};

export const upsertVolunteerRecords = async (changes) =>
  applyVolunteerRecordChanges({ upsert: changes });

export const deleteVolunteerRecords = async (collection, ids) => {
  validateCollection(collection);
  const { exists, state } = readState();
  if (!exists) throw new Error('Volunteer storage is not initialized');

  const { nextState, removedCounts } = applyRecordChanges(state, {}, {
    [collection]: ids,
  });
  const removedCount = removedCounts[collection];
  if (removedCount === 0) return 0;

  writeState(nextState);
  return removedCount;
};

export const replaceVolunteerRecords = async (collection, records) => {
  validateCollection(collection);
  if (!Array.isArray(records)) {
    throw new Error(`Volunteer ${collection} data must be an array`);
  }

  const { exists, state } = readState();
  if (!exists) throw new Error('Volunteer storage is not initialized');
  writeState({ ...state, [collection]: records });
  return records;
};
