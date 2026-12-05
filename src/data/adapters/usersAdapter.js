
import { mockUsers } from '../mock/users';
import { normalizeRole } from '../../utils/permissions';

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

const normalizeVolunteerStatus = (status) => {
  if (typeof status !== 'string') return null;
  const normalized = status.trim().toLowerCase();
  return ['pending', 'approved', 'rejected'].includes(normalized)
    ? normalized
    : null;
};

const migrateUser = (user) => {
  if (!user || typeof user !== 'object') return null;
  const role = normalizeRole(user.role);
  let accountStatus =
    user.accountStatus === 'blocked' ? 'blocked' : 'active';
  const blockedUntil = user.blockedUntil
    ? new Date(user.blockedUntil)
    : null;
  if (
    accountStatus === 'blocked' &&
    (!blockedUntil || Number.isNaN(blockedUntil.getTime()) ||
      blockedUntil <= new Date())
  ) {
    accountStatus = 'active';
  }
  if (accountStatus === 'active') {
    return {
      ...user,
      role,
      volunteerStatus: role === 'user'
        ? normalizeVolunteerStatus(user.volunteerStatus)
        : null,
      accountStatus: 'active',
      isActive: user.isActive !== false,
      avatar: typeof user.avatar === 'string' ? user.avatar : null,
      blockedAt: null,
      blockedUntil: null,
      blockReason: null,
      blockedBy: null,
      lastActivityAt: user.lastActivityAt ?? null,
      createdAt: user.createdAt ?? new Date().toISOString(),
    };
  }
  return {
    ...user,
    role,
    accountStatus,
    isActive: true,
    avatar: typeof user.avatar === 'string' ? user.avatar : null,
    blockedAt: user.blockedAt ?? null,
    blockedUntil: user.blockedUntil ?? null,
    blockReason: user.blockReason ?? null,
    blockedBy: user.blockedBy ?? null,
    lastActivityAt: user.lastActivityAt ?? null,
    createdAt: user.createdAt ?? new Date().toISOString(),
  };
};

