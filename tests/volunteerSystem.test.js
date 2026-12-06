import assert from 'node:assert/strict';
import { after, beforeEach, test } from 'node:test';
import { createServer } from 'vite';
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  CalendarCheck,
  CheckCircle,
  ClipboardList,
  FileCheck,
  FileX,
  Info,
  MessageCircle,
  RefreshCw,
  Siren,
  UserCheck,
  UserPlus,
  UserX,
} from 'lucide-react';
import {
  getNotificationNavigationPath,
  getNotificationPresentation,
  getNotificationSeverity,
  getSeverityStyles,
} from '../src/utils/notificationPresentation.js';
import { buildIncidentTimeline } from '../src/utils/incidentTimeline.js';

const vite = await createServer({
  configFile: false,
  appType: 'custom',
  logLevel: 'error',
  server: { middlewareMode: true },
});
const [
  { getUserById, initializeUsers },
  { getVolunteerRecords },
  {
    addAdminIncidentNote,
    canEditIncident,
    createIncident,
    createIncidentWithImages,
    deleteIncident,
    getAllIncidents,
    getAdminIncidentNotes,
    getPublicReporterProfile,
    initializeIncidents,
    updateIncident,
    updateIncidentSeverity,
    updateIncidentStatus,
  },
  {
    createVolunteerEventNotifications,
    createTeamMessageNotifications,
    initializeNotifications,
    markTeamChatNotificationsRead,
  },
  { getNotificationsByRecipient },
  {
    getVolunteerActivity,
    getVolunteerMetrics,
    getVolunteerWorkspace,
    initializeVolunteerManagement,
    reviewVolunteerApplication,
    setVolunteerSuspension,
    submitVolunteerApplication,
    uploadVolunteerEvidence,
    updateVolunteerAvailability,
    updateVolunteerProfile,
  },
  {
    acceptAssignment,
    createIncidentAssignments,
    createVolunteerTeam,
    deactivateVolunteerTeam,
    deleteVolunteerTeamMessage,
    deleteVolunteerTeam,
    flagIncidentForVolunteerReview,
    reactivateVolunteerTeam,
    resolveIncidentVolunteerReview,
    reviewAssignmentCompletion,
    reviewAssistanceOffer,
    rollbackIncidentVolunteerReview,
    getVolunteerTeamMessages,
    sendVolunteerTeamMessage,
    startAssignment,
    submitAssistanceOffer,
    submitAssignmentCompletion,
    updateVolunteerTeamMember,
  },
] = await Promise.all([
  vite.ssrLoadModule('/src/data/adapters/usersAdapter.js'),
  vite.ssrLoadModule('/src/data/adapters/volunteersAdapter.js'),
  vite.ssrLoadModule('/src/services/incidentsService.js'),
  vite.ssrLoadModule('/src/services/notificationsService.js'),
  vite.ssrLoadModule('/src/data/adapters/notificationsAdapter.js'),
  vite.ssrLoadModule('/src/services/volunteersService.js'),
  vite.ssrLoadModule('/src/services/assistanceService.js'),
]);
const { getIncidentAdminNotes } = await vite.ssrLoadModule(
  '/src/data/adapters/incidentAdminNotesAdapter.js',
);
const { deletePrivateEvidence } = await vite.ssrLoadModule(
  '/src/data/adapters/privateEvidenceAdapter.js',
);

after(async () => {
  await vite.close();
});

class MemoryStorage {
  #values = new Map();

  getItem(key) {
    return this.#values.has(key) ? this.#values.get(key) : null;
  }

  setItem(key, value) {
    this.#values.set(key, String(value));
  }

  removeItem(key) {
    this.#values.delete(key);
  }

  clear() {
    this.#values.clear();
  }
}

const applicationData = {
  description: 'Community first responder',
  skills: ['First aid'],
  operatingAreas: ['Central district'],
  assistanceTypes: ['First aid'],
  languages: ['English'],
  experience: 'First aid training',
  equipment: ['First aid kit'],
};

const setupApprovedVolunteer = async (volunteerId = 1) => {
  const volunteer = await getUserById(volunteerId);
  const admin = await getUserById(3);
  const { application } = await submitVolunteerApplication(
    volunteer,
    applicationData,
  );
  await reviewVolunteerApplication(admin, application.id, 'approved');
  return {
    volunteer: await getUserById(volunteerId),
    admin: await getUserById(3),
    application,
  };
};

const getOpenIncident = async () => {
  const incidents = await getAllIncidents();
  const incident = incidents.find(
    (item) =>
      !['resolved', 'rejected'].includes(
        String(item.status).trim().toLowerCase(),
      ),
  );
  assert.ok(incident, 'mock data should contain an actionable incident');
  return incident;
};

