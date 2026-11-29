
import { mockUsers } from '../mock/users';

const USERS_STORAGE_KEY = 'echo-safety-users';
const SESSION_STORAGE_KEY = 'echo-safety-session';
const SESSION_DURATION_DAYS = 7;

/**
 * SECURITY NOTE: MOCK/DEMO ONLY.
 * Real authentication must verify passwords server-side.
 */
const mockVerifyPassword = (password, storedHash) => {
  const expectedHash = `mock-hash-${password}`;
  return storedHash === expectedHash;
};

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

const readUsersStorage = () => {
  const storage = getLocalStorage();
  const raw = storage.getItem(USERS_STORAGE_KEY);

  if (raw === null) {
    return { exists: false, data: null };
  }

  let parsed;

  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Stored users data contains invalid JSON');
  }

  if (!Array.isArray(parsed)) {
    throw new Error('Stored users data is not an array');
  }

  return { exists: true, data: parsed };
};

const writeUsersStorage = (users) => {
  const storage = getLocalStorage();

  try {
    storage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
  } catch (error) {
    throw new Error('Failed to write users to storage', { cause: error });
  }
};

const readSessionStorage = () => {
  const storage = getLocalStorage();
  const raw = storage.getItem(SESSION_STORAGE_KEY);

  if (raw === null) {
    return { exists: false, data: null };
  }

  let parsed;

  try {
    parsed = JSON.parse(raw);
  } catch {
    return { exists: false, data: null };
  }

  return { exists: true, data: parsed };
};

