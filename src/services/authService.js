import {
  initializeUsers,
  register as adapterRegister,
  login as adapterLogin,
  logout as adapterLogout,
  restoreSession as adapterRestoreSession,
  updateUser as adapterUpdateUser,
  getUserById,
  getAllUsers as adapterGetAllUsers,
  adminCreateUser,
  adminUpdateUser,
  blockUser,
  unblockUser,
  deleteUser,
} from '../data/adapters/usersAdapter';
import {
  resetVolunteerMembership,
  submitVolunteerApplication,
} from './volunteersService';
import { hasPermission, PERMISSIONS } from '../utils/permissions';
import { createAccountManagementNotification } from './notificationsService';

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

  try {
    return await adapterLogin(email.trim().toLowerCase(), password);
  } catch (error) {
    if (error?.message === 'ACCOUNT_BLOCKED') {
      throw error;
    }
    throw error;
  }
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
export const applyVolunteer = async (applicationData) => {
  const currentUser = await restoreSession();

  if (!currentUser) {
    throw new Error('Not authenticated');
  }

  return submitVolunteerApplication(currentUser, applicationData);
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

  const protectedFields = [
    'role',
    'email',
    'passwordHash',
    'id',
    'createdAt',
    'isActive',
    'deletedAt',
  ];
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
    throw new Error(
      'Volunteer status can only be changed through the application review workflow',
    );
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

  if (!hasPermission(currentUser, PERMISSIONS.USERS_VIEW)) {
    throw new Error('You do not have permission to view users.');
  }

  return adapterGetAllUsers();
};

export const createManagedUser = async (userData) => {
  const currentUser = await restoreSession();
  if (!hasPermission(currentUser, PERMISSIONS.USERS_CREATE)) {
    throw new Error('You do not have permission to create users.');
  }
  const requestedRole = userData?.role ?? 'user';
  if (!['user', 'operations_manager'].includes(requestedRole)) {
    throw new Error('Only User and Operations Manager roles can be created.');
  }
  return adminCreateUser(userData);
};

export const updateManagedUser = async (targetId, updates) => {
  const currentUser = await restoreSession();
  if (!hasPermission(currentUser, PERMISSIONS.USERS_EDIT)) {
    throw new Error('You do not have permission to edit users.');
  }
  if (!updates || typeof updates !== 'object' || Array.isArray(updates)) {
    throw new Error('Invalid user updates.');
  }
  const numericTargetId = Number(targetId);
  const target = await getUserById(numericTargetId);
  if (!target) throw new Error('User not found');
  if (target.role === 'admin') {
    throw new Error('Super Admin accounts cannot be changed through User Management.');
  }
  if (
    Object.prototype.hasOwnProperty.call(updates, 'role') &&
    !['user', 'operations_manager'].includes(updates.role)
  ) {
    throw new Error('Only User and Operations Manager roles can be assigned.');
  }
  if (
    Object.prototype.hasOwnProperty.call(updates, 'role') &&
    !hasPermission(currentUser, PERMISSIONS.USERS_CHANGE_ROLE)
  ) {
    throw new Error('You do not have permission to change roles.');
  }

  const isSettingRejectedStatus = updates.volunteerStatus === 'rejected';
  const isRejectingVolunteer =
    isSettingRejectedStatus && target.volunteerStatus !== 'rejected';
  const { rejectionReason, ...userUpdates } = updates;
  let rollbackVolunteerRecords = null;
  if (isSettingRejectedStatus) {
    if (
      target.role !== 'user' ||
      (userUpdates.role && userUpdates.role !== 'user')
    ) {
      throw new Error('Rejecting volunteer membership cannot change the user role.');
    }
    if (
      isRejectingVolunteer &&
      (typeof rejectionReason !== 'string' || !rejectionReason.trim())
    ) {
      throw new Error('A rejection reason is required.');
    }
    rollbackVolunteerRecords = await resetVolunteerMembership(
      currentUser,
      numericTargetId,
      rejectionReason,
    );
  }

  try {
    const updatedUser = await adminUpdateUser(numericTargetId, userUpdates);
    if (!updatedUser) throw new Error('User not found');
    return updatedUser;
  } catch (updateError) {
    if (rollbackVolunteerRecords) {
      try {
        await rollbackVolunteerRecords();
      } catch (rollbackError) {
        throw new Error(
          `User update failed (${updateError.message}) and volunteer reset could not be rolled back: ${rollbackError.message}`,
          { cause: rollbackError },
        );
      }
    }
    throw updateError;
  }
};

export const blockManagedUser = async (targetId, blockData) => {
  const currentUser = await restoreSession();
  if (!hasPermission(currentUser, PERMISSIONS.USERS_BLOCK)) {
    throw new Error('You do not have permission to block users.');
  }
  const target = await getUserById(targetId);
  if (!target) throw new Error('User not found');
  if (target.role !== 'user') {
    throw new Error('Only regular user accounts can be temporarily blocked.');
  }
  if (Number(targetId) === currentUser.id) {
    throw new Error('You cannot block your own account.');
  }
  const durationHours = Number(blockData.durationHours);
  if (!Number.isFinite(durationHours) || durationHours < 1 || durationHours > 365 * 24) {
    throw new Error('Invalid blocking duration.');
  }
  const blockedUntil = new Date(Date.now() + durationHours * 60 * 60 * 1000);
  const blocked = await blockUser(targetId, {
    blockedUntil: blockedUntil.toISOString(),
    blockReason: blockData.blockReason,
    blockedBy: currentUser.id,
  });
  await createAccountManagementNotification({
    userId: targetId,
    type: 'account_blocked',
    reason: blockData.blockReason,
    blockedUntil: blockedUntil.toISOString(),
  });
  return blocked;
};

export const unblockManagedUser = async (targetId) => {
  const currentUser = await restoreSession();
  if (!hasPermission(currentUser, PERMISSIONS.USERS_BLOCK)) {
    throw new Error('You do not have permission to unblock users.');
  }
  const target = await getUserById(targetId);
  if (!target) throw new Error('User not found');
  if (target.role !== 'user') {
    throw new Error('Only regular user accounts can be unblocked here.');
  }
  const unblocked = await unblockUser(targetId);
  await createAccountManagementNotification({
    userId: targetId,
    type: 'account_unblocked',
  });
  return unblocked;
};

export const deleteManagedUser = async (targetId) => {
  const currentUser = await restoreSession();
  if (!hasPermission(currentUser, PERMISSIONS.USERS_DELETE)) {
    throw new Error('You do not have permission to delete users.');
  }
  const numericTargetId = Number(targetId);
  if (numericTargetId === currentUser.id) {
    throw new Error('You cannot delete your own account.');
  }
  const target = await getUserById(numericTargetId);
  if (!target) throw new Error('User not found');
  if (target.role === 'admin') {
    throw new Error('Super Admin accounts cannot be deleted through User Management.');
  }
  return deleteUser(numericTargetId);
};