beforeEach(async () => {
  globalThis.localStorage = new MemoryStorage();
  await initializeUsers();
  await initializeIncidents();

  // The mock seed ships user #1 as an approved volunteer and user #2 as a pending
  // applicant. These tests drive the application flow themselves, so reset both
  // before building volunteer data.
  const seededUsers = JSON.parse(globalThis.localStorage.getItem('echo-safety-users'));
  for (const user of seededUsers) {
    if (user.id === 1 || user.id === 2) user.volunteerStatus = null;
  }
  globalThis.localStorage.setItem('echo-safety-users', JSON.stringify(seededUsers));

  await initializeVolunteerManagement();
  await initializeNotifications();
});

test('migrates legacy volunteer flags without inventing timestamps or availability', async () => {
  const users = JSON.parse(globalThis.localStorage.getItem('echo-safety-users'));
  users[0].volunteerStatus = 'approved';
  users[1].volunteerStatus = 'rejected';
  globalThis.localStorage.setItem('echo-safety-users', JSON.stringify(users));
  globalThis.localStorage.removeItem('echo-safety-volunteers');

  await initializeVolunteerManagement();
  const admin = await getUserById(3);
  const workspace = await getVolunteerWorkspace(admin);
  const legacyApplication = workspace.applications.find(
    (application) => Number(application.userId) === 2,
  );
  const legacyProfile = workspace.profiles.find(
    (profile) => Number(profile.userId) === 1,
  );

  assert.equal(legacyApplication.migrated, true);
  assert.equal(legacyApplication.submittedAt, null);
  assert.equal(legacyApplication.rejectionReason, null);
  assert.equal(legacyProfile.availability, 'unavailable');
  assert.equal(legacyProfile.createdAt, null);
});

test('keeps Admin notes private and records accurate incident activity', async () => {
  const incident = await getOpenIncident();
  const reporter = await getUserById(incident.reporterId);
  const admin = await getUserById(3);

  await assert.rejects(
    getAdminIncidentNotes(incident.id, reporter),
    /do not have permission/i,
  );
  await assert.rejects(
    addAdminIncidentNote(incident.id, 'Private note', reporter),
    /do not have permission/i,
  );

  const publicReporter = await getPublicReporterProfile(reporter.id);
  assert.deepEqual(Object.keys(publicReporter).sort(), ['avatarUrl', 'name']);
  const note = await addAdminIncidentNote(
    incident.id,
    'Coordinate with the regional response lead.',
    admin,
  );
  assert.equal(
    (await getAdminIncidentNotes(incident.id, admin))[0].id,
    note.id,
  );

  await assert.rejects(
    updateIncident(incident.id, { title: 'Unauthorized edit' }, reporter),
    /not allowed to edit/i,
  );
  await updateIncident(
    incident.id,
    { title: 'Updated incident title' },
    admin,
  );
  await updateIncidentStatus(
    incident.id,
    incident.status === 'Processing' ? 'Verified' : 'Processing',
    admin,
  );
  await updateIncidentSeverity(incident.id, 'High', admin);

  const updatedIncident = (await getAllIncidents()).find(
    (item) => item.id === incident.id,
  );
  const timeline = buildIncidentTimeline(updatedIncident);
  assert.deepEqual(buildIncidentTimeline({ id: 'without-history' }), []);
  assert.ok(timeline.some((event) => event.type === 'report_created'));
  assert.ok(timeline.some((event) => event.type === 'admin_report_updated'));
  assert.ok(timeline.some((event) => event.type === 'report_status_changed'));
  assert.ok(timeline.every((event) => !Number.isNaN(new Date(event.createdAt).getTime())));
  assert.equal(await deleteIncident(incident.id, admin), true);
  assert.deepEqual(await getIncidentAdminNotes(incident.id), []);
});

test('allows reporters to edit only their own pending incidents while admins retain access', async () => {
  const incidents = await getAllIncidents();
  const pendingIncident = incidents.find(
    (incident) =>
      String(incident.status).trim().toLowerCase() === 'pending',
  );
  assert.ok(pendingIncident, 'mock data should contain a pending incident');

  const reporter = await getUserById(pendingIncident.reporterId);
  const otherUser = await getUserById(
    pendingIncident.reporterId === 1 ? 2 : 1,
  );
  const admin = await getUserById(3);

  assert.equal(canEditIncident(pendingIncident, reporter), true);
  assert.equal(canEditIncident(pendingIncident, otherUser), false);
  assert.equal(canEditIncident({ ...pendingIncident, status: 'Verified' }, reporter), false);
  assert.equal(canEditIncident(pendingIncident, admin), true);

  await assert.rejects(
    updateIncident(pendingIncident.id, { title: 'Other user edit' }, otherUser),
    /not allowed to edit/i,
  );

  const reporterEdit = await updateIncident(
    pendingIncident.id,
    { title: 'Updated by report owner' },
    reporter,
  );
  assert.equal(reporterEdit.title, 'Updated by report owner');
  assert.equal(
    reporterEdit.activity.at(-1).type,
    'report_updated',
  );
  assert.equal(
    buildIncidentTimeline(reporterEdit).filter(
      (event) => event.type === 'admin_report_updated',
    ).length,
    0,
  );

  for (const status of ['Verified', 'Processing', 'Resolved', 'Rejected']) {
    await updateIncidentStatus(
      pendingIncident.id,
      status,
      admin,
      status === 'Rejected' ? 'Duplicate report' : '',
    );

    await assert.rejects(
      updateIncident(
        pendingIncident.id,
        { title: `Reporter edit while ${status}` },
        reporter,
      ),
      /not allowed to edit/i,
    );
  }

  const adminEdit = await updateIncident(
    pendingIncident.id,
    { title: 'Admin edit after review' },
    admin,
  );
  assert.equal(adminEdit.title, 'Admin edit after review');
  assert.equal(adminEdit.status, 'Rejected');
});

