export const PERMISSIONS = Object.freeze({
  USERS_VIEW: 'users.view',
  USERS_CREATE: 'users.create',
  USERS_EDIT: 'users.edit',
  USERS_DELETE: 'users.delete',
  USERS_BLOCK: 'users.block',
  USERS_CHANGE_ROLE: 'users.changeRole',
  INCIDENTS_VIEW: 'incidents.view',
  INCIDENTS_MANAGE: 'incidents.manage',
  VOLUNTEERS_VIEW: 'volunteers.view',
  VOLUNTEERS_MANAGE: 'volunteers.manage',
});

const ROLE_PERMISSIONS = Object.freeze({
  user: new Set([
    'profile.edit',
    'incidents.create',
    'volunteers.apply',
  ]),
  operations_manager: new Set([
    PERMISSIONS.INCIDENTS_VIEW,
    PERMISSIONS.INCIDENTS_MANAGE,
    PERMISSIONS.VOLUNTEERS_VIEW,
    PERMISSIONS.VOLUNTEERS_MANAGE,
  ]),
  admin: new Set([
    PERMISSIONS.USERS_VIEW,
    PERMISSIONS.USERS_CREATE,
    PERMISSIONS.USERS_EDIT,
    PERMISSIONS.USERS_DELETE,
    PERMISSIONS.USERS_BLOCK,
    PERMISSIONS.USERS_CHANGE_ROLE,
    PERMISSIONS.INCIDENTS_VIEW,
    PERMISSIONS.INCIDENTS_MANAGE,
    PERMISSIONS.VOLUNTEERS_VIEW,
    PERMISSIONS.VOLUNTEERS_MANAGE,
  ]),
});

export const normalizeRole = (role) =>
  role === 'mini_admin'
    ? 'operations_manager'
    : role === 'admin' || role === 'operations_manager' || role === 'user'
      ? role
      : 'user';

export const hasPermission = (user, permission) => {
  if (!user || user.deletedAt || user.isActive === false) return false;
  return ROLE_PERMISSIONS[normalizeRole(user.role)]?.has(permission) ?? false;
};

export const isApprovedVolunteer = (user) =>
  Boolean(
    user &&
      user.role === 'user' &&
      typeof user.volunteerStatus === 'string' &&
      user.volunteerStatus.trim().toLowerCase() === 'approved' &&
      user.isActive !== false &&
      !user.deletedAt,
  );

export const canAccessVolunteerWorkspace = (user) =>
  isApprovedVolunteer(user) ||
  hasPermission(user, PERMISSIONS.VOLUNTEERS_VIEW);

export const canManageVolunteer = (user) =>
  hasPermission(user, PERMISSIONS.VOLUNTEERS_MANAGE);