const expireTemporaryBlocks = (users) => {
  let changed = false;
  const migrated = users.map((item) => {
    const current = migrateUser(item);
    if (!current) return item;
    if (
      current.accountStatus === 'active' &&
      item.accountStatus === 'blocked' &&
      current.blockedUntil
    ) {
      changed = true;
    }
    if (
      item.accountStatus === 'blocked' &&
      current.accountStatus === 'active'
    ) {
      return {
        ...current,
        blockedAt: null,
        blockedUntil: null,
        blockReason: null,
        blockedBy: null,
      };
    }
    if (JSON.stringify(item) !== JSON.stringify(current)) changed = true;
    return current;
  });
  return { users: migrated.filter(Boolean), changed };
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
  const { exists, data } = readUsersStorage();

  if (!exists) {
    if (!Array.isArray(mockUsers)) {
      throw new Error('Mock users data is not an array');
    }

    writeUsersStorage(
      mockUsers.map((item) => migrateUser(item)).filter(Boolean),
    );
    return;
  }

  const { users, changed } = expireTemporaryBlocks(data);
  let seededUsers = users;
  let seedsChanged = false;
  if (Array.isArray(mockUsers)) {
    const nextIds = new Set(seededUsers.map((item) => Number(item.id)));
    let nextId =
      seededUsers.reduce(
        (maximum, item) =>
          Number.isInteger(Number(item.id))
            ? Math.max(maximum, Number(item.id))
            : maximum,
        0,
      ) + 1;
    const existingEmails = new Set(
      seededUsers
        .map((item) => String(item.email ?? '').trim().toLowerCase())
        .filter(Boolean),
    );
    const additions = [];
    for (const seed of mockUsers) {
      const seedEmail = String(seed.email ?? '').trim().toLowerCase();
      if (existingEmails.has(seedEmail)) continue;
      let seedId = Number(seed.id);
      if (nextIds.has(seedId)) {
        seedId = nextId++;
      }
      nextIds.add(seedId);
      existingEmails.add(seedEmail);
      additions.push({ ...seed, id: seedId });
      seedsChanged = true;
    }
    seededUsers = [...seededUsers, ...additions];
  }
  if (changed || seedsChanged) writeUsersStorage(seededUsers);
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
    accountStatus: 'active',
    isActive: true,
    avatar: null,
    blockedAt: null,
    blockedUntil: null,
    blockReason: null,
    blockedBy: null,
    lastActivityAt: null,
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

  const migrated = migrateUser(user);
  if (migrated.accountStatus === 'blocked') {
    const blockedUntil = new Date(migrated.blockedUntil);
    if (blockedUntil > new Date()) {
      throw new Error(
        `ACCOUNT_BLOCKED|${migrated.blockReason ?? ''}|${migrated.blockedUntil}`,
      );
    }
  }

  if (migrated.isActive === false || migrated.deletedAt) {
    throw new Error('ACCOUNT_INACTIVE');
  }

  const isValid = mockVerifyPassword(password, user.passwordHash);

  if (!isValid) {
    return null;
  }

  const session = createSession(user.id);

  writeSessionStorage(session);

  const updatedUser = {
    ...user,
    ...migrated,
    lastActivityAt: new Date().toISOString(),
  };
  if (updatedUser.accountStatus === 'active') {
    updatedUser.blockedAt = updatedUser.blockedAt ?? null;
  }
  writeUsersStorage(
    users.map((item) => item.id === updatedUser.id ? updatedUser : item),
  );

  return normalizeUser(updatedUser);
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

  const migrated = migrateUser(user);
  if (
    migrated.accountStatus === 'blocked' &&
    migrated.blockedUntil &&
    new Date(migrated.blockedUntil) > new Date()
  ) {
    clearSessionStorage();
    return null;
  }
  if (migrated.accountStatus === 'blocked') {
    const updatedUser = {
      ...migrated,
      accountStatus: 'active',
      blockedAt: null,
      blockedUntil: null,
      blockReason: null,
      blockedBy: null,
    };
    writeUsersStorage(
      users.map((item) => item.id === updatedUser.id ? updatedUser : item),
    );
  }
  if (migrated.isActive === false || migrated.deletedAt) {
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

export const adminCreateUser = async (userData) => {
  const { name, email, password, role = 'user', volunteerStatus = null } =
    userData ?? {};
  if (typeof name !== 'string' || !name.trim()) throw new Error('Name is required');
  if (typeof email !== 'string' || !email.trim()) throw new Error('Email is required');
  if (typeof password !== 'string' || password.length < 6) {
    throw new Error('Password must be at least 6 characters');
  }
  if (!['user', 'operations_manager'].includes(role)) {
    throw new Error('Administrators can only create regular users or Operations Managers');
  }

  const { exists, data: users } = readUsersStorage();
  if (!exists) throw new Error('Users storage not initialized');
  if (findUserByEmail(users, email)) {
    throw new Error('An account with this email already exists');
  }

  const newUser = {
    id: generateId(users),
    name: name.trim(),
    email: email.trim().toLowerCase(),
    passwordHash: `mock-hash-${password}`,
    role,
    volunteerStatus:
      role === 'user' && ['pending', 'approved', 'rejected'].includes(volunteerStatus)
        ? volunteerStatus
        : null,
    accountStatus: 'active',
    isActive: true,
    avatar: typeof userData.avatar === 'string' ? userData.avatar : null,
    blockedAt: null,
    blockedUntil: null,
    blockReason: null,
    blockedBy: null,
    lastActivityAt: null,
    createdAt: new Date().toISOString(),
  };
  writeUsersStorage([...users, newUser]);
  return normalizeUser(newUser);
};

export const adminUpdateUser = async (id, updates) => {
  const numericId = Number(id);
  if (!Number.isInteger(numericId)) throw new Error('Invalid user ID');
  if (!updates || typeof updates !== 'object' || Array.isArray(updates)) {
    throw new Error('Invalid updates payload');
  }
  const { exists, data: users } = readUsersStorage();
  if (!exists) throw new Error('Users storage not initialized');
  const index = users.findIndex((item) => item.id === numericId);
  if (index === -1) return null;
  if (
    Object.prototype.hasOwnProperty.call(updates, 'email') &&
    typeof updates.email === 'string'
  ) {
    const duplicate = findUserByEmail(users, updates.email);
    if (duplicate && duplicate.id !== numericId) {
      throw new Error('An account with this email already exists');
    }
  }

  const existing = users[index];
  const updated = {
    ...existing,
    ...(typeof updates.name === 'string' && updates.name.trim()
      ? { name: updates.name.trim() }
      : {}),
    ...(typeof updates.email === 'string' && updates.email.trim()
      ? { email: updates.email.trim().toLowerCase() }
      : {}),
    ...(typeof updates.avatar === 'string' || updates.avatar === null
      ? { avatar: updates.avatar }
      : {}),
    ...(typeof updates.volunteerStatus === 'string' ||
      updates.volunteerStatus === null
      ? { volunteerStatus: updates.volunteerStatus }
      : {}),
  };
  if (Object.prototype.hasOwnProperty.call(updates, 'role')) {
    if (!['user', 'operations_manager'].includes(updates.role)) {
      throw new Error('Only User and Operations Manager roles can be assigned here');
    }
    updated.role = updates.role;
  }
  if (Object.prototype.hasOwnProperty.call(updates, 'password')) {
    if (typeof updates.password !== 'string') {
      throw new Error('Password must be text');
    }
    if (updates.password.length > 0 && updates.password.length < 6) {
      throw new Error('Password must be at least 6 characters');
    }
    if (updates.password.length > 0) {
      updated.passwordHash = `mock-hash-${updates.password}`;
    }
  }
  if (existing.role === 'admin') {
    throw new Error('Super Admin accounts cannot be changed through User Management.');
  }
  writeUsersStorage(users.map((item, i) => (i === index ? updated : item)));
  return normalizeUser(updated);
};

export const blockUser = async (id, blockData) => {
  const numericId = Number(id);
  const { exists, data: users } = readUsersStorage();
  if (!exists) throw new Error('Users storage not initialized');
  const index = users.findIndex((item) => item.id === numericId);
  if (index === -1) return null;
  const until = new Date(blockData.blockedUntil);
  if (Number.isNaN(until.getTime()) || until <= new Date()) {
    throw new Error('Blocking expiration must be in the future');
  }
  const updated = {
    ...users[index],
    accountStatus: 'blocked',
    isActive: true,
    blockedAt: new Date().toISOString(),
    blockedUntil: until.toISOString(),
    blockReason: typeof blockData.blockReason === 'string'
      ? blockData.blockReason.trim()
      : null,
    blockedBy: Number(blockData.blockedBy),
  };
  writeUsersStorage(users.map((item, i) => (i === index ? updated : item)));
  if (readSessionStorage().data?.userId === numericId) clearSessionStorage();
  return normalizeUser(updated);
};

export const unblockUser = async (id) => {
  const numericId = Number(id);
  const { exists, data: users } = readUsersStorage();
  if (!exists) throw new Error('Users storage not initialized');
  const index = users.findIndex((item) => item.id === numericId);
  if (index === -1) return null;
  const updated = {
    ...users[index],
    accountStatus: 'active',
    blockedAt: null,
    blockedUntil: null,
    blockReason: null,
    blockedBy: null,
  };
  writeUsersStorage(users.map((item, i) => (i === index ? updated : item)));
  return normalizeUser(updated);
};

export const deleteUser = async (id) => {
  const numericId = Number(id);
  const { exists, data: users } = readUsersStorage();
  if (!exists) throw new Error('Users storage not initialized');
  const index = users.findIndex((item) => item.id === numericId);
  if (index === -1) return false;
  const updated = users.filter((item) => item.id !== numericId);
  writeUsersStorage(updated);
  if (readSessionStorage().data?.userId === numericId) clearSessionStorage();
  return true;
};
