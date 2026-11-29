const STORAGE_KEY = 'echo-safety-incident-admin-notes';

const getStorage = () => {
  if (typeof globalThis === 'undefined' || !globalThis.localStorage) {
    throw new Error('localStorage is not available in this environment');
  }
  return globalThis.localStorage;
};

const readNotes = () => {
  const raw = getStorage().getItem(STORAGE_KEY);
  if (raw === null) return [];

  let notes;
  try {
    notes = JSON.parse(raw);
  } catch (error) {
    throw new Error('Stored incident admin notes contain invalid JSON', {
      cause: error,
    });
  }
  if (!Array.isArray(notes)) {
    throw new Error('Stored incident admin notes are not an array');
  }
  return notes;
};

const writeNotes = (notes) => {
  try {
    getStorage().setItem(STORAGE_KEY, JSON.stringify(notes));
  } catch (error) {
    throw new Error('Failed to save incident admin notes', { cause: error });
  }
};

export const getIncidentAdminNotes = async (incidentId) =>
  readNotes()
    .filter((note) => String(note.incidentId) === String(incidentId))
    .sort(
      (left, right) =>
        new Date(left.createdAt).getTime() -
        new Date(right.createdAt).getTime(),
    );

export const addIncidentAdminNote = async (note) => {
  if (
    !note ||
    typeof note.id !== 'string' ||
    !note.id.trim() ||
    !Number.isInteger(Number(note.incidentId)) ||
    !Number.isInteger(Number(note.authorId)) ||
    typeof note.authorName !== 'string' ||
    typeof note.content !== 'string' ||
    !note.content.trim() ||
    typeof note.createdAt !== 'string' ||
    Number.isNaN(new Date(note.createdAt).getTime())
  ) {
    throw new Error('Invalid incident admin note');
  }

  const notes = readNotes();
  if (notes.some((item) => item.id === note.id)) {
    throw new Error('Incident admin note already exists');
  }
  const saved = { ...note, content: note.content.trim() };
  writeNotes([...notes, saved]);
  return saved;
};

export const deleteIncidentAdminNotes = async (incidentId) => {
  const notes = readNotes();
  const remaining = notes.filter(
    (note) => String(note.incidentId) !== String(incidentId),
  );
  if (remaining.length === notes.length) return 0;
  writeNotes(remaining);
  return notes.length - remaining.length;
};

export const restoreIncidentAdminNotes = async (incidentId, incidentNotes) => {
  if (!Array.isArray(incidentNotes)) {
    throw new Error('Incident admin notes must be an array');
  }
  const notes = readNotes();
  const remaining = notes.filter(
    (note) => String(note.incidentId) !== String(incidentId),
  );
  writeNotes([...remaining, ...incidentNotes]);
  return incidentNotes;
};