test('allows regular users to create reports and rejects Admin creation through both service methods', async () => {
  const reporter = await getUserById(1);
  const admin = await getUserById(3);
  const initialCount = (await getAllIncidents()).length;

  const createdIncident = await createIncident(
    {
      title: 'User-submitted report',
      description: 'A report submitted by a regular user.',
      type: 'flood',
      severity: 'Low',
      location: 'Casablanca',
      reporterId: reporter.id,
    },
    reporter,
  );
  assert.equal(createdIncident.reporterId, reporter.id);

  await assert.rejects(
    createIncident(
      { title: 'Admin report', severity: 'Low' },
      admin,
    ),
    /Only regular users can create incident reports/i,
  );
  await assert.rejects(
    createIncidentWithImages({ title: 'Admin report', severity: 'Low' }, [{}], admin),
    /Only regular users can create incident reports/i,
  );

  assert.equal((await getAllIncidents()).length, initialCount + 1);
});

test('enforces application review, rejection reasons, and resubmission history', async () => {
  const volunteer = await getUserById(1);
  const admin = await getUserById(3);
  const first = await submitVolunteerApplication(volunteer, applicationData);

  await assert.rejects(
    submitVolunteerApplication(volunteer, applicationData),
    /already exists/,
  );
  await assert.rejects(
    reviewVolunteerApplication(volunteer, first.application.id, 'approved'),
    /Only authorized administrators/,
  );
  await assert.rejects(
    reviewVolunteerApplication(admin, first.application.id, 'rejected'),
    /rejection reason is required/i,
  );

  await reviewVolunteerApplication(
    admin,
    first.application.id,
    'rejected',
    'Please provide current first-aid training details.',
  );
  const resubmission = await submitVolunteerApplication(
    await getUserById(1),
    applicationData,
  );
  await reviewVolunteerApplication(admin, resubmission.application.id, 'approved');

  const records = await getVolunteerRecords('applications');
  const profile = (await getVolunteerRecords('profiles')).find(
    (item) => Number(item.userId) === 1,
  );
  assert.equal(records.length, 2);
  assert.equal(records.find((item) => item.id === first.application.id).rejectionReason,
    'Please provide current first-aid training details.');
  assert.equal((await getUserById(1)).volunteerStatus, 'approved');
  assert.deepEqual(profile.skills, ['First aid']);
  assert.equal(profile.availability, 'unavailable');

  await assert.rejects(
    updateVolunteerProfile(await getUserById(1), {
      verification: { identityStatus: 'verified' },
    }),
    /cannot modify profile field/i,
  );
  await assert.rejects(
    updateVolunteerAvailability(await getUserById(3), 'available'),
    /Administrators cannot perform volunteer actions/,
  );
});

test('allows immediate evidence upload with the auth snapshot from before application submission', async () => {
  const volunteer = await getUserById(7);
  const { application } = await submitVolunteerApplication(
    volunteer,
    applicationData,
  );
  const evidenceFile = new Blob(['evidence'], { type: 'application/pdf' });

  if (!globalThis.indexedDB) {
    await assert.rejects(
      uploadVolunteerEvidence(
        volunteer,
        evidenceFile,
        'identity',
        'identity.pdf',
      ),
      /Private evidence storage requires IndexedDB/,
    );
    return;
  }

  const evidence = await uploadVolunteerEvidence(
    volunteer,
    evidenceFile,
    'identity',
    'identity.pdf',
  );
  try {
    const updatedApplication = (await getVolunteerRecords('applications')).find(
      (item) => item.id === application.id,
    );
    assert.ok(updatedApplication.evidenceIds.includes(evidence.id));
  } finally {
    await deletePrivateEvidence(evidence.id);
  }
});

