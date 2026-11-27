import {
  initializeUsers,
  register as adapterRegister,
  login as adapterLogin,
  logout as adapterLogout,
  restoreSession as adapterRestoreSession,
  updateUser as adapterUpdateUser,
  getUserById,
  getAllUsers as adapterGetAllUsers,
} from '../data/adapters/usersAdapter';

/**
- Initialize authentication system.
 */
export const initializeAuth = async () => {
  return initializeUsers();
};

/**
- Register a new normal user.
- Business rules: role='user', volunteerStatus=null (enforced by adapter).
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

  return adapterRegister({
    name: name.trim(),
    email: email.trim().toLowerCase(),
    password,
  });
};

/**
- Login with email and password.
 */
export const login = async (email, password) => {
  if (typeof email !== 'string' || typeof password !== 'string') {
    return null;
  }

  if (!email || !password) {
    return null;
  }

  return adapterLogin(email.trim().toLowerCase(), password);
};

/**
- Logout - clear session.
 */
export const logout = async () => {
  return adapterLogout();
};

/**
- Restore session on app load.
 */
export const restoreSession = async () => {
  return adapterRestoreSession();
};

/**
- Apply for volunteer status.
- - Must be authenticated
- - Must be a normal user (role: 'user')
- - Must have no existing application (volunteerStatus === null)
- - Sets volunteerStatus to 'pending'
 */
export const applyVolunteer = async () => {
  const currentUser = await restoreSession();

  if (!currentUser) {
    throw new Error('Not authenticated');
  }

  const numericUserId = Number(currentUser.id);
  if (!Number.isInteger(numericUserId)) {
    throw new Error('Invalid user ID');
  }

  if (currentUser.role !== 'user') {
    throw new Error('Only normal users can apply for volunteering');
  }

  if (currentUser.volunteerStatus !== null) {
    throw new Error('You already have a volunteer application');
  }

  return adapterUpdateUser(numericUserId, { volunteerStatus: 'pending' });
};

/**
- Update user profile or volunteer status (admin).
- - Identifies current user via restoreSession()
- - Normal users: can update only their own name
- - Admins: can update any user's name; can approve/reject volunteer applications
-   (only pending → approved/rejected)
- - Never allows modifying role, email, passwordHash, id, createdAt
 */
export const updateUser = async (targetId, updates) => {
  const currentUser = await restoreSession();

  if (!currentUser) {
    throw new Error('Not authenticated');
  }

  const numericTargetId = Number(targetId);
  if (!Number.isInteger(numericTargetId)) {
    throw new Error('Invalid user ID');
  }

  if (!updates || typeof updates !== 'object' || Array.isArray(updates)) {
    throw new Error('Invalid updates object');
  }

  const protectedFields = ['role', 'email', 'passwordHash', 'id', 'createdAt'];
  for (const field of protectedFields) {
    if (Object.prototype.hasOwnProperty.call(updates, field)) {
      throw new Error(`Cannot modify protected field: ${field}`);
    }
  }

  const isSelf = currentUser.id === numericTargetId;
  const isAdmin = currentUser.role === 'admin';

  // Fetch target user to validate current volunteerStatus for admin actions
  const targetUser = await getUserById(numericTargetId);
  if (!targetUser) {
    throw new Error('User not found');
  }

  const allowedUpdates = {};

  // Name updates: self or admin
  if (Object.prototype.hasOwnProperty.call(updates, 'name')) {
    if (typeof updates.name !== 'string' || !updates.name.trim()) {
      throw new Error('Name must be a non-empty string');
    }
    if (!isSelf && !isAdmin) {
      throw new Error('You can only update your own name');
    }
    allowedUpdates.name = updates.name.trim();
  }

  // volunteerStatus updates: ADMIN ONLY, pending → approved/rejected
  if (Object.prototype.hasOwnProperty.call(updates, 'volunteerStatus')) {
    if (!isAdmin) {
      throw new Error('Only admins can change volunteer status');
    }
    const newStatus = updates.volunteerStatus;
    if (newStatus !== 'approved' && newStatus !== 'rejected') {
      throw new Error('Admin can only set volunteerStatus to approved or rejected');
    }
    if (targetUser.volunteerStatus !== 'pending') {
      throw new Error('Can only approve or reject pending applications');
    }
    allowedUpdates.volunteerStatus = newStatus;
  }

  if (Object.keys(allowedUpdates).length === 0) {
    throw new Error('No valid updates provided');
  }

  return adapterUpdateUser(numericTargetId, allowedUpdates);
};
/**
 * Get all users.
 * Admin access only.
 */
export const getAllUsers = async () => {
  const currentUser = await restoreSession();

  if (!currentUser) {
    throw new Error('Not authenticated');
  }

  if (currentUser.role !== 'admin') {
    throw new Error('Only administrators can view all users.');
  }

  return adapterGetAllUsers();
};