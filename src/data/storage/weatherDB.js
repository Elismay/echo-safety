const DB_NAME = 'echo-safety-weather';
const STORE_NAME = 'weather-cache';
const DB_VERSION = 1;

let dbPromise = null;

export const openWeatherDB = () => {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) {
      reject(new Error('IndexedDB is not available'));
      return;
    }

    const request = globalThis.indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => {
      reject(new Error('Failed to open the weather database', { cause: request.error }));
    };

    request.onsuccess = () => resolve(request.result);

    request.onupgradeneeded = (event) => {
      const database = event.target.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: 'cacheKey' });
      }
    };
  }).catch((error) => {
    dbPromise = null;
    throw error;
  });

  return dbPromise;
};

