import {
  applyVolunteerRecordChanges,
  deleteVolunteerRecords,
  getVolunteerRecords,
  upsertVolunteerRecords,
} from '../data/adapters/volunteersAdapter';
import {
  getAllUsers,
  getUserById,
} from '../data/adapters/usersAdapter';
import { hasPermission, PERMISSIONS } from '../utils/permissions';
import {
  deletePrivateEvidence,
  savePrivateEvidence,
} from '../data/adapters/privateEvidenceAdapter';
import { getIncidentById } from './incidentsService';
import { removeTeamNotifications } from './notificationsService';
import { isVolunteerSuspended } from './volunteersService';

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
const PRIORITIES = ['low', 'normal', 'high', 'urgent'];

const createId = () =>
  globalThis.crypto?.randomUUID?.() ??
  `${Date.now()}-${Math.random().toString(36).slice(2)}`;

const createIncidentEvent = (
  incidentId,
  type,
  title,
  description,
  actor,
  details = {},
  createdAt = new Date().toISOString(),
) => ({
  id: createId(),
  incidentId: Number(incidentId),
  type,
  title,
  description,
  actorId: Number(actor.id),
  actorName: actor.role === 'admin' ? 'Admin' : actor.name ?? 'Volunteer',
  createdAt,
  ...details,
});

const toId = (id, label) => {
  const numericId = Number(id);
  if (!Number.isInteger(numericId)) throw new Error(`Invalid ${label}`);
  return numericId;
};

const requireActor = async (currentUser) => {
  if (!currentUser || currentUser.id == null) {
    throw new Error('Authentication is required for assistance operations');
  }
  const actor = await getUserById(toId(currentUser.id, 'user ID'));
  if (!actor || actor.isActive === false || actor.deletedAt) {
    throw new Error('This account is inactive and cannot perform assistance operations');
  }
  return actor;
};

const requireAdmin = async (currentUser) => {
  const actor = await requireActor(currentUser);
  if (!hasPermission(actor, PERMISSIONS.VOLUNTEERS_MANAGE)) {
    throw new Error('You do not have permission to manage volunteer operations.');
  }
  return actor;
};

const requireApprovedVolunteer = async (currentUser) => {
  const actor = await requireActor(currentUser);
  if (actor.role !== 'user' || actor.volunteerStatus !== 'approved') {
    throw new Error('Only approved volunteers can perform this action');
  }
  return actor;
};

const getProfile = async (volunteerId) => {
  const profiles = await getVolunteerRecords('profiles');
  return profiles.find(
    (profile) => Number(profile.userId) === Number(volunteerId),
  ) ?? null;
};

const getEligibleVolunteer = async (volunteerId) => {
  const id = toId(volunteerId, 'volunteer ID');
  const user = await getUserById(id);
  if (
    !user ||
    user.role !== 'user' ||
    user.volunteerStatus !== 'approved' ||
    user.isActive === false ||
    user.deletedAt
  ) {
    throw new Error(`Volunteer ${id} is not an active approved volunteer`);
  }
  const profile = await getProfile(id);
  if (!profile) throw new Error(`Volunteer ${id} has no profile`);
  if (isVolunteerSuspended(profile)) {
    throw new Error(`Volunteer ${id} is suspended and cannot receive assignments`);
  }
  return { user, profile };
};

const getIncident = async (incidentId) => {
  const id = toId(incidentId, 'incident ID');
  const incident = await getIncidentById(id);
  if (!incident) throw new Error('Incident not found');
  return incident;
};

const isIncidentActionable = (incident) =>
  !['resolved', 'rejected'].includes(
    String(incident.status ?? '').trim().toLowerCase(),
  );

const getIncidentSnapshot = (incident) => ({
  title: incident.title ?? 'Untitled incident',
  type: incident.type ?? null,
  location: incident.location ?? null,
  severity: incident.severity ?? null,
  coordinates:
    incident.latitude != null &&
    incident.longitude != null &&
    incident.latitude !== '' &&
    incident.longitude !== '' &&
    Number.isFinite(Number(incident.latitude)) &&
    Number.isFinite(Number(incident.longitude))
      ? {
          latitude: Number(incident.latitude),
          longitude: Number(incident.longitude),
        }
      : null,
});

const validateText = (value, label, { required = false, max = 2000 } = {}) => {
  if (typeof value !== 'string' || value.length > max) {
    throw new Error(`${label} must be text with at most ${max} characters`);
  }
  const text = value.trim();
  if (required && !text) throw new Error(`${label} is required`);
  return text;
};

const validateAssignmentEligibility = async (
  volunteerId,
  overrideReason,
  currentUser,
) => {
  const { profile } = await getEligibleVolunteer(volunteerId);
  const activeAssignments = await getVolunteerRecords('assignments');
  const hasActiveAssignment = activeAssignments.some(
    (assignment) =>
      Number(assignment.volunteerId) === Number(volunteerId) &&
      ACTIVE_ASSIGNMENT_STATUSES.includes(assignment.status),
  );
  const isUnavailable = profile.availability !== 'available';
  const hasRestriction = hasActiveAssignment || isUnavailable;
  const override = typeof overrideReason === 'string'
    ? overrideReason.trim()
    : '';

  if (hasRestriction && !override) {
    throw new Error(
      'Volunteer is busy or unavailable. An administrator override reason is required.',
    );
  }
  if (hasRestriction && !currentUser) {
    throw new Error('Volunteers cannot override assignment availability restrictions');
  }
  return {
    profile,
    overrideReason: hasRestriction ? override : null,
  };
};

