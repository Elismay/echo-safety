import {
  applyVolunteerRecordChanges,
  deleteVolunteerRecords,
  getVolunteerRecords,
  initializeVolunteerData,
  upsertVolunteerRecords,
} from '../data/adapters/volunteersAdapter';
import {
  getAllUsers as adapterGetAllUsers,
  getUserById,
  updateUser as adapterUpdateUser,
} from '../data/adapters/usersAdapter';
import {
  deletePrivateEvidence,
  getPrivateEvidence,
  savePrivateEvidence,
} from '../data/adapters/privateEvidenceAdapter';

const APPLICATION_STATUSES = ['pending', 'approved', 'rejected'];
const VERIFICATION_STATUSES = ['unverified', 'pending', 'verified', 'rejected'];
const AVAILABILITY_STATUSES = ['available', 'busy', 'unavailable'];
const PROFILE_TEXT_FIELDS = [
  'description',
  'experience',
];
const PROFILE_LIST_FIELDS = [
  'skills',
  'operatingAreas',
  'assistanceTypes',
  'languages',
  'equipment',
];
const ACTIVE_ASSIGNMENT_STATUSES = [
  'assigned',
  'accepted',
  'in_progress',
  'completion_pending',
  'needs_review',
];
const ACTIVE_OFFER_STATUSES = [
  'pending',
  'accepted',
  'completion_pending',
  'needs_review',
];

const createId = () =>
  globalThis.crypto?.randomUUID?.() ??
  `${Date.now()}-${Math.random().toString(36).slice(2)}`;

const normalizeUserId = (id) => {
  const numericId = Number(id);
  if (!Number.isInteger(numericId)) throw new Error('Invalid user ID');
  return numericId;
};

const requireActor = async (currentUser) => {
  if (!currentUser || currentUser.id == null) {
    throw new Error('Authentication is required for volunteer operations');
  }
  const actor = await getUserById(normalizeUserId(currentUser.id));
  if (!actor || actor.isActive === false || actor.deletedAt) {
    throw new Error('This account is inactive and cannot perform volunteer operations');
  }
  if (!['user', 'admin', 'operations_manager'].includes(actor.role)) {
    throw new Error('This account cannot perform volunteer operations');
  }
  return actor;
};

const requireAdmin = async (currentUser) => {
  const actor = await requireActor(currentUser);
  if (!['admin', 'operations_manager'].includes(actor.role)) {
    throw new Error('Only authorized administrators can perform this action');
  }
  return actor;
};

const requireRegularUser = async (currentUser) => {
  const actor = await requireActor(currentUser);
  if (actor.role !== 'user') {
    throw new Error('Administrators cannot perform volunteer actions');
  }
  return actor;
};

const requireApprovedVolunteer = async (currentUser) => {
  const actor = await requireRegularUser(currentUser);
  if (actor.volunteerStatus !== 'approved') {
    throw new Error('Only approved volunteers can perform this action');
  }
  return actor;
};