test('enforces busy and suspended assignment rules, team links, and completion review', async () => {
  let { volunteer, admin } = await setupApprovedVolunteer();
  const incident = await getOpenIncident();

  await assert.rejects(
    createIncidentAssignments(admin, {
      incidentId: incident.id,
      volunteerIds: [volunteer.id],
      task: 'Check the access road',
    }),
    /override reason is required/,
  );

  const [assignment] = await createIncidentAssignments(admin, {
    incidentId: incident.id,
    volunteerIds: [volunteer.id],
    task: 'Check the access road',
    priority: 'high',
    overrideReason: 'Coordinate this task with the active response lead.',
  });
  assert.equal(assignment.overrideReason,
    'Coordinate this task with the active response lead.');

  await assert.rejects(
    createIncidentAssignments(admin, {
      incidentId: incident.id,
      volunteerIds: [volunteer.id],
      task: 'Deliver supplies',
    }),
    /override reason is required/,
  );

  const team = await createVolunteerTeam(admin, {
    name: 'Central response team',
    specialization: 'First aid',
    operatingAreas: ['Central district'],
    description: 'Local medical support',
    volunteerIds: [volunteer.id],
  });
  const [teamAssignment] = await createIncidentAssignments(admin, {
    incidentId: incident.id,
    teamId: team.id,
    task: 'Support field responders',
    overrideReason: 'Team lead confirmed capacity.',
  });
  assert.equal(teamAssignment.teamId, team.id);
  assert.equal(teamAssignment.volunteerId, volunteer.id);

  await setVolunteerSuspension(
    admin,
    volunteer.id,
    true,
    'Safety review in progress',
  );
  await assert.rejects(
    createIncidentAssignments(admin, {
      incidentId: incident.id,
      volunteerIds: [volunteer.id],
      task: 'New task',
      overrideReason: 'Not permitted to override suspension.',
    }),
    /suspended/i,
  );
  await setVolunteerSuspension(
    admin,
    volunteer.id,
    false,
    'Safety review completed',
  );

  await acceptAssignment(volunteer, assignment.id);
  await startAssignment(volunteer, assignment.id);
  const { completion } = await submitAssignmentCompletion(
    volunteer,
    assignment.id,
    { description: 'Access road checked and marked safe.' },
  );
  assert.equal(
    (await getVolunteerRecords('assignments')).find(
      (item) => item.id === assignment.id,
    ).status,
    'completion_pending',
  );
  await assert.rejects(
    reviewAssignmentCompletion(admin, completion.id, 'changes_requested'),
    /required/,
  );
  await reviewAssignmentCompletion(
    admin,
    completion.id,
    'changes_requested',
    'Add the time the inspection was completed.',
  );
  const followUp = await submitAssignmentCompletion(
    volunteer,
    assignment.id,
    { description: 'Inspection completed at 14:20 local time.' },
  );
  await reviewAssignmentCompletion(admin, followUp.completion.id, 'confirmed');

  const records = await getVolunteerRecords('assignments');
  assert.equal(
    records.find((item) => item.id === assignment.id).status,
    'completed',
  );
  const metrics = await getVolunteerMetrics(admin);
  assert.equal(metrics.completedAssignments, 1);
  assert.ok(metrics.lastActivityByVolunteer.some((item) => item.userId === volunteer.id));
  const activity = await getVolunteerActivity(admin, volunteer.id);
  assert.ok(activity.events.some((event) => event.kind === 'completion'));

  const incidentEventTypes = (await getVolunteerRecords('incidentEvents'))
    .filter((event) => String(event.incidentId) === String(incident.id))
    .map((event) => event.type);
  assert.ok(incidentEventTypes.includes('volunteer_assigned'));
  assert.ok(incidentEventTypes.includes('assignment_accepted'));
  assert.ok(incidentEventTypes.includes('assignment_started'));
  assert.ok(incidentEventTypes.includes('task_completion_submitted'));
  assert.ok(incidentEventTypes.includes('completion_changes_requested'));
  assert.ok(incidentEventTypes.includes('task_completed'));

  const volunteerWorkspace = await getVolunteerWorkspace(volunteer);
  assert.ok(
    volunteerWorkspace.incidentEvents.every(
      (event) => Number(event.volunteerId) === Number(volunteer.id),
    ),
  );
});

test('converts an accepted assistance offer to an assignment and prevents duplicates', async () => {
  const { volunteer, admin } = await setupApprovedVolunteer();
  const incident = await getOpenIncident();
  await updateVolunteerAvailability(volunteer, 'available');
  const offer = await submitAssistanceOffer(volunteer, {
    incidentId: incident.id,
    type: 'First aid',
    description: 'I can provide first aid support at the scene.',
    resources: 'First aid kit',
  });

  await assert.rejects(
    submitAssistanceOffer(volunteer, {
      incidentId: incident.id,
      type: 'First aid',
      description: 'Duplicate offer',
    }),
    /active offer/,
  );

  const result = await reviewAssistanceOffer(admin, offer.id, 'accepted');
  assert.equal(result.offer.status, 'accepted');
  assert.equal(result.assignment.sourceOfferId, offer.id);
  assert.equal(result.assignment.status, 'assigned');
  const events = (await getVolunteerRecords('incidentEvents'))
    .filter((event) => event.offerId === offer.id)
    .map((event) => event.type);
  assert.deepEqual(events.sort(), [
    'volunteer_assigned',
    'volunteer_offer_accepted',
    'volunteer_offer_submitted',
  ]);
});

