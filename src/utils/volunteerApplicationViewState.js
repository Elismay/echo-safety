const VOLUNTEER_STATUSES = new Set(['pending', 'approved', 'rejected']);

export const normalizeVolunteerStatus = (status) => {
  if (typeof status !== 'string') return null;
  const normalized = status.trim().toLowerCase();
  return VOLUNTEER_STATUSES.has(normalized) ? normalized : null;
};

export const resolveVolunteerStatus = (userStatus, applicationStatus) => {
  const normalizedUserStatus = normalizeVolunteerStatus(userStatus);
  const normalizedApplicationStatus =
    normalizeVolunteerStatus(applicationStatus);

  if (normalizedUserStatus === 'rejected') return 'rejected';
  return normalizedApplicationStatus ?? normalizedUserStatus;
};

export const getVolunteerApplicationViewState = (
  userStatus,
  applicationStatus,
) => {
  const status = resolveVolunteerStatus(userStatus, applicationStatus);

  return {
    status,
    isApproved: status === 'approved',
    isPending: status === 'pending',
    isRejected: status === 'rejected',
    showApplicationWizard: status === null || status === 'rejected',
  };
};