export const submitAssistanceOffer = async (currentUser, data) => {
  const volunteer = await requireApprovedVolunteer(currentUser);
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Assistance offer details are required');
  }
  const incidentId = toId(data.incidentId, 'incident ID');
  const incident = await getIncident(incidentId);
  if (!isIncidentActionable(incident)) {
    throw new Error('Assistance can only be offered for an open incident');
  }

  const type = validateText(data.type, 'Assistance type', {
    required: true,
    max: 120,
  });
  const description = validateText(data.description, 'Description', {
    required: true,
  });
  const resources = validateText(data.resources ?? '', 'Resources', { max: 1000 });
  const profile = await getProfile(Number(volunteer.id));
  if (!profile?.assistanceTypes?.includes(type)) {
    throw new Error('Select an assistance type listed in your volunteer profile');
  }

  const offers = await getVolunteerRecords('offers');
  const duplicate = offers.some(
    (offer) =>
      Number(offer.incidentId) === incidentId &&
      Number(offer.volunteerId) === Number(volunteer.id) &&
      ACTIVE_OFFER_STATUSES.includes(offer.status),
  );
  if (duplicate) {
    throw new Error('You already have an active offer for this incident');
  }

  const createdAt = new Date().toISOString();
  const offer = {
    id: createId(),
    incidentId,
    volunteerId: Number(volunteer.id),
    type,
    description,
    resources,
    incidentSnapshot: getIncidentSnapshot(incident),
    status: 'pending',
    createdAt,
    reviewedAt: null,
    reviewedBy: null,
    rejectionReason: null,
    assignmentId: null,
  };
  const incidentEvent = createIncidentEvent(
    incident.id,
    'volunteer_offer_submitted',
    'Volunteer offer submitted',
    `${volunteer.name || 'A volunteer'} offered ${type.toLowerCase()} assistance.`,
    volunteer,
    { volunteerId: Number(volunteer.id), offerId: offer.id },
    createdAt,
  );
  await upsertVolunteerRecords({
    offers: [offer],
    incidentEvents: [incidentEvent],
  });
  return offer;
};

export const cancelAssistanceOffer = async (currentUser, offerId) => {
  const volunteer = await requireApprovedVolunteer(currentUser);
  const offers = await getVolunteerRecords('offers');
  const offer = offers.find((item) => item.id === offerId);
  if (!offer) throw new Error('Assistance offer not found');
  if (Number(offer.volunteerId) !== Number(volunteer.id)) {
    throw new Error('You cannot cancel another volunteer’s offer');
  }
  if (offer.status !== 'pending') {
    throw new Error('Only pending assistance offers can be cancelled');
  }

  const updated = {
    ...offer,
    status: 'cancelled',
    cancelledAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  const incidentEvent = createIncidentEvent(
    offer.incidentId,
    'volunteer_offer_cancelled',
    'Volunteer offer withdrawn',
    'A volunteer withdrew a pending assistance offer.',
    volunteer,
    { volunteerId: Number(volunteer.id), offerId: offer.id },
    updated.cancelledAt,
  );
  await upsertVolunteerRecords({
    offers: [updated],
    incidentEvents: [incidentEvent],
  });
  return updated;
};

const createAssignmentRecord = ({
  incident,
  volunteerId,
  task,
  instructions,
  priority,
  assignedBy,
  overrideReason,
  teamId = null,
  offerId = null,
}) => {
  const now = new Date().toISOString();
  return {
    id: createId(),
    incidentId: Number(incident.id),
    incidentSnapshot: getIncidentSnapshot(incident),
    volunteerId: Number(volunteerId),
    teamId,
    task,
    instructions,
    priority,
    status: 'assigned',
    assignedBy: Number(assignedBy),
    sourceOfferId: offerId,
    overrideReason,
    requiresAdminReview: false,
    createdAt: now,
    updatedAt: now,
  };
};

export const createIncidentAssignments = async (currentUser, data) => {
  const admin = await requireAdmin(currentUser);
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Assignment details are required');
  }
  const incident = await getIncident(data.incidentId);
  if (!isIncidentActionable(incident)) {
    throw new Error('Assignments can only be created for an open incident');
  }

  const task = validateText(data.task, 'Required task', { required: true, max: 300 });
  const instructions = validateText(data.instructions ?? '', 'Instructions', {
    max: 2000,
  });
  const priority = data.priority ?? 'normal';
  if (!PRIORITIES.includes(priority)) throw new Error('Invalid assignment priority');
  const teamId = data.teamId ?? null;

  let volunteerIds = Array.isArray(data.volunteerIds) ? data.volunteerIds : [];
  if (teamId) {
    const teams = await getVolunteerRecords('teams');
    const team = teams.find((item) => item.id === teamId && item.isActive);
    if (!team) throw new Error('Active team not found');
    volunteerIds = team.volunteerIds ?? [];
  }
  const ids = [...new Set(volunteerIds.map((id) => toId(id, 'volunteer ID')))];
  if (ids.length === 0) throw new Error('Select at least one volunteer');

  const overrideReason = typeof data.overrideReason === 'string'
    ? data.overrideReason.trim()
    : '';
  const validation = await Promise.all(
    ids.map((id) =>
      validateAssignmentEligibility(id, overrideReason, Number(admin.id)),
    ),
  );
  const assignments = ids.map((volunteerId) =>
    createAssignmentRecord({
      incident,
      volunteerId,
      task,
      instructions,
      priority,
      assignedBy: admin.id,
      overrideReason: validation[ids.indexOf(volunteerId)].overrideReason,
      teamId,
    }),
  );
  const incidentEvents = assignments.map((assignment) =>
    createIncidentEvent(
      incident.id,
      'volunteer_assigned',
      'Volunteer assigned',
      `An administrator assigned ${assignment.task} to ${ids.length === 1 ? 'a volunteer' : 'a response volunteer'}.`,
      admin,
      {
        volunteerId: assignment.volunteerId,
        assignmentId: assignment.id,
      },
      assignment.createdAt,
    ),
  );
  await upsertVolunteerRecords({ assignments, incidentEvents });
  return assignments;
};

