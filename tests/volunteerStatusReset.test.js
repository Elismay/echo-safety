import assert from 'node:assert/strict';
import { after, beforeEach, test } from 'node:test';
import { createServer } from 'vite';

const vite = await createServer({
  configFile: false,
  appType: 'custom',
  logLevel: 'error',
  server: { middlewareMode: true },
});
const [
  { getUserById, initializeUsers, login },
  { getVolunteerRecords, initializeVolunteerData, upsertVolunteerRecords },
  { resetVolunteerMembership, reviewVolunteerApplication, submitVolunteerApplication },
  { updateManagedUser },
  { getVolunteerTeamMessages, submitAssistanceOffer },
] = await Promise.all([
  vite.ssrLoadModule('/src/data/adapters/usersAdapter.js'),
  vite.ssrLoadModule('/src/data/adapters/volunteersAdapter.js'),
  vite.ssrLoadModule('/src/services/volunteersService.js'),
  vite.ssrLoadModule('/src/services/authService.js'),
  vite.ssrLoadModule('/src/services/assistanceService.js'),
]);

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

beforeEach(async () => {
  globalThis.localStorage = new MemoryStorage();
  await initializeUsers();
  await initializeVolunteerData(
    JSON.parse(globalThis.localStorage.getItem('echo-safety-users')),
  );
  await login('admin@example.com', 'admin123');
});

test('rejecting an approved user revokes memberships and supports a clean reapplication', async () => {
  const legacyUsers = JSON.parse(
    globalThis.localStorage.getItem('echo-safety-users'),
  );
  legacyUsers.find((user) => Number(user.id) === 1).volunteerStatus = 'Approved';
  globalThis.localStorage.setItem(
    'echo-safety-users',
    JSON.stringify(legacyUsers),
  );
  await initializeUsers();
  assert.equal((await getUserById(1)).volunteerStatus, 'approved');

  const admin = await getUserById(3);
  const staleApprovedUser = await getUserById(1);
  const team = {
    id: 'team-one',
    name: 'Search and rescue',
    specialization: 'Rescue',
    volunteerIds: [1, 2],
    isActive: true,
  };
  const secondTeam = {
    id: 'team-two',
    name: 'Medical response',
    specialization: 'Medical',
    volunteerIds: [1, 3],
    isActive: true,
  };
  const originalMessages = [
    {
      id: 'message-one',
      teamId: team.id,
      senderId: 2,
      content: 'Keep the team informed.',
    },
    {
      id: 'message-two',
      teamId: secondTeam.id,
      senderId: 3,
      content: 'Medical team is ready.',
    },
  ];
  const profile = (await getVolunteerRecords('profiles')).find(
    (item) => Number(item.userId) === 1,
  );
  const originalProfile = {
    ...profile,
    description: 'Experienced first responder',
    availability: 'available',
  };
  await upsertVolunteerRecords({ profiles: [originalProfile] });
  const originalAssignments = [
    {
      id: 'active-assignment',
      volunteerId: 1,
      teamId: team.id,
      status: 'assigned',
    },
    {
      id: 'completion-assignment',
      volunteerId: 1,
      teamId: team.id,
      status: 'completion_pending',
    },
    {
      id: 'completed-assignment',
      volunteerId: 1,
      teamId: team.id,
      status: 'completed',
    },
    {
      id: 'other-volunteer-assignment',
      volunteerId: 2,
      teamId: team.id,
      status: 'assigned',
    },
  ];
  await upsertVolunteerRecords({
    teams: [team, secondTeam],
    teamMessages: originalMessages,
    applications: [{
      id: 'legacy-pending-application',
      userId: 1,
      status: 'Pending',
      submittedAt: '2025-01-01T00:00:00.000Z',
      rejectionReason: null,
    }],
    assignments: originalAssignments,
    offers: [
      { id: 'pending-offer', volunteerId: 1, status: 'pending' },
      { id: 'accepted-offer', volunteerId: 1, status: 'accepted' },
      { id: 'other-volunteer-offer', volunteerId: 2, status: 'pending' },
    ],
    completions: [{
      id: 'pending-completion',
      assignmentId: 'completion-assignment',
      reviewStatus: 'pending',
    }],
  });
  const legacyVolunteerState = JSON.parse(
    globalThis.localStorage.getItem('echo-safety-volunteers'),
  );
  legacyVolunteerState.version = 3;
  legacyVolunteerState.applications = legacyVolunteerState.applications.map(
    (application) =>
      application.id === 'legacy-pending-application'
        ? { ...application, status: 'Pending' }
        : Number(application.userId) === 1
          ? { ...application, status: 'Approved' }
          : application,
  );
  globalThis.localStorage.setItem(
    'echo-safety-volunteers',
    JSON.stringify(legacyVolunteerState),
  );

  await updateManagedUser(1, {
    volunteerStatus: 'rejected',
    rejectionReason: 'Volunteer membership requirements were not maintained.',
  });

  await initializeUsers();
  const rejectedUser = await getUserById(1);
  assert.equal(rejectedUser.role, 'user');
  assert.equal(rejectedUser.volunteerStatus, 'rejected');
  const applications = await getVolunteerRecords('applications');
  assert.equal(
    applications.find((application) => Number(application.userId) === 1).status,
    'rejected',
  );
  assert.equal(
    applications.find((application) => Number(application.userId) === 1)
      .rejectionReason,
    'Volunteer membership requirements were not maintained.',
  );
  const profiles = await getVolunteerRecords('profiles');
  const rejectedProfile = profiles.find(
    (item) => Number(item.userId) === 1,
  );
  assert.equal(rejectedProfile.description, originalProfile.description);
  assert.deepEqual(rejectedProfile.skills, originalProfile.skills);
  assert.equal(rejectedProfile.availability, 'unavailable');
  assert.equal(
    JSON.parse(globalThis.localStorage.getItem('echo-safety-volunteers')).version,
    4,
  );
  assert.equal(
    applications.find(
      (application) => application.id === 'legacy-pending-application',
    ).status,
    'rejected',
  );

  const teams = await getVolunteerRecords('teams');
  assert.deepEqual(teams.find((item) => item.id === team.id).volunteerIds, [2]);
  assert.deepEqual(
    teams.find((item) => item.id === secondTeam.id).volunteerIds,
    [3],
  );
  assert.deepEqual(await getVolunteerRecords('teamMessages'), originalMessages);

  const assignments = await getVolunteerRecords('assignments');
  assert.equal(
    assignments.find((item) => item.id === 'active-assignment').status,
    'cancelled',
  );
  assert.equal(
    assignments.find((item) => item.id === 'active-assignment').teamId,
    null,
  );
  assert.equal(
    assignments.find((item) => item.id === 'completed-assignment').teamId,
    null,
  );
  assert.equal(
    assignments.find((item) => item.id === 'other-volunteer-assignment').status,
    'assigned',
  );
  assert.equal(
    (await getVolunteerRecords('offers')).find(
      (offer) => offer.id === 'pending-offer',
    ).status,
    'cancelled',
  );
  assert.equal(
    (await getVolunteerRecords('completions')).find(
      (completion) => completion.id === 'pending-completion',
    ).reviewStatus,
    'cancelled',
  );

  await assert.rejects(
    submitAssistanceOffer(rejectedUser, {}),
    /Only approved volunteers can perform this action/,
  );
  await assert.rejects(
    submitAssistanceOffer(staleApprovedUser, {}),
    /Only approved volunteers can perform this action/,
  );
  await assert.rejects(
    getVolunteerTeamMessages(rejectedUser, team.id),
    /do not have access to this team chat/,
  );

  const { application: newApplication } = await submitVolunteerApplication(
    rejectedUser,
    applicationData,
  );
  assert.equal(newApplication.status, 'pending');
  const pendingUser = await getUserById(1);
  assert.equal(pendingUser.volunteerStatus, 'pending');
  await assert.rejects(
    submitAssistanceOffer(pendingUser, {}),
    /Only approved volunteers can perform this action/,
  );

  await reviewVolunteerApplication(admin, newApplication.id, 'approved');
  const reapprovedUser = await getUserById(1);
  assert.equal(reapprovedUser.volunteerStatus, 'approved');
  assert.deepEqual(
    (await getVolunteerRecords('teams')).find((item) => item.id === team.id)
      .volunteerIds,
    [2],
  );
  assert.deepEqual(
    (await getVolunteerRecords('teams')).find(
      (item) => item.id === secondTeam.id,
    ).volunteerIds,
    [3],
  );
  assert.deepEqual(
    (await getVolunteerRecords('profiles')).find(
      (profile) => Number(profile.userId) === 1,
    ).skills,
    applicationData.skills,
  );
  assert.equal(
    (await getVolunteerRecords('profiles')).find(
      (item) => Number(item.userId) === 1,
    ).description,
    applicationData.description,
  );
  await assert.rejects(
    getVolunteerTeamMessages(reapprovedUser, team.id),
    /do not have access to this team chat/,
  );
});