test('rolls back incident-review preparation or preserves records after review cancellation', async () => {
  const { volunteer, admin } = await setupApprovedVolunteer();
  const incident = await getOpenIncident();
  const [assignment] = await createIncidentAssignments(admin, {
    incidentId: incident.id,
    volunteerIds: [volunteer.id],
    task: 'Check nearby homes',
    overrideReason: 'Coordinate initial response coverage.',
  });

  const prepared = await flagIncidentForVolunteerReview(
    admin,
    incident,
    'Incident status changed to resolved.',
  );
  assert.equal(
    (await getVolunteerRecords('assignments')).find(
      (item) => item.id === assignment.id,
    ).requiresAdminReview,
    true,
  );
  await rollbackIncidentVolunteerReview(prepared);
  assert.equal(
    (await getVolunteerRecords('assignments')).find(
      (item) => item.id === assignment.id,
    ).requiresAdminReview,
    false,
  );

  await flagIncidentForVolunteerReview(
    admin,
    incident,
    'Incident was permanently deleted.',
  );
  await resolveIncidentVolunteerReview(
    admin,
    incident.id,
    'cancel',
    'Report was deleted; close the related volunteer task.',
  );
  const records = await getVolunteerRecords('assignments');
  assert.equal(records.find((item) => item.id === assignment.id).status, 'cancelled');
  assert.equal(records.find((item) => item.id === assignment.id).incidentId, incident.id);
  assert.equal((await getVolunteerRecords('incidentReviews'))[0].status, 'resolved');
});

test('uses the existing notification store with recipient and event deduplication', async () => {
  const applicationEvent = {
    type: 'application_submitted',
    eventKey: 'application:sample:submitted',
    message: 'A new volunteer application is ready for review.',
    metadata: { applicationId: 'sample' },
  };
  const first = await createVolunteerEventNotifications(applicationEvent);
  const duplicate = await createVolunteerEventNotifications(applicationEvent);

  assert.deepEqual(
    first.map((notification) => notification.userId).sort(),
    [3, 4],
  );
  assert.deepEqual(duplicate, []);
  assert.equal((await getNotificationsByRecipient(3)).length, 1);
  assert.equal((await getNotificationsByRecipient(4)).length, 1);
  assert.equal((await getNotificationsByRecipient(1)).length, 0);

  const inactiveUsers = JSON.parse(
    globalThis.localStorage.getItem('echo-safety-users'),
  );
  inactiveUsers.find((item) => item.id === 2).isActive = false;
  globalThis.localStorage.setItem(
    'echo-safety-users',
    JSON.stringify(inactiveUsers),
  );
  const inactiveNotice = await createVolunteerEventNotifications({
    type: 'application_approved',
    eventKey: 'application:inactive:approved',
    volunteerId: 2,
    message: 'This account should not be notified.',
  });
  assert.deepEqual(inactiveNotice, []);
});

test('maps incident severity to distinct notification surfaces and team-chat routes', () => {
  const levels = ['Low', 'Moderate', 'High', 'Critical'];
  const styles = levels.map((severity) =>
    getSeverityStyles(
      getNotificationSeverity({
        incidentId: 12,
        metadata: { severity },
      }),
    ),
  );

  assert.equal(new Set(styles.map((style) => style.card)).size, levels.length);
  assert.equal(new Set(styles.map((style) => style.details)).size, levels.length);
  assert.ok(styles.every((style) => style.badge.includes('text-')));
  assert.deepEqual(
    styles.map((style) => style.icon),
    [Info, AlertCircle, AlertTriangle, Siren],
  );
  assert.equal(
    getNotificationPresentation({ type: 'new_report' }).icon,
    AlertTriangle,
  );
  assert.equal(
    getNotificationPresentation({ type: 'report_approved' }).icon,
    FileCheck,
  );
  assert.equal(
    getNotificationPresentation({ type: 'report_rejected' }).icon,
    FileX,
  );
  assert.equal(
    getNotificationPresentation({ type: 'team_message' }).icon,
    MessageCircle,
  );
  assert.equal(
    getNotificationPresentation({
      type: 'volunteer_team_membership_added',
    }).icon,
    UserPlus,
  );
  assert.equal(
    getNotificationPresentation({
      type: 'volunteer_application_approved',
    }).icon,
    UserCheck,
  );
  assert.equal(
    getNotificationPresentation({
      type: 'volunteer_application_rejected',
    }).icon,
    UserX,
  );
  assert.equal(
    getNotificationPresentation({
      type: 'volunteer_completion_confirmed',
    }).icon,
    CheckCircle,
  );
  assert.equal(
    getNotificationPresentation({ type: 'report_status_changed' }).icon,
    RefreshCw,
  );
  assert.equal(
    getNotificationPresentation({
      type: 'volunteer_assignment_created',
    }).icon,
    ClipboardList,
  );
  assert.equal(
    getNotificationPresentation({
      type: 'volunteer_availability_changed',
    }).icon,
    CalendarCheck,
  );
  assert.equal(
    getNotificationPresentation({ type: 'unrecognized_event' }).icon,
    Bell,
  );
  assert.equal(
    getNotificationSeverity({
      type: 'volunteer_assignment_created',
      metadata: { severity: 'Critical' },
    }),
    null,
  );
  assert.equal(
    getNotificationNavigationPath({
      type: 'team_message',
      metadata: { teamId: 'team/one' },
    }),
    '/assistance?teamId=team%2Fone',
  );
  assert.equal(
    getNotificationNavigationPath({
      type: 'team_message',
      metadata: {},
    }),
    null,
  );
  assert.equal(
    getNotificationNavigationPath(
      { type: 'report_rejected', incidentId: 42 },
      { role: 'admin' },
    ),
    '/admin/reports?incidentId=42',
  );
  assert.equal(
    getNotificationNavigationPath(
      { type: 'report_rejected', incidentId: 42 },
      { role: 'user' },
    ),
    '/reports/42',
  );
  assert.equal(
    getNotificationNavigationPath({
      type: 'report_deleted',
      incidentId: 42,
    }),
    null,
  );
  assert.equal(
    getNotificationNavigationPath(
      {
        type: 'application_submitted',
        metadata: { applicationId: 'app-3' },
      },
      { role: 'admin' },
    ),
    '/admin/volunteers?tab=applications&applicationId=app-3',
  );
  assert.equal(
    getNotificationNavigationPath(
      { type: 'offer_accepted', metadata: { offerId: 'offer-9' } },
      { role: 'user' },
    ),
    '/assistance?offerId=offer-9',
  );
  assert.equal(
    getNotificationNavigationPath(
      { type: 'completion_submitted', metadata: { completionId: 'done-7' } },
      { role: 'admin' },
    ),
    '/admin/volunteers?tab=completions&completionId=done-7',
  );
  assert.equal(
    getNotificationNavigationPath({
      type: 'team_membership_added',
      metadata: { teamId: 'team-2' },
    }),
    '/assistance?teamId=team-2&view=details',
  );
  assert.equal(
    getNotificationNavigationPath(
      {
        type: 'incident_assistance_review',
        metadata: { reviewId: 'review-4', incidentId: 23 },
      },
      { role: 'admin' },
    ),
    '/assistance?reviewId=review-4&incidentId=23',
  );
});