const normalizeList = (value, label, maxItems = 30) => {
  if (!Array.isArray(value)) {
    throw new Error(`${label} must be a list`);
  }
  if (value.length > maxItems) {
    throw new Error(`${label} cannot contain more than ${maxItems} items`);
  }

  const values = value.map((item) => {
    if (typeof item !== 'string' || !item.trim()) {
      throw new Error(`${label} entries must be non-empty text`);
    }
    return item.trim().slice(0, 120);
  });
  const seen = new Set();
  return values.filter((item) => {
    const key = item.toLocaleLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

const normalizeProfileSnapshot = (data) => {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Application information is required');
  }

  const snapshot = {};
  for (const field of PROFILE_TEXT_FIELDS) {
    const value = data[field] ?? '';
    if (typeof value !== 'string' || value.length > 2000) {
      throw new Error(`${field} must be text with at most 2000 characters`);
    }
    snapshot[field] = value.trim();
  }
  for (const field of PROFILE_LIST_FIELDS) {
    snapshot[field] = normalizeList(data[field] ?? [], field);
  }

  if (snapshot.skills.length === 0) {
    throw new Error('Select at least one skill');
  }
  if (snapshot.assistanceTypes.length === 0) {
    throw new Error('Select at least one assistance type');
  }
  if (snapshot.operatingAreas.length === 0) {
    throw new Error('Add at least one operating area');
  }

  return snapshot;
};

const defaultProfile = (userId, snapshot = {}) => {
  const now = new Date().toISOString();
  return {
    id: `profile-${userId}`,
    userId,
    description: snapshot.description ?? '',
    skills: snapshot.skills ?? [],
    operatingAreas: snapshot.operatingAreas ?? [],
    assistanceTypes: snapshot.assistanceTypes ?? [],
    languages: snapshot.languages ?? [],
    experience: snapshot.experience ?? '',
    equipment: snapshot.equipment ?? [],
    availability: 'unavailable',
    suspension: {
      isSuspended: false,
      reason: null,
      until: null,
      updatedAt: null,
      updatedBy: null,
    },
    verification: {
      identityStatus: 'unverified',
      experienceStatus: 'unverified',
      certificates: snapshot.certificates ?? [],
      evidenceIds: snapshot.evidenceIds ?? [],
      notes: '',
      updatedAt: null,
      updatedBy: null,
    },
    createdAt: now,
    updatedAt: now,
  };
};

const findProfile = async (userId) => {
  const profiles = await getVolunteerRecords('profiles');
  return profiles.find((profile) => Number(profile.userId) === userId) ?? null;
};

export const initializeVolunteerManagement = async () => {
  const users = await adapterGetAllUsers();
  await initializeVolunteerData(users);
};

export const getVolunteerWorkspace = async (currentUser) => {
  const actor = await requireActor(currentUser);
  const [
    applications,
    profiles,
    teams,
    offers,
    assignments,
    completions,
    incidentReviews,
    incidentEvents,
  ] = await Promise.all([
    getVolunteerRecords('applications'),
    getVolunteerRecords('profiles'),
    getVolunteerRecords('teams'),
    getVolunteerRecords('offers'),
    getVolunteerRecords('assignments'),
    getVolunteerRecords('completions'),
    getVolunteerRecords('incidentReviews'),
    getVolunteerRecords('incidentEvents'),
  ]);

  if (['admin', 'operations_manager'].includes(actor.role)) {
    const users = (await adapterGetAllUsers()).filter(
      (item) => item.role === 'user',
    );
    const activeAssignments = assignments.filter((assignment) =>
      ACTIVE_ASSIGNMENT_STATUSES.includes(assignment.status),
    );
    return {
      applications,
      profiles: profiles.map((profile) => ({
        ...profile,
        isCurrentlySuspended: isVolunteerSuspended(profile),
        effectiveAvailability:
          activeAssignments.some(
            (assignment) =>
              Number(assignment.volunteerId) === Number(profile.userId),
          )
            ? 'busy'
            : profile.availability,
      })),
      teams,
      offers,
      assignments,
      completions,
      incidentReviews,
      incidentEvents,
      users,
    };
  }

  const userId = Number(actor.id);
  const ownedOfferIds = new Set(
    offers
      .filter((offer) => Number(offer.volunteerId) === userId)
      .map((offer) => offer.id),
  );
  const userAssignments = assignments.filter(
    (assignment) => Number(assignment.volunteerId) === userId,
  );
  const ownedAssignmentIds = new Set(userAssignments.map((item) => item.id));
  return {
    applications: applications.filter(
      (application) => Number(application.userId) === userId,
    ),
    profiles: profiles
      .filter((profile) => Number(profile.userId) === userId)
      .map((profile) => ({
        ...profile,
        isCurrentlySuspended: isVolunteerSuspended(profile),
        effectiveAvailability: userAssignments.some((assignment) =>
          ACTIVE_ASSIGNMENT_STATUSES.includes(assignment.status),
        )
          ? 'busy'
          : profile.availability,
      })),
    teams: teams.filter((team) =>
      team.volunteerIds?.some(
        (volunteerId) => Number(volunteerId) === userId,
      ),
    ),
    offers: offers.filter((offer) => Number(offer.volunteerId) === userId),
    assignments: assignments.filter(
      (assignment) => Number(assignment.volunteerId) === userId,
    ),
    completions: completions.filter(
      (completion) => Number(completion.volunteerId) === userId,
    ),
    incidentReviews: [],
    incidentEvents: incidentEvents.filter(
      (event) =>
        Number(event.volunteerId) === userId ||
        ownedOfferIds.has(event.offerId) ||
        ownedAssignmentIds.has(event.assignmentId),
    ),
    users: [],
  };
};

export const resetVolunteerMembership = async (
  currentUser,
  volunteerId,
  rejectionReason,
) => {
  const admin = await requireAdmin(currentUser);
  const userId = normalizeUserId(volunteerId);
  const requestedReason =
    typeof rejectionReason === 'string' ? rejectionReason.trim() : '';

  const [applications, profiles, teams, assignments, offers, completions] =
    await Promise.all([
      getVolunteerRecords('applications'),
      getVolunteerRecords('profiles'),
      getVolunteerRecords('teams'),
      getVolunteerRecords('assignments'),
      getVolunteerRecords('offers'),
      getVolunteerRecords('completions'),
    ]);
  const target = await getUserById(userId);
  if (!target || target.role !== 'user') {
    throw new Error('Only regular user accounts can have volunteer membership reset');
  }
  const previousRejectionReason = applications
    .filter(
      (application) =>
        Number(application.userId) === userId &&
        typeof application.rejectionReason === 'string' &&
        application.rejectionReason.trim() &&
        typeof application.status === 'string' &&
        application.status.trim().toLowerCase() === 'rejected',
    )
    .sort(
      (first, second) =>
        new Date(second.reviewedAt ?? second.submittedAt ?? 0).getTime() -
        new Date(first.reviewedAt ?? first.submittedAt ?? 0).getTime(),
    )[0]?.rejectionReason.trim();
  const reason = requestedReason || previousRejectionReason || '';
  if (reason.length > 1000) {
    throw new Error('Rejection reason must be at most 1000 characters');
  }
  if (!reason && target.volunteerStatus !== 'rejected') {
    throw new Error('Rejection reason is required');
  }
  const now = new Date().toISOString();
  const changedApplications = applications
    .filter(
      (application) =>
        Number(application.userId) === userId &&
        ['pending', 'approved'].includes(
          typeof application.status === 'string'
            ? application.status.trim().toLowerCase()
            : '',
        ),
    )
    .map((application) => ({
      ...application,
      status: 'rejected',
      rejectionReason: reason || application.rejectionReason || null,
      reviewedAt: now,
      reviewedBy: Number(admin.id),
    }));
  const changedProfiles = profiles
    .filter((profile) => Number(profile.userId) === userId)
    .filter((profile) => profile.availability !== 'unavailable')
    .map((profile) => ({
      ...profile,
      availability: 'unavailable',
      updatedAt: now,
    }));
  const changedTeams = teams
    .filter((team) =>
      (Array.isArray(team.volunteerIds) ? team.volunteerIds : []).some(
        (memberId) => Number(memberId) === userId,
      ),
    )
    .map((team) => ({
      ...team,
      volunteerIds: team.volunteerIds.filter(
        (memberId) => Number(memberId) !== userId,
      ),
      updatedAt: now,
    }));
  const activeAssignmentIds = new Set(
    assignments
      .filter(
        (assignment) =>
          Number(assignment.volunteerId) === userId &&
          ACTIVE_ASSIGNMENT_STATUSES.includes(assignment.status),
      )
      .map((assignment) => assignment.id),
  );
  const changedAssignments = assignments
    .filter((assignment) => Number(assignment.volunteerId) === userId)
    .flatMap((assignment) => {
      const shouldCancel = ACTIVE_ASSIGNMENT_STATUSES.includes(
        assignment.status,
      );
      const hasTeam = assignment.teamId != null;
      if (!shouldCancel && !hasTeam) return [];

      const team = teams.find(
        (item) => String(item.id) === String(assignment.teamId),
      );
      return [{
        ...assignment,
        ...(hasTeam && {
          teamId: null,
          teamSnapshot:
            assignment.teamSnapshot ??
            (team
              ? {
                  id: team.id,
                  name: team.name,
                  specialization: team.specialization ?? '',
                }
              : undefined),
          teamMembershipRevokedAt: now,
        }),
        ...(shouldCancel && {
          status: 'cancelled',
          cancelledAt: now,
          cancelledBy: Number(admin.id),
          cancellationReason: reason,
          updatedAt: now,
        }),
      }];
    });
  const cancelledAssignmentIds = new Set(
    changedAssignments
      .filter((assignment) => activeAssignmentIds.has(assignment.id))
      .map((assignment) => assignment.id),
  );
  const changedOffers = offers
    .filter(
      (offer) =>
        Number(offer.volunteerId) === userId &&
        ACTIVE_OFFER_STATUSES.includes(offer.status),
    )
    .map((offer) => ({
      ...offer,
      status: 'cancelled',
      cancellationReason: reason,
      cancelledAt: now,
      cancelledBy: Number(admin.id),
      updatedAt: now,
    }));
  const changedCompletions = completions
    .filter(
      (completion) =>
        cancelledAssignmentIds.has(completion.assignmentId) &&
        completion.reviewStatus === 'pending',
    )
    .map((completion) => ({
      ...completion,
      reviewStatus: 'cancelled',
      reviewedAt: now,
      reviewedBy: Number(admin.id),
      requestReason: reason,
    }));

  const previousRecords = {
    ...(changedApplications.length && {
      applications: applications.filter((application) =>
        changedApplications.some((item) => item.id === application.id),
      ),
    }),
    ...(changedProfiles.length && {
      profiles: profiles.filter((profile) =>
        changedProfiles.some((item) => item.id === profile.id),
      ),
    }),
    ...(changedTeams.length && {
      teams: teams.filter((team) =>
        changedTeams.some((item) => item.id === team.id),
      ),
    }),
    ...(changedAssignments.length && {
      assignments: assignments.filter((assignment) =>
        changedAssignments.some((item) => item.id === assignment.id),
      ),
    }),
    ...(changedOffers.length && {
      offers: offers.filter((offer) =>
        changedOffers.some((item) => item.id === offer.id),
      ),
    }),
    ...(changedCompletions.length && {
      completions: completions.filter((completion) =>
        changedCompletions.some((item) => item.id === completion.id),
      ),
    }),
  };
  const changedRecords = {
    ...(changedApplications.length && { applications: changedApplications }),
    ...(changedProfiles.length && { profiles: changedProfiles }),
    ...(changedTeams.length && { teams: changedTeams }),
    ...(changedAssignments.length && { assignments: changedAssignments }),
    ...(changedOffers.length && { offers: changedOffers }),
    ...(changedCompletions.length && { completions: changedCompletions }),
  };

  if (Object.keys(changedRecords).length > 0) {
    await applyVolunteerRecordChanges({
      upsert: changedRecords,
    });
  }

  return async () => {
    if (Object.keys(previousRecords).length > 0) {
      await upsertVolunteerRecords(previousRecords);
    }
  };
};

export const submitVolunteerApplication = async (currentUser, data) => {
  const actor = await requireRegularUser(currentUser);
  const userId = Number(actor.id);
  const status = actor.volunteerStatus ?? null;
  if (status !== null && status !== 'rejected') {
    throw new Error('A pending or approved volunteer application already exists');
  }

  const applications = await getVolunteerRecords('applications');
  const hasPending = applications.some(
    (application) =>
      Number(application.userId) === userId &&
      application.status === 'pending',
  );
  if (hasPending) {
    throw new Error('A pending volunteer application already exists');
  }

  const profileSnapshot = normalizeProfileSnapshot(data);
  const application = {
    id: createId(),
    userId,
    status: 'pending',
    submittedAt: new Date().toISOString(),
    reviewedAt: null,
    reviewedBy: null,
    rejectionReason: null,
    profileSnapshot,
    evidenceIds: [],
  };

  await upsertVolunteerRecords({ applications: [application] });
  try {
    const updatedUser = await adapterUpdateUser(userId, {
      volunteerStatus: 'pending',
    });
    if (!updatedUser) throw new Error('Applicant account no longer exists');
    return { application, user: updatedUser };
  } catch (error) {
    await deleteVolunteerRecords('applications', [application.id]);
    throw error;
  }
};

export const reviewVolunteerApplication = async (
  currentUser,
  applicationId,
  decision,
  rejectionReason = '',
) => {
  const admin = await requireAdmin(currentUser);
  if (!['approved', 'rejected'].includes(decision)) {
    throw new Error('Application decision must be approved or rejected');
  }

  const applications = await getVolunteerRecords('applications');
  const application = applications.find((item) => item.id === applicationId);
  if (!application) throw new Error('Volunteer application not found');
  if (application.status !== 'pending') {
    throw new Error('Only pending applications can be reviewed');
  }

  const applicantId = normalizeUserId(application.userId);
  const applicant = await getUserById(applicantId);
  if (
    !applicant ||
    applicant.role !== 'user' ||
    applicant.isActive === false ||
    applicant.deletedAt
  ) {
    throw new Error('Applicant account is unavailable');
  }
  if (applicant.volunteerStatus !== 'pending') {
    throw new Error('Applicant status does not match the pending application');
  }

  const reason = typeof rejectionReason === 'string'
    ? rejectionReason.trim()
    : '';
  if (decision === 'rejected' && !reason) {
    throw new Error('A rejection reason is required');
  }

  const reviewedAt = new Date().toISOString();
  const reviewedApplication = {
    ...application,
    status: decision,
    reviewedAt,
    reviewedBy: Number(admin.id),
    rejectionReason: decision === 'rejected' ? reason : null,
  };
  const profile = await findProfile(applicantId);
  const nextProfile =
    decision === 'approved'
      ? {
          ...(profile ??
            defaultProfile(applicantId, {
              ...(application.profileSnapshot ?? {}),
              evidenceIds: application.evidenceIds ?? [],
            })),
          ...(application.profileSnapshot ?? {}),
          userId: applicantId,
          availability: 'unavailable',
          updatedAt: reviewedAt,
        }
      : null;

  await upsertVolunteerRecords({
    applications: [reviewedApplication],
    ...(nextProfile ? { profiles: [nextProfile] } : {}),
  });

  try {
    const updatedUser = await adapterUpdateUser(applicantId, {
      volunteerStatus: decision,
    });
    if (!updatedUser) throw new Error('Applicant account no longer exists');
    return { application: reviewedApplication, user: updatedUser, profile: nextProfile ?? profile };
  } catch (error) {
    await upsertVolunteerRecords({ applications: [application] });
    if (nextProfile) {
      if (profile) {
        await upsertVolunteerRecords({ profiles: [profile] });
      } else {
        await deleteVolunteerRecords('profiles', [nextProfile.id]);
      }
    }
    throw error;
  }
};

export const updateVolunteerProfile = async (currentUser, updates) => {
  const actor = await requireApprovedVolunteer(currentUser);
  if (!updates || typeof updates !== 'object' || Array.isArray(updates)) {
    throw new Error('Invalid profile updates');
  }
  const allowedFields = [...PROFILE_TEXT_FIELDS, ...PROFILE_LIST_FIELDS];
  const invalidField = Object.keys(updates).find(
    (field) => !allowedFields.includes(field),
  );
  if (invalidField) {
    throw new Error(`Volunteers cannot modify profile field "${invalidField}"`);
  }
  if (Object.keys(updates).length === 0) {
    throw new Error('No profile changes were provided');
  }

  const profile = await findProfile(Number(actor.id));
  if (!profile) throw new Error('Volunteer profile not found');
  const normalized = {};
  for (const field of Object.keys(updates)) {
    if (PROFILE_TEXT_FIELDS.includes(field)) {
      if (typeof updates[field] !== 'string' || updates[field].length > 2000) {
        throw new Error(`${field} must be text with at most 2000 characters`);
      }
      normalized[field] = updates[field].trim();
    } else {
      normalized[field] = normalizeList(updates[field], field);
    }
  }

  const updatedProfile = {
    ...profile,
    ...normalized,
    updatedAt: new Date().toISOString(),
  };
  await upsertVolunteerRecords({ profiles: [updatedProfile] });
  return updatedProfile;
};

export const updateVolunteerAvailability = async (currentUser, availability) => {
  const actor = await requireApprovedVolunteer(currentUser);
  if (!AVAILABILITY_STATUSES.includes(availability)) {
    throw new Error('Invalid volunteer availability');
  }

  const profile = await findProfile(Number(actor.id));
  if (!profile) throw new Error('Volunteer profile not found');
  if (isVolunteerSuspended(profile) && availability === 'available') {
    throw new Error('A suspended volunteer cannot mark themselves available');
  }

  const updatedProfile = {
    ...profile,
    availability,
    updatedAt: new Date().toISOString(),
  };
  await upsertVolunteerRecords({ profiles: [updatedProfile] });
  return updatedProfile;
};

export const setVolunteerSuspension = async (
  currentUser,
  volunteerId,
  isSuspended,
  reason,
  until = null,
) => {
  const admin = await requireAdmin(currentUser);
  const userId = normalizeUserId(volunteerId);
  const target = await getUserById(userId);
  if (!target || target.role !== 'user' || target.volunteerStatus !== 'approved') {
    throw new Error('Only approved volunteer accounts can be suspended');
  }
  if (target.isActive === false || target.deletedAt) {
    throw new Error('Inactive accounts cannot be suspended for assignments');
  }
  if (typeof isSuspended !== 'boolean') {
    throw new Error('Suspension state must be true or false');
  }
  if (typeof reason !== 'string' || !reason.trim()) {
    throw new Error('A reason is required to change suspension status');
  }
  if (
    until !== null &&
    (typeof until !== 'string' || Number.isNaN(new Date(until).getTime()))
  ) {
    throw new Error('Invalid suspension end date');
  }
  if (isSuspended && until && new Date(until).getTime() <= Date.now()) {
    throw new Error('Suspension end date must be in the future');
  }

  const profile = await findProfile(userId);
  if (!profile) throw new Error('Volunteer profile not found');
  const updatedProfile = {
    ...profile,
    suspension: {
      isSuspended,
      reason: reason.trim(),
      until: isSuspended ? until : null,
      updatedAt: new Date().toISOString(),
      updatedBy: Number(admin.id),
    },
    updatedAt: new Date().toISOString(),
  };
  await upsertVolunteerRecords({ profiles: [updatedProfile] });
  return updatedProfile;
};

export const updateVolunteerVerification = async (
  currentUser,
  volunteerId,
  updates,
) => {
  const admin = await requireAdmin(currentUser);
  const userId = normalizeUserId(volunteerId);
  const target = await getUserById(userId);
  if (
    !target ||
    target.role !== 'user' ||
    target.volunteerStatus !== 'approved'
  ) {
    throw new Error('Approved volunteer account not found');
  }
  if (!updates || typeof updates !== 'object' || Array.isArray(updates)) {
    throw new Error('Invalid verification update');
  }

  const allowedFields = [
    'identityStatus',
    'experienceStatus',
    'certificates',
    'notes',
  ];
  const invalidField = Object.keys(updates).find(
    (field) => !allowedFields.includes(field),
  );
  if (invalidField) throw new Error(`Invalid verification field "${invalidField}"`);

  for (const field of ['identityStatus', 'experienceStatus']) {
    if (
      Object.prototype.hasOwnProperty.call(updates, field) &&
      !VERIFICATION_STATUSES.includes(updates[field])
    ) {
      throw new Error(`Invalid ${field}`);
    }
  }
  const normalized = { ...updates };
  if (Object.prototype.hasOwnProperty.call(updates, 'certificates')) {
    normalized.certificates = normalizeList(updates.certificates, 'certificates');
  }
  if (Object.prototype.hasOwnProperty.call(updates, 'notes')) {
    if (typeof updates.notes !== 'string' || updates.notes.length > 2000) {
      throw new Error('Verification notes must be text with at most 2000 characters');
    }
    normalized.notes = updates.notes.trim();
  }

  const profile = await findProfile(userId);
  if (!profile) throw new Error('Volunteer profile not found');
  const updatedProfile = {
    ...profile,
    verification: {
      ...profile.verification,
      ...normalized,
      updatedAt: new Date().toISOString(),
      updatedBy: Number(admin.id),
    },
    updatedAt: new Date().toISOString(),
  };
  await upsertVolunteerRecords({ profiles: [updatedProfile] });
  return updatedProfile;
};

export const uploadVolunteerEvidence = async (
  currentUser,
  blob,
  category,
  filename,
) => {
  const actor = await requireRegularUser(currentUser);
  if (!['identity', 'experience', 'certificate'].includes(category)) {
    throw new Error('Invalid verification evidence category');
  }
  if (
    typeof Blob === 'undefined' ||
    !(blob instanceof Blob) ||
    !['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(blob.type)
  ) {
    throw new Error('Evidence must be a JPG, PNG, WebP, or PDF file');
  }
  if (blob.size > 10 * 1024 * 1024) {
    throw new Error('Evidence files must be 10 MB or smaller');
  }
  const userId = Number(actor.id);
  const pendingApplication =
    actor.volunteerStatus === 'approved'
      ? null
      : (await getVolunteerRecords('applications'))
          .filter((item) => Number(item.userId) === userId && item.status === 'pending')
          .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())[0];
  const status =
    actor.volunteerStatus === 'approved'
      ? 'approved'
      : pendingApplication
        ? 'pending'
        : null;
  if (!status) {
    throw new Error('Submit a volunteer application before uploading evidence');
  }

  const record = await savePrivateEvidence(blob, {
    ownerId: userId,
    category,
    filename,
  });
  try {
    if (status === 'pending') {
      const updatedApplication = {
        ...pendingApplication,
        evidenceIds: [...new Set([...(pendingApplication.evidenceIds ?? []), record.id])],
      };
      await upsertVolunteerRecords({ applications: [updatedApplication] });
    } else {
      const profile = await findProfile(userId);
      if (!profile) throw new Error('Volunteer profile not found');
      const verification = {
        ...profile.verification,
        evidenceIds: [...new Set([...(profile.verification?.evidenceIds ?? []), record.id])],
        ...(category === 'identity' && profile.verification?.identityStatus === 'unverified'
          ? { identityStatus: 'pending' }
          : {}),
        ...(category === 'experience' && profile.verification?.experienceStatus === 'unverified'
          ? { experienceStatus: 'pending' }
          : {}),
        updatedAt: new Date().toISOString(),
      };
      await upsertVolunteerRecords({
        profiles: [{ ...profile, verification, updatedAt: new Date().toISOString() }],
      });
    }
    return record;
  } catch (error) {
    await deletePrivateEvidence(record.id);
    throw error;
  }
};

export const getAuthorizedVolunteerEvidence = async (currentUser, evidenceId) => {
  const actor = await requireActor(currentUser);
  const record = await getPrivateEvidence(evidenceId);
  if (!record) return null;
  if (!['admin', 'operations_manager'].includes(actor.role) && Number(actor.id) !== Number(record.ownerId)) {
    throw new Error('You are not authorized to view this private evidence');
  }
  return record;
};

export const getVolunteerMetrics = async (currentUser) => {
  await requireAdmin(currentUser);
  const [users, profiles, assignments, applications, offers, completions] =
    await Promise.all([
    adapterGetAllUsers(),
    getVolunteerRecords('profiles'),
    getVolunteerRecords('assignments'),
    getVolunteerRecords('applications'),
    getVolunteerRecords('offers'),
    getVolunteerRecords('completions'),
  ]);
  const activeUsers = users.filter(
    (item) => item.role === 'user' && item.isActive !== false && !item.deletedAt,
  );
  const approved = activeUsers.filter((item) => item.volunteerStatus === 'approved');
  const profileByUser = new Map(
    profiles.map((profile) => [Number(profile.userId), profile]),
  );
  const activeAssignments = assignments.filter((assignment) =>
    ACTIVE_ASSIGNMENT_STATUSES.includes(assignment.status),
  );
  const suspended = approved.filter((item) =>
    isVolunteerSuspended(profileByUser.get(Number(item.id))),
  );
  const available = approved.filter((item) => {
    const profile = profileByUser.get(Number(item.id));
    return (
      profile?.availability === 'available' &&
      !isVolunteerSuspended(profile) &&
      !activeAssignments.some(
        (assignment) => Number(assignment.volunteerId) === Number(item.id),
      )
    );
  });
  const busy = approved.filter((item) => {
    const profile = profileByUser.get(Number(item.id));
    return (
      !isVolunteerSuspended(profile) &&
      (profile?.availability === 'busy' ||
        activeAssignments.some(
          (assignment) => Number(assignment.volunteerId) === Number(item.id),
        ))
    );
  });
  const unavailable = approved.filter((item) => {
    const profile = profileByUser.get(Number(item.id));
    const hasActiveAssignment = activeAssignments.some(
      (assignment) => Number(assignment.volunteerId) === Number(item.id),
    );
    return (
      !isVolunteerSuspended(profile) &&
      !hasActiveAssignment &&
      profile?.availability !== 'available' &&
      profile?.availability !== 'busy'
    );
  });
  const completedAssignments = assignments.filter(
    (assignment) => assignment.status === 'completed',
  ).length;
  const pendingAssignments = assignments.filter((assignment) =>
    ACTIVE_ASSIGNMENT_STATUSES.includes(assignment.status),
  ).length;
  const cancelledAssignments = assignments.filter(
    (assignment) => assignment.status === 'cancelled',
  ).length;
  const eligibleAssignments =
    completedAssignments + pendingAssignments;
  const lastActivity = new Map();
  const activityRecords = [
    ...profiles.map((item) => ({
      userId: item.userId,
      at: item.updatedAt ?? item.createdAt,
    })),
    ...applications.map((item) => ({
      userId: item.userId,
      at: item.reviewedAt ?? item.submittedAt,
    })),
    ...offers.map((item) => ({
      userId: item.volunteerId,
      at: item.reviewedAt ?? item.createdAt,
    })),
    ...assignments.map((item) => ({
      userId: item.volunteerId,
      at: item.updatedAt ?? item.createdAt,
    })),
    ...completions.map((item) => ({
      userId: item.volunteerId,
      at: item.reviewedAt ?? item.createdAt,
    })),
  ];
  for (const activity of activityRecords) {
    if (!activity.at) continue;
    const userId = Number(activity.userId);
    const current = lastActivity.get(userId);
    if (!current || new Date(activity.at).getTime() > new Date(current).getTime()) {
      lastActivity.set(userId, activity.at);
    }
  }

  return {
    approvedVolunteers: approved.length,
    availableVolunteers: available.length,
    busyVolunteers: busy.length,
    unavailableVolunteers: unavailable.length,
    suspendedVolunteers: suspended.length,
    totalAssignments: assignments.length,
    completedAssignments,
    pendingAssignments,
    cancelledAssignments,
    completionRate: eligibleAssignments
      ? completedAssignments / eligibleAssignments
      : 0,
    lastActivityByVolunteer: approved.map((volunteer) => ({
      userId: Number(volunteer.id),
      lastActivity: lastActivity.get(Number(volunteer.id)) ?? null,
    })),
  };
};

export const getVolunteerActivity = async (
  currentUser,
  volunteerId,
) => {
  const actor = await requireActor(currentUser);
  const userId = normalizeUserId(volunteerId);
  if (!['admin', 'operations_manager'].includes(actor.role) && Number(actor.id) !== userId) {
    throw new Error('You are not authorized to view this volunteer history');
  }
  const target = await getUserById(userId);
  if (!target || target.role !== 'user') {
    throw new Error('Volunteer account not found');
  }

  const [applications, offers, assignments, completions] = await Promise.all([
    getVolunteerRecords('applications'),
    getVolunteerRecords('offers'),
    getVolunteerRecords('assignments'),
    getVolunteerRecords('completions'),
  ]);
  const profile = await findProfile(userId);
  const events = [
    ...(profile?.updatedAt
      ? [{
          id: `profile:${userId}`,
          kind: 'profile',
          label: 'Volunteer profile or availability updated',
          status: target.volunteerStatus,
          createdAt: profile.updatedAt,
        }]
      : []),
    ...applications
      .filter((item) => Number(item.userId) === userId && item.submittedAt)
      .map((item) => ({
        id: `application:${item.id}`,
        kind: 'application',
        label: `Volunteer application ${item.status}`,
        status: item.status,
        createdAt: item.reviewedAt ?? item.submittedAt,
      })),
    ...offers
      .filter((item) => Number(item.volunteerId) === userId)
      .map((item) => ({
        id: `offer:${item.id}`,
        kind: 'offer',
        label: item.incidentSnapshot?.title ?? 'Incident assistance offer',
        status: item.status,
        createdAt: item.reviewedAt ?? item.createdAt,
      })),
    ...assignments
      .filter((item) => Number(item.volunteerId) === userId)
      .map((item) => ({
        id: `assignment:${item.id}`,
        kind: 'assignment',
        label: item.task || item.incidentSnapshot?.title || 'Assignment',
        status: item.status,
        createdAt: item.updatedAt ?? item.createdAt,
      })),
    ...completions
      .filter((item) => Number(item.volunteerId) === userId)
      .map((item) => ({
        id: `completion:${item.id}`,
        kind: 'completion',
        label: 'Assignment completion report',
        status: item.reviewStatus,
        createdAt: item.reviewedAt ?? item.createdAt,
      })),
  ]
    .filter((event) => event.createdAt)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return {
    volunteer: target,
    events,
    lastActivity: events[0]?.createdAt ?? null,
  };
};

export const isVolunteerSuspended = (profile) =>
  Boolean(
    profile?.suspension?.isSuspended &&
      (!profile.suspension.until ||
        new Date(profile.suspension.until).getTime() > Date.now()),
  );

export const isVolunteerAvailability = (value) =>
  AVAILABILITY_STATUSES.includes(value);

export const isVolunteerApplicationStatus = (value) =>
  APPLICATION_STATUSES.includes(value);
