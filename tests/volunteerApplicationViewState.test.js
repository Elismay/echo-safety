import assert from 'node:assert/strict';
import test from 'node:test';
import { getVolunteerApplicationViewState } from '../src/utils/volunteerApplicationViewState.js';
import { canAccessVolunteerWorkspace } from '../src/utils/permissions.js';

test('shows the application wizard when the user has not applied', () => {
  assert.deepEqual(getVolunteerApplicationViewState(null, null), {
    status: null,
    isApproved: false,
    isPending: false,
    isRejected: false,
    showApplicationWizard: true,
  });
});

test('hides application and approved interfaces while an application is pending', () => {
  assert.deepEqual(getVolunteerApplicationViewState('pending', 'Pending'), {
    status: 'pending',
    isApproved: false,
    isPending: true,
    isRejected: false,
    showApplicationWizard: false,
  });
});

test('shows the approved interface and resolves stale pending auth state', () => {
  assert.deepEqual(getVolunteerApplicationViewState('pending', 'Approved'), {
    status: 'approved',
    isApproved: true,
    isPending: false,
    isRejected: false,
    showApplicationWizard: false,
  });
});

test('shows rejection and allows reapplication', () => {
  assert.deepEqual(getVolunteerApplicationViewState('rejected', 'rejected'), {
    status: 'rejected',
    isApproved: false,
    isPending: false,
    isRejected: true,
    showApplicationWizard: true,
  });
});

test('does not let a stale approved application override a rejected account', () => {
  assert.deepEqual(getVolunteerApplicationViewState('Rejected', 'Approved'), {
    status: 'rejected',
    isApproved: false,
    isPending: false,
    isRejected: true,
    showApplicationWizard: true,
  });
});

test('uses one normalized authorization rule for volunteer workspace access', () => {
  assert.equal(
    canAccessVolunteerWorkspace({
      id: 1,
      role: 'user',
      volunteerStatus: 'Rejected',
    }),
    false,
  );
  assert.equal(
    canAccessVolunteerWorkspace({
      id: 1,
      role: 'user',
      volunteerStatus: 'Pending',
    }),
    false,
  );
  assert.equal(
    canAccessVolunteerWorkspace({
      id: 1,
      role: 'user',
      volunteerStatus: 'Approved',
    }),
    true,
  );
  assert.equal(
    canAccessVolunteerWorkspace({
      id: 3,
      role: 'admin',
      volunteerStatus: null,
    }),
    true,
  );
});