test('notifies current teammates and admins about messages, prevents duplicates, and marks chat notifications read', async () => {
  const { volunteer, admin } = await setupApprovedVolunteer(1);
  const { volunteer: teammate } = await setupApprovedVolunteer(2);
  const team = await createVolunteerTeam(admin, {
    name: 'Central response team',
    specialization: 'First aid',
    operatingAreas: ['Central district'],
    description: 'Local medical support',
    volunteerIds: [volunteer.id, teammate.id],
  });

  const volunteerMessage = await sendVolunteerTeamMessage(
    volunteer,
    team.id,
    'North supply point is ready for distribution.',
  );
  const notifications =
    await createTeamMessageNotifications(volunteerMessage);
  // Admin-side recipients are everyone with volunteer-management permission:
  // the Super Administrator (#3) and the Operations Manager (#4).
  const operationsManager = await getUserById(4);
  assert.deepEqual(
    notifications.map((notification) => notification.userId).sort(),
    [admin.id, operationsManager.id, teammate.id].sort(),
  );
  assert.ok(
    notifications.every(
      (notification) =>
        notification.type === 'team_message' &&
        notification.title.includes(team.name) &&
        notification.message.includes(volunteer.name) &&
        notification.metadata.teamId === team.id &&
        notification.metadata.messageId === volunteerMessage.id,
    ),
  );
  assert.deepEqual(
    await createTeamMessageNotifications(volunteerMessage),
    [],
  );

  for (const recipient of [admin, teammate]) {
    const changedIds = await markTeamChatNotificationsRead(
      recipient,
      team.id,
    );
    assert.deepEqual(
      changedIds,
      notifications
        .filter((notification) => notification.userId === recipient.id)
        .map((notification) => notification.id),
    );
    assert.ok(
      (await getNotificationsByRecipient(recipient.id)).every(
        (notification) => notification.isRead,
      ),
    );
  }

  await updateVolunteerTeamMember(admin, team.id, teammate.id, 'remove');
  await assert.rejects(
    getVolunteerTeamMessages(teammate, team.id),
    /do not have access/i,
  );
  await assert.rejects(
    markTeamChatNotificationsRead(teammate, team.id),
    /do not have access/i,
  );

  const adminMessage = await sendVolunteerTeamMessage(
    admin,
    team.id,
    'Keep the north route clear.',
  );
  const adminNotifications =
    await createTeamMessageNotifications(adminMessage);
  // The sender is excluded; the other admin-side user (Operations Manager) is notified.
  assert.deepEqual(
    adminNotifications.map((notification) => notification.userId).sort(),
    [volunteer.id, operationsManager.id].sort(),
  );
});

test('migrates existing volunteer storage to include team messages and incident events', async () => {
  const stored = JSON.parse(
    globalThis.localStorage.getItem('echo-safety-volunteers'),
  );
  const applications = stored.applications;
  stored.version = 1;
  delete stored.teamMessages;
  globalThis.localStorage.setItem(
    'echo-safety-volunteers',
    JSON.stringify(stored),
  );

  await initializeVolunteerManagement();

  const migrated = JSON.parse(
    globalThis.localStorage.getItem('echo-safety-volunteers'),
  );
  assert.equal(migrated.version, 4);
  assert.deepEqual(migrated.teamMessages, []);
  assert.deepEqual(migrated.incidentEvents, []);
  assert.deepEqual(migrated.applications, applications);
});

