import assert from 'node:assert/strict';
import { after, beforeEach, test } from 'node:test';
import { createServer } from 'vite';
import {
  calculateHaversineDistanceMeters,
  findPotentialDuplicateIncidents,
} from '../src/utils/incidentDuplicates.js';

const METERS_PER_DEGREE_AT_EQUATOR = (Math.PI * 6_371_000) / 180;
const longitudeOffsetForMeters = (meters) =>
  meters / METERS_PER_DEGREE_AT_EQUATOR;

const createIncident = (overrides = {}) => ({
  id: 1,
  type: 'flood',
  status: 'Pending',
  latitude: 0,
  longitude: 0,
  createdAt: '2025-01-01T12:00:00.000Z',
  ...overrides,
});

const vite = await createServer({
  configFile: false,
  appType: 'custom',
  logLevel: 'error',
  server: { middlewareMode: true },
});
const [{ createIncidentWithImages }, { getAllIncidents, initializeIncidents }] =
  await Promise.all([
    vite.ssrLoadModule('/src/services/incidentsService.js'),
    vite.ssrLoadModule('/src/data/adapters/incidentsAdapter.js'),
  ]);

after(async () => {
  await vite.close();
});

class MemoryStorage {
  #values = new Map();

  getItem(key) {
    return this.#values.has(key) ? this.#values.get(key) : null;
  }

  setItem(key, value) {
    this.#values.set(key, String(value));
  }

  removeItem(key) {
    this.#values.delete(key);
  }
}

const existingIncident = createIncident();
const newIncident = {
  title: 'Nearby flooding',
  description: 'Water is covering the road.',
  type: 'flood',
  severity: 'High',
  location: 'Test location',
  latitude: 0,
  longitude: longitudeOffsetForMeters(50),
  reporterId: 7,
};
const detectionOrigin = { ...newIncident, latitude: 0, longitude: 0 };
const reporter = { id: 7, role: 'user', name: 'Reporter' };

beforeEach(async () => {
  globalThis.localStorage = new MemoryStorage();
  await initializeIncidents();
  globalThis.localStorage.setItem(
    'echo-safety-incidents',
    JSON.stringify([existingIncident]),
  );
});

test('detects same-type incidents at 50 and exactly 100 meters, but not 150 meters', () => {
  for (const distance of [50, 100]) {
    const matches = findPotentialDuplicateIncidents(
      detectionOrigin,
      [
        createIncident({
          longitude: longitudeOffsetForMeters(distance),
        }),
      ],
    );
    assert.equal(matches.length, 1);
    assert.ok(Math.abs(matches[0].distanceMeters - distance) < 0.001);
  }

  assert.deepEqual(
    findPotentialDuplicateIncidents(detectionOrigin, [
      createIncident({ longitude: longitudeOffsetForMeters(150) }),
    ]),
    [],
  );
});

test('uses Haversine distance and ignores different types, rejected, and deleted incidents', () => {
  const sameLocation = { latitude: 0, longitude: 0 };
  const nearbyReports = [
    createIncident({ type: 'wildfire' }),
    createIncident({ id: 2, status: 'Rejected' }),
    createIncident({ id: 3, status: 'Deleted' }),
    createIncident({ id: 4, deletedAt: '2025-02-01T00:00:00.000Z' }),
    createIncident({ id: 5, isDeleted: true }),
  ];

  assert.equal(
    calculateHaversineDistanceMeters(
      sameLocation,
      { latitude: 0, longitude: longitudeOffsetForMeters(50) },
    ),
    findPotentialDuplicateIncidents(detectionOrigin, [
      createIncident({ longitude: longitudeOffsetForMeters(50) }),
    ])[0].distanceMeters,
  );
  assert.deepEqual(
    findPotentialDuplicateIncidents(newIncident, nearbyReports),
    [],
  );
});

test('does not persist a duplicate before confirmation and creates it when explicitly allowed', async () => {
  await assert.rejects(
    createIncidentWithImages(
      newIncident,
      [new globalThis.Blob(['image'])],
      reporter,
    ),
    (error) => {
      assert.equal(error.code, 'POTENTIAL_DUPLICATE_INCIDENT');
      assert.equal(error.duplicates.length, 1);
      return true;
    },
  );
  assert.equal((await getAllIncidents()).length, 1);

  const createdIncident = await createIncidentWithImages(
    newIncident,
    [],
    reporter,
    { allowDuplicate: true },
  );

  assert.equal(createdIncident.type, 'flood');
  assert.equal((await getAllIncidents()).length, 2);
});