export const reviewAssistanceOffer = async (
  currentUser,
  offerId,
  decision,
  rejectionReason = '',
  overrideReason = '',
) => {
  const admin = await requireAdmin(currentUser);
  if (!['accepted', 'rejected'].includes(decision)) {
    throw new Error('Offer decision must be accepted or rejected');
  }
  const offers = await getVolunteerRecords('offers');
  const offer = offers.find((item) => item.id === offerId);
  if (!offer) throw new Error('Assistance offer not found');
  if (offer.status !== 'pending') {
    throw new Error('Only pending offers can be reviewed');
  }

  const reviewedAt = new Date().toISOString();
  if (decision === 'rejected') {
    const reason = validateText(rejectionReason, 'Rejection reason', {
      required: true,
      max: 1000,
    });
    const updatedOffer = {
      ...offer,
      status: 'rejected',
      rejectionReason: reason,
      reviewedAt,
      reviewedBy: Number(admin.id),
    };
    const incidentEvent = createIncidentEvent(
      offer.incidentId,
      'volunteer_offer_rejected',
      'Volunteer offer rejected',
      `An administrator declined the ${offer.type.toLowerCase()} assistance offer.`,
      admin,
      {
        volunteerId: Number(offer.volunteerId),
        offerId: offer.id,
      },
      reviewedAt,
    );
    await upsertVolunteerRecords({
      offers: [updatedOffer],
      incidentEvents: [incidentEvent],
    });
    return { offer: updatedOffer, assignment: null };
  }

  const incident = await getIncident(offer.incidentId);
  if (!isIncidentActionable(incident)) {
    throw new Error('This incident is no longer open for assistance');
  }
  const validation = await validateAssignmentEligibility(
    offer.volunteerId,
    overrideReason,
    Number(admin.id),
  );
  const assignment = createAssignmentRecord({
    incident,
    volunteerId: offer.volunteerId,
    task: offer.description,
    instructions: offer.resources,
    priority: 'normal',
    assignedBy: admin.id,
    overrideReason: validation.overrideReason,
    offerId: offer.id,
  });
  const updatedOffer = {
    ...offer,
    status: 'accepted',
    reviewedAt,
    reviewedBy: Number(admin.id),
    assignmentId: assignment.id,
    rejectionReason: null,
  };
  const incidentEvents = [
    createIncidentEvent(
      incident.id,
      'volunteer_offer_accepted',
      'Volunteer offer accepted',
      `An administrator accepted the ${offer.type.toLowerCase()} assistance offer.`,
      admin,
      {
        volunteerId: Number(offer.volunteerId),
        offerId: offer.id,
        assignmentId: assignment.id,
      },
      reviewedAt,
    ),
    createIncidentEvent(
      incident.id,
      'volunteer_assigned',
      'Volunteer assigned',
      `An administrator assigned ${assignment.task} to a volunteer.`,
      admin,
      {
        volunteerId: Number(offer.volunteerId),
        offerId: offer.id,
        assignmentId: assignment.id,
      },
      assignment.createdAt,
    ),
  ];
  await upsertVolunteerRecords({
    offers: [updatedOffer],
    assignments: [assignment],
    incidentEvents,
  });
  return { offer: updatedOffer, assignment };
};

const getOwnedAssignment = async (currentUser, assignmentId) => {
  const volunteer = await requireApprovedVolunteer(currentUser);
  const assignments = await getVolunteerRecords('assignments');
  const assignment = assignments.find((item) => item.id === assignmentId);
  if (!assignment) throw new Error('Assignment not found');
  if (Number(assignment.volunteerId) !== Number(volunteer.id)) {
    throw new Error('You cannot update another volunteer’s assignment');
  }
  return { volunteer, assignment };
};