test('persists isolated team chats and revokes removed-member access without deleting history', async () => {
  const { volunteer, admin } = await setupApprovedVolunteer();
  const { volunteer: otherVolunteer } = await setupApprovedVolunteer(2);
  const team = await createVolunteerTeam(admin, {
    name: 'Central response team',
    specialization: 'First aid',
    operatingAreas: ['Central district'],
    description: 'Local medical support',
    volunteerIds: [volunteer.id],
  });
  const volunteerMessage = await sendVolunteerTeamMessage(
    volunteer,
    team.id,
    'I am at the north supply point.',
  );
  const adminMessage = await sendVolunteerTeamMessage(
    admin,
    team.id,
    'Copy that. Keep the access lane clear.',
  );
  const otherTeam = await createVolunteerTeam(admin, {
    name: 'Coastal response team',
    specialization: 'Logistics',
    operatingAreas: ['Coast'],
    description: '',
    volunteerIds: [otherVolunteer.id],
  });
  await sendVolunteerTeamMessage(
    otherVolunteer,
    otherTeam.id,
    'Coastal team message.',
  );

  assert.equal(volunteerMessage.teamId, team.id);
  assert.equal(volunteerMessage.senderId, volunteer.id);
  assert.equal(volunteerMessage.senderRole, 'user');
  assert.ok(volunteerMessage.createdAt);
  assert.equal(adminMessage.senderId, admin.id);
  assert.equal(adminMessage.senderRole, 'admin');
  assert.equal(adminMessage.senderName, admin.name);

  await assert.rejects(
    getVolunteerTeamMessages(otherVolunteer, team.id),
    /do not have access/i,
  );
  await assert.rejects(
    sendVolunteerTeamMessage(otherVolunteer, team.id, 'Unauthorized'),
    /do not have access/i,
  );

  const teamMessages = await getVolunteerTeamMessages(admin, team.id);
  const otherTeamMessages = await getVolunteerTeamMessages(admin, otherTeam.id);
  assert.equal(teamMessages.length, 2);
  assert.deepEqual(
    new Set(teamMessages.map((message) => message.content)),
    new Set([
      volunteerMessage.content,
      adminMessage.content,
    ]),
  );
  assert.equal(otherTeamMessages.length, 1);
  assert.equal(otherTeamMessages[0].teamId, otherTeam.id);

  await updateVolunteerTeamMember(admin, team.id, volunteer.id, 'remove');
  await assert.rejects(
    getVolunteerTeamMessages(volunteer, team.id),
    /do not have access/i,
  );
  await assert.rejects(
    sendVolunteerTeamMessage(volunteer, team.id, 'Access should be revoked'),
    /do not have access/i,
  );
  assert.equal((await getVolunteerTeamMessages(admin, team.id)).length, 2);

  await initializeVolunteerManagement();
  assert.equal((await getVolunteerTeamMessages(admin, team.id)).length, 2);
  assert.equal((await getVolunteerRecords('teamMessages')).length, 3);
});

test('allows admins to delete only messages belonging to the selected team', async () => {
  const admin = await getUserById(3);
  const volunteer = await getUserById(1);
  const team = await createVolunteerTeam(admin, {
    name: 'Central response team',
    specialization: 'First aid',
    operatingAreas: ['Central district'],
    description: 'Local medical support',
    volunteerIds: [],
  });
  const otherTeam = await createVolunteerTeam(admin, {
    name: 'Coastal response team',
    specialization: 'Logistics',
    operatingAreas: ['Coast'],
    description: '',
    volunteerIds: [],
  });
  const targetMessage = await sendVolunteerTeamMessage(
    admin,
    team.id,
    'Remove this message.',
  );
  const otherTeamMessage = await sendVolunteerTeamMessage(
    admin,
    otherTeam.id,
    'Keep this other team message.',
  );

  await assert.rejects(
    deleteVolunteerTeamMessage(volunteer, team.id, targetMessage.id),
    /permission/i,
  );
  await assert.rejects(
    deleteVolunteerTeamMessage(admin, otherTeam.id, targetMessage.id),
    /message not found/i,
  );
  await assert.rejects(
    deleteVolunteerTeamMessage(admin, team.id, ''),
    /invalid team message ID/i,
  );
  await assert.rejects(
    deleteVolunteerTeamMessage(admin, team.id, 'missing-message-id'),
    /message not found/i,
  );
  assert.equal((await getVolunteerTeamMessages(admin, team.id)).length, 1);
  assert.equal((await getVolunteerTeamMessages(admin, otherTeam.id)).length, 1);

  const deletedMessage = await deleteVolunteerTeamMessage(
    admin,
    team.id,
    targetMessage.id,
  );
  assert.equal(deletedMessage.id, targetMessage.id);
  assert.deepEqual(await getVolunteerTeamMessages(admin, team.id), []);
  assert.equal(
    (await getVolunteerTeamMessages(admin, otherTeam.id))[0].id,
    otherTeamMessage.id,
  );
});

