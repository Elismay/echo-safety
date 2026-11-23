
const DB_NAME = 'echo-safety-images';
const STORE_NAME = 'images';
const DB_VERSION = 1;

let dbPromise = null;

const openDB = () => {
  if (dbPromise) return dbPromise;

  const promise = new Promise((resolve, reject) => {
    if (typeof globalThis === 'undefined' || !globalThis.indexedDB) {
      reject(new Error('IndexedDB is not available in this environment'));
      return;
    }

    const request = globalThis.indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => {
      reject(new Error('Failed to open IndexedDB', { cause: request.error }));
    };

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onupgradeneeded = (event) => {
      const database = event.target.result;

      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME);
      }
    };
  });

  const cachedPromise = promise.catch((err) => {
    if (dbPromise === cachedPromise) {
      dbPromise = null;
    }

    throw err;
  });

  dbPromise = cachedPromise;
  return dbPromise;
};

const generateId = () => {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
};

const validateId = (id, label = 'image ID') => {
  if (!id || typeof id !== 'string' || id.trim() === '') {
    throw new Error(`Invalid ${label}`);
  }
};

const withTransactionComplete = (transaction, request, resolve, reject) => {
  transaction.oncomplete = () => resolve(request.result);

  transaction.onerror = () => {
    reject(new Error('Transaction failed', { cause: transaction.error }));
  };

  transaction.onabort = () => {
    reject(new Error('Transaction aborted', { cause: transaction.error }));
  };

  request.onerror = () => {
    reject(new Error('Request failed', { cause: request.error }));
  };
};

export const saveImage = async (blob) => {
  if (!(blob instanceof Blob)) {
    throw new Error('Invalid blob provided');
  }

  const db = await openDB();
  const imageId = generateId();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.put(blob, imageId);

    withTransactionComplete(transaction, request, () => resolve(imageId), reject);
  });
};

export const getImage = async (imageId) => {
  validateId(imageId, 'image ID');

  const db = await openDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.get(imageId);

    transaction.oncomplete = () => {
      resolve(request.result ?? null);
    };

    transaction.onerror = () => {
      reject(new Error('Failed to get image from IndexedDB', { cause: transaction.error }));
    };

    transaction.onabort = () => {
      reject(new Error('Transaction aborted', { cause: transaction.error }));
    };

    request.onerror = () => {
      reject(new Error('Failed to get image from IndexedDB', { cause: request.error }));
    };
  });
};

export const getImageURL = async (imageId) => {
  const blob = await getImage(imageId);

  if (!blob) return null;

  return URL.createObjectURL(blob);
};

export const deleteImage = async (imageId) => {
  validateId(imageId, 'image ID');

  const db = await openDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.delete(imageId);

    transaction.oncomplete = () => resolve(true);

    transaction.onerror = () => {
      reject(new Error('Failed to delete image from IndexedDB', { cause: transaction.error }));
    };

    transaction.onabort = () => {
      reject(new Error('Transaction aborted', { cause: transaction.error }));
    };

    request.onerror = () => {
      reject(new Error('Failed to delete image from IndexedDB', { cause: request.error }));
    };
  });
};

export const deleteImages = async (imageIds) => {
  if (!Array.isArray(imageIds)) {
    throw new Error('Expected array of image IDs');
  }

  if (imageIds.length === 0) return;

  for (const id of imageIds) {
    validateId(id, 'image ID');
  }

  const failures = [];

  for (const id of imageIds) {
    try {
      await deleteImage(id);
    } catch (err) {
      failures.push({ id, error: err });
    }
  }

  if (failures.length > 0) {
    const details = failures
      .map((failure) => `${failure.id}: ${failure.error?.message ?? String(failure.error)}`)
      .join('; ');

    const aggregateError = new AggregateError(
      failures.map((failure) => failure.error),
      `Failed to delete ${failures.length} image(s): ${details}`
    );

    aggregateError.failures = failures;

    throw aggregateError;
  }
};

export const isAvailable = () => {
  return typeof globalThis !== 'undefined' && !!globalThis.indexedDB;
};