export const acceptAssignment = async (currentUser, assignmentId) => {
  const { volunteer, assignment } = await getOwnedAssignment(currentUser, assignmentId);
  if (assignment.status !== 'assigned') {
    throw new Error('Only newly assigned tasks can be accepted');
  }
  const updated = {
    ...assignment,
    status: 'accepted',
    acceptedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  const incidentEvent = createIncidentEvent(
    assignment.incidentId,
    'assignment_accepted',
    'Assignment accepted',
    'A volunteer accepted the assignment.',
    volunteer,
    {
      volunteerId: Number(volunteer.id),
      assignmentId: assignment.id,
      offerId: assignment.sourceOfferId ?? null,
    },
    updated.acceptedAt,
  );
  await upsertVolunteerRecords({
    assignments: [updated],
    incidentEvents: [incidentEvent],
  });
  return updated;
};

export const startAssignment = async (currentUser, assignmentId) => {
  const { volunteer, assignment } = await getOwnedAssignment(currentUser, assignmentId);
  if (assignment.status !== 'accepted') {
    throw new Error('Only accepted tasks can be started');
  }
  const updated = {
    ...assignment,
    status: 'in_progress',
    startedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  const incidentEvent = createIncidentEvent(
    assignment.incidentId,
    'assignment_started',
    'Response started',
    'A volunteer started work on the assignment.',
    volunteer,
    {
      volunteerId: Number(volunteer.id),
      assignmentId: assignment.id,
      offerId: assignment.sourceOfferId ?? null,
    },
    updated.startedAt,
  );
  await upsertVolunteerRecords({
    assignments: [updated],
    incidentEvents: [incidentEvent],
  });
  return updated;
};

export const cancelIncidentAssignment = async (
  currentUser,
  assignmentId,
  reason,
) => {
  const admin = await requireAdmin(currentUser);
  const cancelReason = validateText(reason, 'Cancellation reason', {
    required: true,
    max: 1000,
  });
  const assignments = await getVolunteerRecords('assignments');
  const assignment = assignments.find((item) => item.id === assignmentId);
  if (!assignment) throw new Error('Assignment not found');
  if (!ACTIVE_ASSIGNMENT_STATUSES.includes(assignment.status)) {
    throw new Error('Only active assignments can be cancelled');
  }
  const updatedAssignment = {
    ...assignment,
    status: 'cancelled',
    cancelledAt: new Date().toISOString(),
    cancelledBy: Number(admin.id),
    cancellationReason: cancelReason,
    updatedAt: new Date().toISOString(),
  };
  const changes = { assignments: [updatedAssignment] };
  changes.incidentEvents = [
    createIncidentEvent(
      assignment.incidentId,
      'assignment_cancelled',
      'Assignment cancelled',
      `An administrator cancelled the assignment: ${cancelReason}`,
      admin,
      {
        volunteerId: Number(assignment.volunteerId),
        assignmentId: assignment.id,
        offerId: assignment.sourceOfferId ?? null,
      },
      updatedAssignment.cancelledAt,
    ),
  ];
  if (assignment.status === 'completion_pending') {
    const completions = await getVolunteerRecords('completions');
    const closedCompletions = completions
      .filter(
        (completion) =>
          completion.assignmentId === assignment.id &&
          completion.reviewStatus === 'pending',
      )
      .map((completion) => ({
        ...completion,
        reviewStatus: 'cancelled',
        reviewedAt: updatedAssignment.cancelledAt,
        reviewedBy: Number(admin.id),
        requestReason: cancelReason,
      }));
    if (closedCompletions.length) changes.completions = closedCompletions;
  }
  if (assignment.sourceOfferId) {
    const offers = await getVolunteerRecords('offers');
    const offer = offers.find((item) => item.id === assignment.sourceOfferId);
    if (offer && ACTIVE_OFFER_STATUSES.includes(offer.status)) {
      changes.offers = [{
        ...offer,
        status: 'cancelled',
        cancellationReason: cancelReason,
        cancelledAt: updatedAssignment.cancelledAt,
        updatedAt: updatedAssignment.updatedAt,
      }];
    }
  }
  await upsertVolunteerRecords(changes);
  return updatedAssignment;
};

const validateEvidenceFiles = (files) => {
  if (!Array.isArray(files) || files.length > 5) {
    throw new Error('Upload no more than five completion evidence files');
  }
  for (const file of files) {
    if (typeof Blob === 'undefined' || !(file instanceof Blob)) {
      throw new Error('Completion evidence must be valid files');
    }
    if (
      !['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.type)
    ) {
      throw new Error('Evidence files must be JPG, PNG, WebP, or PDF');
    }
    if (file.size > 10 * 1024 * 1024) {
      throw new Error('Each completion evidence file must be 10 MB or smaller');
    }
  }
};

export const submitAssignmentCompletion = async (
  currentUser,
  assignmentId,
  data,
) => {
  const { volunteer, assignment } = await getOwnedAssignment(
    currentUser,
    assignmentId,
  );
  if (!['accepted', 'in_progress'].includes(assignment.status)) {
    throw new Error('Only active assignments can be submitted for completion');
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Completion report is required');
  }
  const description = validateText(data.description, 'Completion description', {
    required: true,
  });
  const notes = validateText(data.notes ?? '', 'Notes', { max: 1000 });
  const files = data.files ?? [];
  validateEvidenceFiles(files);

  const evidence = [];
  try {
    for (const file of files) {
      evidence.push(
        await savePrivateEvidence(file, {
          ownerId: Number(volunteer.id),
          category: 'completion',
          filename: file.name ?? 'completion-evidence',
        }),
      );
    }

    const createdAt = new Date().toISOString();
    const completion = {
      id: createId(),
      assignmentId: assignment.id,
      volunteerId: Number(volunteer.id),
      description,
      notes,
      evidenceIds: evidence.map((item) => item.id),
      completedAt: createdAt,
      createdAt,
      reviewStatus: 'pending',
      reviewedAt: null,
      reviewedBy: null,
      requestReason: null,
    };
    const updatedAssignment = {
      ...assignment,
      status: 'completion_pending',
      completionReturnStatus: assignment.status,
      updatedAt: createdAt,
    };
    const changes = {
      completions: [completion],
      assignments: [updatedAssignment],
      incidentEvents: [
        createIncidentEvent(
          assignment.incidentId,
          'task_completion_submitted',
          'Completion report submitted',
          'A volunteer submitted a completion report for review.',
          volunteer,
          {
            volunteerId: Number(volunteer.id),
            assignmentId: assignment.id,
            completionId: completion.id,
            offerId: assignment.sourceOfferId ?? null,
          },
          createdAt,
        ),
      ],
    };
    if (assignment.sourceOfferId) {
      const offers = await getVolunteerRecords('offers');
      const offer = offers.find((item) => item.id === assignment.sourceOfferId);
      if (offer) {
        changes.offers = [{
          ...offer,
          status: 'completion_pending',
          updatedAt: createdAt,
        }];
      }
    }
    await upsertVolunteerRecords({
      ...changes,
    });
    return { completion, assignment: updatedAssignment };
  } catch (error) {
    const evidenceIds = evidence.map((item) => item.id);
    for (const id of evidenceIds) {
      await deletePrivateEvidence(id);
    }
    throw error;
  }
};

export const reviewAssignmentCompletion = async (
  currentUser,
  completionId,
  decision,
  requestReason = '',
) => {
  const admin = await requireAdmin(currentUser);
  if (!['confirmed', 'changes_requested'].includes(decision)) {
    throw new Error('Invalid completion review decision');
  }
  const completions = await getVolunteerRecords('completions');
  const completion = completions.find((item) => item.id === completionId);
  if (!completion) throw new Error('Completion report not found');
  if (completion.reviewStatus !== 'pending') {
    throw new Error('Only pending completion reports can be reviewed');
  }

  const assignments = await getVolunteerRecords('assignments');
  const assignment = assignments.find((item) => item.id === completion.assignmentId);
  if (!assignment || assignment.status !== 'completion_pending') {
    throw new Error('Assignment is not awaiting completion review');
  }
  const reason = decision === 'changes_requested'
    ? validateText(requestReason, 'Additional information request', {
        required: true,
        max: 1000,
      })
    : null;
  const reviewedAt = new Date().toISOString();
  const updatedCompletion = {
    ...completion,
    reviewStatus: decision,
    reviewedAt,
    reviewedBy: Number(admin.id),
    requestReason: reason,
  };
  const updatedAssignment = {
    ...assignment,
    status:
      decision === 'confirmed'
        ? 'completed'
        : assignment.completionReturnStatus ?? 'in_progress',
    ...(decision === 'confirmed' ? { completedAt: reviewedAt } : {}),
    updatedAt: reviewedAt,
  };
  const changes = {
    completions: [updatedCompletion],
    assignments: [updatedAssignment],
    incidentEvents: [
      createIncidentEvent(
        assignment.incidentId,
        decision === 'confirmed' ? 'task_completed' : 'completion_changes_requested',
        decision === 'confirmed' ? 'Task completed' : 'More information requested',
        decision === 'confirmed'
          ? 'An administrator confirmed the volunteer task completion.'
          : `An administrator requested more information: ${reason}`,
        admin,
        {
          volunteerId: Number(completion.volunteerId),
          assignmentId: assignment.id,
          completionId: completion.id,
          offerId: assignment.sourceOfferId ?? null,
        },
        reviewedAt,
      ),
    ],
  };
  if (assignment.sourceOfferId) {
    const offers = await getVolunteerRecords('offers');
    const offer = offers.find((item) => item.id === assignment.sourceOfferId);
    if (offer) {
      changes.offers = [{
        ...offer,
        status: decision === 'confirmed' ? 'completed' : 'accepted',
        updatedAt: reviewedAt,
      }];
    }
  }
  await upsertVolunteerRecords(changes);
  return { completion: updatedCompletion, assignment: updatedAssignment };
};

const validateTeamFields = (data, partial = false) => {
  const result = {};
  const fields = {
    name: 100,
    specialization: 120,
    description: 1000,
  };
  for (const [field, max] of Object.entries(fields)) {
    if (partial && !Object.prototype.hasOwnProperty.call(data, field)) continue;
    result[field] = validateText(data[field] ?? '', field, {
      required: field === 'name',
      max,
    });
  }
  if (!partial || Object.prototype.hasOwnProperty.call(data, 'operatingAreas')) {
    if (!Array.isArray(data.operatingAreas)) {
      throw new Error('Operating areas must be a list');
    }
    result.operatingAreas = [...new Set(
      data.operatingAreas.map((value) =>
        validateText(value, 'Operating area', { required: true, max: 120 }),
      ),
    )];
  }
  return result;
};

const validateTeamVolunteer = async (volunteerId) => {
  const { user } = await getEligibleVolunteer(volunteerId);
  return Number(user.id);
};

export const createVolunteerTeam = async (currentUser, data) => {
  const admin = await requireAdmin(currentUser);
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Team information is required');
  }
  const fields = validateTeamFields(data);
  const volunteerIds = Array.isArray(data.volunteerIds)
    ? [...new Set(await Promise.all(data.volunteerIds.map(validateTeamVolunteer)))]
    : [];
  const team = {
    id: createId(),
    ...fields,
    volunteerIds,
    isActive: true,
    createdBy: Number(admin.id),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    deactivatedAt: null,
  };
  await upsertVolunteerRecords({ teams: [team] });
  return team;
};

export const updateVolunteerTeam = async (currentUser, teamId, updates) => {
  await requireAdmin(currentUser);
  if (!updates || typeof updates !== 'object' || Array.isArray(updates)) {
    throw new Error('Invalid team updates');
  }
  const allowed = ['name', 'specialization', 'description', 'operatingAreas'];
  const invalid = Object.keys(updates).find((field) => !allowed.includes(field));
  if (invalid) throw new Error(`Invalid team field "${invalid}"`);
  const teams = await getVolunteerRecords('teams');
  const team = teams.find((item) => item.id === teamId);
  if (!team || !team.isActive) throw new Error('Active team not found');
  const fields = validateTeamFields(updates, true);
  const updated = {
    ...team,
    ...fields,
    updatedAt: new Date().toISOString(),
  };
  await upsertVolunteerRecords({ teams: [updated] });
  return updated;
};

export const updateVolunteerTeamMember = async (
  currentUser,
  teamId,
  volunteerId,
  action,
) => {
  await requireAdmin(currentUser);
  if (!['add', 'remove'].includes(action)) throw new Error('Invalid member action');
  const teams = await getVolunteerRecords('teams');
  const team = teams.find((item) => item.id === teamId);
  if (!team || !team.isActive) throw new Error('Active team not found');
  const id = toId(volunteerId, 'volunteer ID');
  const member = await getUserById(id);
  if (!member || member.role !== 'user') {
    throw new Error('Volunteer account not found');
  }
  let volunteerIds = team.volunteerIds ?? [];
  if (action === 'add') {
    await validateTeamVolunteer(id);
    if (volunteerIds.includes(id)) throw new Error('Volunteer is already on this team');
    volunteerIds = [...volunteerIds, id];
  } else {
    if (!volunteerIds.includes(id)) throw new Error('Volunteer is not on this team');
    volunteerIds = volunteerIds.filter((memberId) => memberId !== id);
  }

  const updated = {
    ...team,
    volunteerIds,
    updatedAt: new Date().toISOString(),
  };
  await upsertVolunteerRecords({ teams: [updated] });
  return updated;
};

const getAuthorizedTeam = async (currentUser, teamId) => {
  const actor = await requireActor(currentUser);
  if (typeof teamId !== 'string' || !teamId.trim()) {
    throw new Error('Invalid team ID');
  }

  const teams = await getVolunteerRecords('teams');
  const team = teams.find((item) => item.id === teamId);
  if (!team) throw new Error('Team not found');

  const isCurrentMember = (team.volunteerIds ?? []).some(
    (volunteerId) => Number(volunteerId) === Number(actor.id),
  );
  if (
    !hasPermission(actor, PERMISSIONS.VOLUNTEERS_VIEW) &&
    (actor.role !== 'user' ||
      actor.volunteerStatus !== 'approved' ||
      !isCurrentMember)
  ) {
    throw new Error('You do not have access to this team chat');
  }

  return { actor, team };
};

export const getVolunteerTeamMessages = async (currentUser, teamId) => {
  const { team } = await getAuthorizedTeam(currentUser, teamId);
  const [messages, users] = await Promise.all([
    getVolunteerRecords('teamMessages'),
    getAllUsers(),
  ]);
  const userById = new Map(users.map((item) => [Number(item.id), item]));

  return messages
    .filter((message) => message.teamId === team.id)
    .sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime() ||
        a.id.localeCompare(b.id),
    )
    .map((message) => {
      const sender = userById.get(Number(message.senderId));
      return {
        ...message,
        senderName: message.senderName ?? sender?.name ?? 'Former member',
        senderRole: message.senderRole ?? sender?.role ?? 'user',
      };
    });
};

export const sendVolunteerTeamMessage = async (
  currentUser,
  teamId,
  content,
) => {
  const { actor, team } = await getAuthorizedTeam(currentUser, teamId);
  if (!team.isActive) {
    throw new Error('Messages cannot be sent to an inactive team');
  }
  const message = {
    id: createId(),
    teamId: team.id,
    senderId: Number(actor.id),
    senderName: actor.name || (actor.role === 'admin' ? 'Admin' : 'Volunteer'),
    senderRole: actor.role,
    content: validateText(content, 'Message', { required: true, max: 2000 }),
    createdAt: new Date().toISOString(),
  };
  await upsertVolunteerRecords({ teamMessages: [message] });
  return message;
};

export const deleteVolunteerTeamMessage = async (
  currentUser,
  teamId,
  messageId,
) => {
  await requireAdmin(currentUser);
  if (typeof teamId !== 'string' || !teamId.trim()) {
    throw new Error('Invalid team ID');
  }
  if (typeof messageId !== 'string' || !messageId.trim()) {
    throw new Error('Invalid team message ID');
  }

  const [teams, messages] = await Promise.all([
    getVolunteerRecords('teams'),
    getVolunteerRecords('teamMessages'),
  ]);
  const team = teams.find((item) => item.id === teamId);
  if (!team) throw new Error('Team not found');

  const message = messages.find(
    (item) => item.id === messageId && item.teamId === team.id,
  );
  if (!message) throw new Error('Team message not found');

  const removedCount = await deleteVolunteerRecords('teamMessages', [
    message.id,
  ]);
  if (removedCount === 0) throw new Error('Team message not found');
  return message;
};

export const deactivateVolunteerTeam = async (currentUser, teamId) => {
  const admin = await requireAdmin(currentUser);
  const teams = await getVolunteerRecords('teams');
  const team = teams.find((item) => item.id === teamId);
  if (!team) throw new Error('Team not found');
  if (!team.isActive) return team;
  const updated = {
    ...team,
    isActive: false,
    deactivatedAt: new Date().toISOString(),
    deactivatedBy: Number(admin.id),
    updatedAt: new Date().toISOString(),
  };
  await upsertVolunteerRecords({ teams: [updated] });
  return updated;
};

export const reactivateVolunteerTeam = async (currentUser, teamId) => {
  const admin = await requireAdmin(currentUser);
  const teams = await getVolunteerRecords('teams');
  const team = teams.find((item) => item.id === teamId);
  if (!team) throw new Error('Team not found');
  if (team.isActive) return team;
  const updated = {
    ...team,
    isActive: true,
    reactivatedAt: new Date().toISOString(),
    reactivatedBy: Number(admin.id),
    updatedAt: new Date().toISOString(),
  };
  await upsertVolunteerRecords({ teams: [updated] });
  return updated;
};

export const deleteVolunteerTeam = async (currentUser, teamId) => {
  await requireAdmin(currentUser);
  if (typeof teamId !== 'string' || !teamId.trim()) {
    throw new Error('Invalid team ID');
  }
  const [teams, messages, assignments] = await Promise.all([
    getVolunteerRecords('teams'),
    getVolunteerRecords('teamMessages'),
    getVolunteerRecords('assignments'),
  ]);
  const team = teams.find((item) => item.id === teamId);
  if (!team) throw new Error('Team not found');

  const now = new Date().toISOString();
  const teamSnapshot = {
    id: team.id,
    name: team.name,
    specialization: team.specialization ?? '',
  };
  const messageIds = messages
    .filter((message) => message.teamId === team.id)
    .map((message) => message.id);
  const removedNotifications = await removeTeamNotifications(currentUser, team.id);
  const detachedAssignments = assignments
    .filter((assignment) => assignment.teamId === team.id)
    .map((assignment) => ({
      ...assignment,
      teamId: null,
      teamSnapshot,
      teamDeletedAt: now,
    }));
  await applyVolunteerRecordChanges({
    upsert: { assignments: detachedAssignments },
    delete: {
      teamMessages: messageIds,
      teams: [team.id],
    },
  });
  return {
    team,
    removedMessages: messageIds.length,
    removedNotifications: removedNotifications.length,
    detachedAssignments: detachedAssignments.length,
  };
};

export const flagIncidentForVolunteerReview = async (
  currentUser,
  incident,
  reason,
) => {
  const admin = await requireAdmin(currentUser);
  if (
    !incident ||
    incident.id == null ||
    !Number.isInteger(Number(incident.id))
  ) {
    throw new Error('A valid incident snapshot is required');
  }
  const reviewReason = validateText(reason, 'Review reason', {
    required: true,
    max: 500,
  });
  const incidentId = Number(incident.id);
  const [offers, assignments, reviews] = await Promise.all([
    getVolunteerRecords('offers'),
    getVolunteerRecords('assignments'),
    getVolunteerRecords('incidentReviews'),
  ]);
  const activeOffers = offers.filter(
    (offer) =>
      Number(offer.incidentId) === incidentId &&
      ACTIVE_OFFER_STATUSES.includes(offer.status),
  );
  const activeAssignments = assignments.filter(
    (assignment) =>
      Number(assignment.incidentId) === incidentId &&
      ACTIVE_ASSIGNMENT_STATUSES.includes(assignment.status),
  );
  if (activeOffers.length === 0 && activeAssignments.length === 0) {
    return null;
  }

  const now = new Date().toISOString();
  const reviewId = `incident-review-${incidentId}`;
  const previousReview = reviews.find((item) => item.id === reviewId) ?? null;
  const review = {
    id: reviewId,
    incidentId,
    incidentSnapshot: getIncidentSnapshot(incident),
    status: 'pending',
    reason: reviewReason,
    requiredAt: now,
    requiredBy: Number(admin.id),
    resolvedAt: null,
    resolvedBy: null,
    resolution: null,
  };
  const updatedOffers = activeOffers.map((offer) => ({
    ...offer,
    requiresAdminReview: true,
    incidentReviewStatus: 'pending',
    incidentReviewReason: reviewReason,
    updatedAt: now,
  }));
  const updatedAssignments = activeAssignments.map((assignment) => ({
    ...assignment,
    requiresAdminReview: true,
    incidentReviewStatus: 'pending',
    incidentReviewReason: reviewReason,
    updatedAt: now,
  }));

  await upsertVolunteerRecords({
    incidentReviews: [review],
    ...(updatedOffers.length ? { offers: updatedOffers } : {}),
    ...(updatedAssignments.length ? { assignments: updatedAssignments } : {}),
  });
  return {
    reviewId,
    previousReview,
    previousOffers: activeOffers,
    previousAssignments: activeAssignments,
    updatedAt: now,
  };
};

export const rollbackIncidentVolunteerReview = async (changes) => {
  if (!changes) return;
  const updates = {
    ...(changes.previousOffers.length
      ? { offers: changes.previousOffers }
      : {}),
    ...(changes.previousAssignments.length
      ? { assignments: changes.previousAssignments }
      : {}),
    ...(changes.previousReview
      ? { incidentReviews: [changes.previousReview] }
      : {}),
  };
  if (Object.keys(updates).length) await upsertVolunteerRecords(updates);
  if (!changes.previousReview) {
    await deleteVolunteerRecords('incidentReviews', [changes.reviewId]);
  }
};

export const resolveIncidentVolunteerReview = async (
  currentUser,
  incidentIdValue,
  resolution,
  reason,
) => {
  const admin = await requireAdmin(currentUser);
  const incidentId = toId(incidentIdValue, 'incident ID');
  if (!['continue', 'cancel'].includes(resolution)) {
    throw new Error('Review resolution must be continue or cancel');
  }
  const resolutionReason = validateText(reason, 'Review notes', {
    required: true,
    max: 1000,
  });
  const reviews = await getVolunteerRecords('incidentReviews');
  const review = reviews.find((item) => Number(item.incidentId) === incidentId);
  if (!review || review.status !== 'pending') {
    throw new Error('No pending volunteer review exists for this incident');
  }
  if (resolution === 'continue') {
    const incident = await getIncident(incidentId);
    if (String(incident.status).toLowerCase() === 'rejected') {
      throw new Error('Assistance cannot continue on a rejected incident');
    }
  }

  const [offers, assignments] = await Promise.all([
    getVolunteerRecords('offers'),
    getVolunteerRecords('assignments'),
  ]);
  const now = new Date().toISOString();
  const affectedOffers = offers.filter(
    (offer) =>
      Number(offer.incidentId) === incidentId &&
      offer.requiresAdminReview &&
      ACTIVE_OFFER_STATUSES.includes(offer.status),
  );
  const affectedAssignments = assignments.filter(
    (assignment) =>
      Number(assignment.incidentId) === incidentId &&
      assignment.requiresAdminReview &&
      ACTIVE_ASSIGNMENT_STATUSES.includes(assignment.status),
  );
  const updatedOffers = affectedOffers.map((offer) => ({
    ...offer,
    ...(resolution === 'cancel'
      ? { status: 'cancelled', cancellationReason: resolutionReason, cancelledAt: now }
      : {}),
    requiresAdminReview: false,
    incidentReviewStatus: 'resolved',
    incidentReviewReason: resolutionReason,
    updatedAt: now,
  }));
  const updatedAssignments = affectedAssignments.map((assignment) => ({
    ...assignment,
    ...(resolution === 'cancel'
      ? { status: 'cancelled', cancellationReason: resolutionReason, cancelledAt: now }
      : {}),
    requiresAdminReview: false,
    incidentReviewStatus: 'resolved',
    incidentReviewReason: resolutionReason,
    updatedAt: now,
  }));
  const updatedReview = {
    ...review,
    status: 'resolved',
    resolution,
    resolutionReason,
    resolvedAt: now,
    resolvedBy: Number(admin.id),
  };
  let closedCompletions = [];
  if (resolution === 'cancel') {
    const completions = await getVolunteerRecords('completions');
    const assignmentIds = new Set(
      affectedAssignments.map((assignment) => assignment.id),
    );
    closedCompletions = completions
      .filter(
        (completion) =>
          assignmentIds.has(completion.assignmentId) &&
          completion.reviewStatus === 'pending',
      )
      .map((completion) => ({
        ...completion,
        reviewStatus: 'cancelled',
        reviewedAt: now,
        reviewedBy: Number(admin.id),
        requestReason: resolutionReason,
      }));
  }
  await upsertVolunteerRecords({
    incidentReviews: [updatedReview],
    ...(updatedOffers.length ? { offers: updatedOffers } : {}),
    ...(updatedAssignments.length ? { assignments: updatedAssignments } : {}),
    ...(closedCompletions.length ? { completions: closedCompletions } : {}),
  });
  return { review: updatedReview, offers: updatedOffers, assignments: updatedAssignments };
};