test('preserves team chat when deactivated, restores it on reactivation, and removes linked data on deletion', async () => {
  const { volunteer, admin } = await setupApprovedVolunteer();
  const incident = await getOpenIncident();
  const team = await createVolunteerTeam(admin, {
    name: 'Central response team',
    specialization: 'First aid',
    operatingAreas: ['Central district'],
    description: 'Local medical support',
    volunteerIds: [volunteer.id],
  });
  const [assignment] = await createIncidentAssignments(admin, {
    incidentId: incident.id,
    teamId: team.id,
    task: 'Support field responders',
    overrideReason: 'The team lead confirmed the volunteer is available.',
  });
  const message = await sendVolunteerTeamMessage(
    volunteer,
    team.id,
    'Team status update.',
  );
  await createTeamMessageNotifications(message);

  await assert.rejects(
    deleteVolunteerTeam(volunteer, team.id),
    /do not have permission/i,
  );
  await deactivateVolunteerTeam(admin, team.id);
  assert.equal(
    (await getVolunteerRecords('teams')).find((item) => item.id === team.id)
      .isActive,
    false,
  );
  assert.equal((await getVolunteerTeamMessages(volunteer, team.id)).length, 1);
  await assert.rejects(
    sendVolunteerTeamMessage(volunteer, team.id, 'Should not be sent.'),
    /inactive team/i,
  );

  await reactivateVolunteerTeam(admin, team.id);
  assert.equal(
    (await getVolunteerRecords('teams')).find((item) => item.id === team.id)
      .isActive,
    true,
  );
  assert.equal((await getVolunteerTeamMessages(volunteer, team.id)).length, 1);

  const deletion = await deleteVolunteerTeam(admin, team.id);
  assert.equal(deletion.removedMessages, 1);
  assert.equal(deletion.removedNotifications, 2); // admin + operations manager
  assert.equal(
    (await getVolunteerRecords('teams')).some((item) => item.id === team.id),
    false,
  );
  assert.equal(
    (await getVolunteerRecords('teamMessages')).some(
      (item) => item.teamId === team.id,
    ),
    false,
  );
  const detachedAssignment = (await getVolunteerRecords('assignments')).find(
    (item) => item.id === assignment.id,
  );
  assert.equal(detachedAssignment.teamId, null);
  assert.equal(detachedAssignment.teamSnapshot.id, team.id);
  assert.equal(
    (await getNotificationsByRecipient(admin.id)).some(
      (item) => item.metadata?.teamId === team.id,
    ),
    false,
  );
});

test('sends assignment-start notifications to admins once with mission details', async () => {
  const { volunteer, admin } = await setupApprovedVolunteer();
  const event = {
    type: 'assignment_started',
    volunteerId: volunteer.id,
    eventKey: 'assignment:test-started',
    incidentId: 1,
    message: 'Started a mission.',
    metadata: {
      assignmentId: 'assignment-test',
      task: 'Deliver supplies',
      incidentTitle: 'Supply request',
      volunteerName: volunteer.name,
    },
  };

  const created = await createVolunteerEventNotifications(event);
  assert.equal(
    created.filter((item) => item.userId === admin.id).length,
    1,
  );
  assert.equal(
    created.some((item) => item.userId === volunteer.id),
    false,
  );
  assert.equal(created[0].metadata.task, 'Deliver supplies');
  assert.deepEqual(await createVolunteerEventNotifications(event), []);
});

test('notifies only the volunteer added to a team and deduplicates the event', async () => {
  const { volunteer, admin } = await setupApprovedVolunteer();
  const team = await createVolunteerTeam(admin, {
    name: 'Central response team',
    specialization: 'First aid',
    operatingAreas: ['Central district'],
    description: '',
    volunteerIds: [],
  });
  const updatedTeam = await updateVolunteerTeamMember(
    admin,
    team.id,
    volunteer.id,
    'add',
  );
  const joinedAt = updatedTeam.updatedAt;
  const event = {
    type: 'team_membership_added',
    volunteerId: volunteer.id,
    eventKey: `team:${team.id}:member:${volunteer.id}:added:${joinedAt}`,
    message: `You were added to "${team.name}" on ${joinedAt}.`,
    metadata: {
      teamId: team.id,
      teamName: team.name,
      membership: { status: 'active', joinedAt },
    },
  };
  const created = await createVolunteerEventNotifications(event);

  assert.equal(created.length, 1);
  assert.equal(created[0].userId, volunteer.id);
  assert.equal(created[0].type, 'volunteer_team_membership_added');
  assert.equal(created[0].metadata.teamName, team.name);
  assert.equal((await getNotificationsByRecipient(admin.id)).length, 0);
  assert.deepEqual(await createVolunteerEventNotifications(event), []);
});