const writeSessionStorage = (session) => {
  const storage = getLocalStorage();

  try {
    storage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch (error) {
    throw new Error('Failed to write session to storage', { cause: error });
  }
};

const clearSessionStorage = () => {
  try {
    const storage = getLocalStorage();
    storage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Ignore errors when clearing the session.
  }
};

const generateId = (users) => {
  const numericIds = users
    .map((item) => item?.id)
    .filter((id) => typeof id === 'number' && Number.isFinite(id));

  if (numericIds.length === 0) return 1;

  return Math.max(...numericIds) + 1;
};

const generateSessionToken = () => {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 22)}`;
};

const createSession = (userId) => {
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + SESSION_DURATION_DAYS);

  return {
    userId,
    token: generateSessionToken(),
    expiresAt: expiresAt.toISOString(),
  };
};

const isSessionValid = (session) => {
  if (!session || !session.expiresAt) return false;

  const expirationDate = new Date(session.expiresAt);

  return (
    !Number.isNaN(expirationDate.getTime()) &&
    expirationDate > new Date()
  );
};

const normalizeUser = (user) => {
  if (!user) return null;

  return Object.fromEntries(
    Object.entries(user).filter(([key]) => key !== 'passwordHash')
  );
};

const findUserByEmail = (users, email) => {
  if (!email || typeof email !== 'string') return null;

  const normalizedTarget = email.trim().toLowerCase();

  if (!normalizedTarget) return null;

  return (
    users.find((user) => {
      if (!user?.email || typeof user.email !== 'string') return false;

      return user.email.trim().toLowerCase() === normalizedTarget;
    }) ?? null
  );
};

const findUserById = (users, id) => {
  const numericId = Number(id);

  if (!Number.isInteger(numericId)) return null;

  return users.find((user) => user?.id === numericId) ?? null;
};

/**
 * Initialize mock users only if storage does not exist.
 */
export const initializeUsers = async () => {
  const { exists } = readUsersStorage();

  if (!exists) {
    if (!Array.isArray(mockUsers)) {
      throw new Error('Mock users data is not an array');
    }

    writeUsersStorage(mockUsers);
  }
};

/**
 * Register a new normal user.
 * Role and volunteerStatus are always assigned internally.
 */
export const register = async (userData) => {
  if (!userData || typeof userData !== 'object' || Array.isArray(userData)) {
    throw new Error('Invalid registration data');
  }

  const { name, email, password } = userData;

  if (!name || typeof name !== 'string' || name.trim() === '') {
    throw new Error('Name is required');
  }

  if (!email || typeof email !== 'string' || email.trim() === '') {
    throw new Error('Email is required');
  }

  if (!password || typeof password !== 'string' || password.length < 6) {
    throw new Error('Password must be at least 6 characters');
  }

  const { exists, data: users } = readUsersStorage();

  if (!exists) {
    throw new Error('Users storage not initialized');
  }

  const existingUser = findUserByEmail(users, email);

  if (existingUser) {
    throw new Error('An account with this email already exists');
  }

  const passwordHash = `mock-hash-${password}`;

  const newUser = {
    id: generateId(users),
    name: name.trim(),
    email: email.trim().toLowerCase(),
    passwordHash,
    role: 'user',
    volunteerStatus: null,
    isActive: true,
    createdAt: new Date().toISOString(),
  };

  const updatedUsers = [...users, newUser];

  writeUsersStorage(updatedUsers);

  return normalizeUser(newUser);
};

/**
 * Login with email and password.
 */
export const login = async (email, password) => {
  if (typeof email !== 'string' || typeof password !== 'string') {
    return null;
  }

  if (!email || !password) {
    return null;
  }

  const { exists, data: users } = readUsersStorage();

  if (!exists) {
    return null;
  }

  const user = findUserByEmail(users, email);

  if (!user) {
    return null;
  }

  const isValid = mockVerifyPassword(password, user.passwordHash);

  if (!isValid) {
    return null;
  }

  const session = createSession(user.id);

  writeSessionStorage(session);

  return normalizeUser(user);
};

/**
 * Logout and clear the current session.
 */
export const logout = async () => {
  clearSessionStorage();
};

/**
 * Restore the current session on app load.
 */
export const restoreSession = async () => {
  const { exists, data: session } = readSessionStorage();

  if (!exists || !isSessionValid(session)) {
    clearSessionStorage();
    return null;
  }

  const { exists: usersExist, data: users } = readUsersStorage();

  if (!usersExist) {
    clearSessionStorage();
    return null;
  }

  const user = findUserById(users, session.userId);

  if (!user) {
    clearSessionStorage();
    return null;
  }

  return normalizeUser(user);
};

/**
 * Get a normalized user by ID (no passwordHash).
 * Returns null if the user does not exist or the ID is invalid.
 */
export const getUserById = async (id) => {
  const numericId = Number(id);
  if (!Number.isInteger(numericId)) {
    return null;
  }

  const { exists, data: users } = readUsersStorage();

  if (!exists) {
    return null;
  }

  const user = findUserById(users, numericId);
  return normalizeUser(user);
};
/**
 * Get all normalized users without sensitive password hashes.
 */
export const getAllUsers = async () => {
  const { exists, data: users } = readUsersStorage();

  if (!exists) {
    throw new Error('Users storage not initialized');
  }

  return users.map(normalizeUser);
};
/**
 * Update allowed user fields.
 * Protected fields cannot be changed.
 */
export const updateUser = async (id, updates) => {
  if (!updates || typeof updates !== 'object' || Array.isArray(updates)) {
    throw new Error('Invalid updates payload');
  }

  const numericId = Number(id);

  if (!Number.isInteger(numericId)) {
    throw new Error('Invalid user ID');
  }

  if (Object.prototype.hasOwnProperty.call(updates, 'name')) {
    if (typeof updates.name !== 'string' || !updates.name.trim()) {
      throw new Error('Name must be a non-empty string');
    }
  }

  const allowedStatuses = [null, 'pending', 'approved', 'rejected'];

  if (
    Object.prototype.hasOwnProperty.call(updates, 'volunteerStatus') &&
    !allowedStatuses.includes(updates.volunteerStatus)
  ) {
    throw new Error('Invalid volunteer status');
  }

  const { exists, data: users } = readUsersStorage();

  if (!exists) {
    throw new Error('Users storage not initialized');
  }

  const index = users.findIndex((user) => user?.id === numericId);

  if (index === -1) {
    return null;
  }

  const existingUser = users[index];

  const updatedUser = {
    ...existingUser,
    ...(Object.prototype.hasOwnProperty.call(updates, 'name') && {
      name: updates.name.trim(),
    }),
    ...(Object.prototype.hasOwnProperty.call(updates, 'volunteerStatus') && {
      volunteerStatus: updates.volunteerStatus,
    }),
    id: existingUser.id,
    email: existingUser.email,
    passwordHash: existingUser.passwordHash,
    role: existingUser.role,
    createdAt: existingUser.createdAt,
  };

  const updatedUsers = users.map((user, i) =>
    i === index ? updatedUser : user
  );

  writeUsersStorage(updatedUsers);

  return normalizeUser(updatedUser);
};