test('requires a rejection reason and leaves membership unchanged when absent', async () => {
  await assert.rejects(
    updateManagedUser(1, { volunteerStatus: 'rejected' }),
    /A rejection reason is required/,
  );

  assert.equal((await getUserById(1)).volunteerStatus, 'approved');
});

test('repairs stale applications and team memberships when rejected status is saved again', async () => {
  await updateManagedUser(1, {
    volunteerStatus: 'rejected',
    rejectionReason: 'Previous rejection reason.',
  });
  await upsertVolunteerRecords({
    applications: [{
      id: 'stale-approved-application',
      userId: 1,
      status: 'Approved',
      rejectionReason: null,
    }],
    teams: [{
      id: 'stale-membership-team',
      name: 'Stale membership team',
      volunteerIds: [1, 2],
    }],
  });

  await updateManagedUser(1, { volunteerStatus: 'rejected' });

  const applications = await getVolunteerRecords('applications');
  const staleApplication = applications.find(
    (application) => application.id === 'stale-approved-application',
  );
  assert.equal(staleApplication.status, 'rejected');
  assert.equal(staleApplication.rejectionReason, 'Previous rejection reason.');
  assert.deepEqual(
    (await getVolunteerRecords('teams')).find(
      (team) => team.id === 'stale-membership-team',
    ).volunteerIds,
    [2],
  );
  assert.equal((await getUserById(1)).role, 'user');
  assert.equal((await getUserById(1)).volunteerStatus, 'rejected');
});

test('offers rollback support for user-update failures after membership reset', async () => {
  const admin = await getUserById(3);
  await upsertVolunteerRecords({
    teams: [{
      id: 'rollback-team',
      name: 'Rollback team',
      volunteerIds: [1],
    }],
  });

  const rollback = await resetVolunteerMembership(
    admin,
    1,
    'Temporary rejection.',
  );
  assert.deepEqual(
    (await getVolunteerRecords('teams'))[0].volunteerIds,
    [],
  );
  await rollback();
  assert.deepEqual(
    (await getVolunteerRecords('teams'))[0].volunteerIds,
    [1],
  );
  assert.equal(
    (await getVolunteerRecords('profiles')).some(
      (profile) => Number(profile.userId) === 1,
    ),
    true,
  );
});
