const DB_NAME = 'echo-safety-private-evidence';
const STORE_NAME = 'evidence';
const DB_VERSION = 1;

let dbPromise = null;

const createId = () =>
  globalThis.crypto?.randomUUID?.() ??
  `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;

const openDB = () => {
  if (dbPromise) return dbPromise;

  const promise = new Promise((resolve, reject) => {
    if (typeof globalThis === 'undefined' || !globalThis.indexedDB) {
      reject(new Error('Private evidence storage requires IndexedDB'));
      return;
    }

    const request = globalThis.indexedDB.open(DB_NAME, DB_VERSION);
    request.onerror = () =>
      reject(new Error('Failed to open private evidence storage', {
        cause: request.error,
      }));
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = (event) => {
      const database = event.target.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
  });

  const cachedPromise = promise.catch((error) => {
    if (dbPromise === cachedPromise) dbPromise = null;
    throw error;
  });
  dbPromise = cachedPromise;
  return dbPromise;
};

const validateEvidence = (blob, metadata) => {
  if (typeof Blob === 'undefined' || !(blob instanceof Blob)) {
    throw new Error('A valid private evidence file is required');
  }
  if (!metadata || !Number.isInteger(Number(metadata.ownerId))) {
    throw new Error('A valid evidence owner is required');
  }
  if (!['identity', 'experience', 'certificate', 'completion'].includes(metadata.category)) {
    throw new Error('Invalid private evidence category');
  }
};

export const savePrivateEvidence = async (blob, metadata) => {
  validateEvidence(blob, metadata);
  const db = await openDB();
  const record = {
    id: createId(),
    ownerId: Number(metadata.ownerId),
    category: metadata.category,
    filename:
      typeof metadata.filename === 'string' && metadata.filename.trim()
        ? metadata.filename.trim()
        : 'evidence',
    mimeType: blob.type || 'application/octet-stream',
    createdAt: new Date().toISOString(),
    blob,
  };

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    transaction.objectStore(STORE_NAME).add(record);
    transaction.oncomplete = () => resolve({ ...record, blob: undefined });
    transaction.onerror = () =>
      reject(new Error('Failed to save private evidence', {
        cause: transaction.error,
      }));
    transaction.onabort = () =>
      reject(new Error('Private evidence save was aborted', {
        cause: transaction.error,
      }));
  });
};

export const getPrivateEvidence = async (id) => {
  if (typeof id !== 'string' || !id.trim()) {
    throw new Error('Invalid private evidence ID');
  }
  const db = await openDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readonly');
    const request = transaction.objectStore(STORE_NAME).get(id);
    request.onsuccess = () => resolve(request.result ?? null);
    request.onerror = () =>
      reject(new Error('Failed to retrieve private evidence', {
        cause: request.error,
      }));
    transaction.onabort = () =>
      reject(new Error('Private evidence retrieval was aborted', {
        cause: transaction.error,
      }));
  });
};

export const deletePrivateEvidence = async (id) => {
  if (typeof id !== 'string' || !id.trim()) {
    throw new Error('Invalid private evidence ID');
  }
  const db = await openDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    transaction.objectStore(STORE_NAME).delete(id);
    transaction.oncomplete = () => resolve(true);
    transaction.onerror = () =>
      reject(new Error('Failed to delete private evidence', {
        cause: transaction.error,
      }));
    transaction.onabort = () =>
      reject(new Error('Private evidence deletion was aborted', {
        cause: transaction.error,
      }));
  });
};
