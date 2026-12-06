import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { VolunteersContext } from './volunteersContext';
import { useAuth } from '../hooks/useAuth';
import { useNotifications } from './notificationsContext';
import { hasPermission, PERMISSIONS } from '../utils/permissions';
import { resolveVolunteerStatus } from '../utils/volunteerApplicationViewState';
import {
  getVolunteerActivity as serviceGetVolunteerActivity,
  getAuthorizedVolunteerEvidence,
  getVolunteerMetrics as serviceGetVolunteerMetrics,
  getVolunteerWorkspace,
  initializeVolunteerManagement,
  reviewVolunteerApplication as serviceReviewVolunteerApplication,
  setVolunteerSuspension as serviceSetVolunteerSuspension,
  submitVolunteerApplication as serviceSubmitVolunteerApplication,
  updateVolunteerAvailability as serviceUpdateVolunteerAvailability,
  updateVolunteerProfile as serviceUpdateVolunteerProfile,
  updateVolunteerVerification as serviceUpdateVolunteerVerification,
  uploadVolunteerEvidence as serviceUploadVolunteerEvidence,
} from '../services/volunteersService';
import {
  acceptAssignment as serviceAcceptAssignment,
  cancelAssistanceOffer as serviceCancelAssistanceOffer,
  cancelIncidentAssignment as serviceCancelIncidentAssignment,
  createIncidentAssignments as serviceCreateIncidentAssignments,
  createVolunteerTeam as serviceCreateVolunteerTeam,
  deactivateVolunteerTeam as serviceDeactivateVolunteerTeam,
  deleteVolunteerTeamMessage as serviceDeleteVolunteerTeamMessage,
  deleteVolunteerTeam as serviceDeleteVolunteerTeam,
  flagIncidentForVolunteerReview as serviceFlagIncidentForVolunteerReview,
  getVolunteerTeamMessages as serviceGetVolunteerTeamMessages,
  resolveIncidentVolunteerReview as serviceResolveIncidentVolunteerReview,
  reviewAssignmentCompletion as serviceReviewAssignmentCompletion,
  reviewAssistanceOffer as serviceReviewAssistanceOffer,
  reactivateVolunteerTeam as serviceReactivateVolunteerTeam,
  sendVolunteerTeamMessage as serviceSendVolunteerTeamMessage,
  startAssignment as serviceStartAssignment,
  submitAssistanceOffer as serviceSubmitAssistanceOffer,
  submitAssignmentCompletion as serviceSubmitAssignmentCompletion,
  updateVolunteerTeam as serviceUpdateVolunteerTeam,
  updateVolunteerTeamMember as serviceUpdateVolunteerTeamMember,
  rollbackIncidentVolunteerReview as serviceRollbackIncidentVolunteerReview,
} from '../services/assistanceService';

const EMPTY_WORKSPACE = {
  applications: [],
  profiles: [],
  teams: [],
  offers: [],
  assignments: [],
  completions: [],
  incidentReviews: [],
  incidentEvents: [],
  users: [],
};

const createTeamMembershipEvent = (team, volunteerId, joinedAt) => {
  const memberId = Number(volunteerId);
  const areas = team.operatingAreas?.length
    ? team.operatingAreas.join(', ')
    : 'No operating areas specified';
  const specialization = team.specialization || 'General response';

  return {
    type: 'team_membership_added',
    volunteerId: memberId,
    eventKey: `team:${team.id}:member:${memberId}:added:${joinedAt}`,
    message: `You were added to "${team.name}" on ${new Date(joinedAt).toLocaleString()}. Focus: ${specialization}. Operating areas: ${areas}.`,
    metadata: {
      teamId: team.id,
      teamName: team.name,
      membership: {
        status: 'active',
        joinedAt,
        specialization,
        operatingAreas: team.operatingAreas ?? [],
      },
    },
  };
};

export const VolunteersProvider = ({ children }) => {
  const {
    user,
    isAdmin,
    isAuthenticated,
    isLoading: isAuthLoading,
    refreshCurrentUser,
    refreshUsers,
    syncVolunteerStatus,
  } = useAuth();
  const canManageVolunteers = hasPermission(
    user,
    PERMISSIONS.VOLUNTEERS_MANAGE,
  );
  const {
    announceVolunteerEvent,
    announceTeamMessage,
    refresh: refreshNotifications,
  } = useNotifications();
  const [workspace, setWorkspace] = useState(EMPTY_WORKSPACE);
  const [workspaceOwnerKey, setWorkspaceOwnerKey] = useState(null);
  const [metrics, setMetrics] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const loadedUserKey = useRef(null);
  const loadVersion = useRef(0);
  const pendingLoad = useRef(null);
  const currentUserKey =
    isAuthenticated && user ? `${user.id}:${user.role}` : null;
  const activeUserKey = useRef(currentUserKey);

  useEffect(() => {
    if (isAuthLoading || (isAuthenticated && user)) return;

    activeUserKey.current = null;
    loadVersion.current += 1;
    loadedUserKey.current = null;
    pendingLoad.current = null;
  }, [isAuthLoading, isAuthenticated, user]);

  const refresh = useCallback(async () => {
    if (!isAuthenticated || !user) {
      activeUserKey.current = null;
      loadVersion.current += 1;
      loadedUserKey.current = null;
      pendingLoad.current = null;
      setWorkspace(EMPTY_WORKSPACE);
      setWorkspaceOwnerKey(null);
      setMetrics(null);
      setIsLoading(false);
      return null;
    }

    const version = ++loadVersion.current;
    const userKey = `${user.id}:${user.role}`;
    activeUserKey.current = userKey;
    setIsLoading(true);
    setError(null);
    if (workspaceOwnerKey !== userKey) {
      setWorkspace(EMPTY_WORKSPACE);
      setWorkspaceOwnerKey(userKey);
      setMetrics(null);
    }
    try {
      await initializeVolunteerManagement();
      const [nextWorkspace, nextMetrics] = await Promise.all([
        getVolunteerWorkspace(user),
        canManageVolunteers ? serviceGetVolunteerMetrics(user) : Promise.resolve(null),
      ]);
      if (
        version === loadVersion.current &&
        activeUserKey.current === userKey
      ) {
        setWorkspace(nextWorkspace);
        setMetrics(nextMetrics);
        if (user?.role === 'user') {
          const currentApplication = nextWorkspace.applications
            .filter(
              (application) => Number(application.userId) === Number(user.id),
            )
            .sort(
              (first, second) =>
                new Date(second.submittedAt ?? 0).getTime() -
                new Date(first.submittedAt ?? 0).getTime(),
            )[0];
          if (currentApplication) {
            syncVolunteerStatus(
              user.id,
              resolveVolunteerStatus(
                user.volunteerStatus,
                currentApplication.status,
              ),
            );
          }
        }
        loadedUserKey.current = userKey;
      }
      return nextWorkspace;
    } catch (err) {
      if (
        version === loadVersion.current &&
        activeUserKey.current === userKey
      ) {
        setError(err.message ?? 'Failed to load volunteer information');
      }
      throw err;
    } finally {
      if (
        version === loadVersion.current &&
        activeUserKey.current === userKey
      ) {
        setIsLoading(false);
      }
    }
  }, [
    canManageVolunteers,
    isAuthenticated,
    syncVolunteerStatus,
    user,
    workspaceOwnerKey,
  ]);

  const ensureLoaded = useCallback(() => {
    if (isAuthLoading || !isAuthenticated || !user) return Promise.resolve(null);

    const userKey = `${user.id}:${user.role}`;
    if (loadedUserKey.current === userKey) return Promise.resolve(true);
    if (pendingLoad.current?.userKey === userKey) {
      return pendingLoad.current.promise;
    }

    const promise = refresh()
      .then(() => true)
      .catch(() => false)
      .finally(() => {
        if (pendingLoad.current?.promise === promise) {
          pendingLoad.current = null;
        }
      });
    pendingLoad.current = { userKey, promise };
    return promise;
  }, [isAuthLoading, isAuthenticated, refresh, user]);

  useEffect(() => {
    if (!isAuthenticated || typeof window === 'undefined') return undefined;

    const handleStorageChange = (event) => {
      if (event.key !== 'echo-safety-volunteers') return;
      void refresh().catch((err) => {
        setError(err.message ?? 'Failed to load volunteer information');
      });
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [isAuthenticated, refresh]);

  const runMutation = useCallback(
    async (action, eventFactory, syncCurrentUser = false) => {
      setError(null);
      const result = await action();
      const postActionErrors = [];

      if (syncCurrentUser) {
        try {
          await refreshCurrentUser();
        } catch (err) {
          postActionErrors.push(`account refresh: ${err.message}`);
        }
      }
      try {
        await refresh();
      } catch (err) {
        postActionErrors.push(`workspace refresh: ${err.message}`);
      }
      if (isAdmin) {
        try {
          await refreshUsers();
        } catch (err) {
          postActionErrors.push(`user list refresh: ${err.message}`);
        }
      }

      if (eventFactory) {
        const events = eventFactory(result);
        for (const event of Array.isArray(events) ? events : [events]) {
          if (!event) continue;
          try {
            await announceVolunteerEvent(event);
          } catch (err) {
            postActionErrors.push(`notification: ${err.message}`);
          }
        }
      }

      if (postActionErrors.length) {
        setError(
          `Changes were saved, but ${postActionErrors.join('; ')} failed.`,
        );
      }
      return result;
    },
    [announceVolunteerEvent, isAdmin, refresh, refreshCurrentUser, refreshUsers],
  );

  const submitApplication = useCallback(
    (data) =>
      runMutation(
        () => serviceSubmitVolunteerApplication(user, data),
        ({ application }) => ({
          type: 'application_submitted',
          eventKey: `application:${application.id}:submitted`,
          message: 'A new volunteer application is ready for review.',
          metadata: {
            applicationId: application.id,
            volunteerId: application.userId,
          },
        }),
        true,
      ),
    [runMutation, user],
  );

  const reviewApplication = useCallback(
    (applicationId, decision, reason) =>
      runMutation(
        () => serviceReviewVolunteerApplication(user, applicationId, decision, reason),
        ({ application, user: applicant }) => ({
          type:
            decision === 'approved'
              ? 'application_approved'
              : 'application_rejected',
          volunteerId: application.userId,
          eventKey: `application:${application.id}:${decision}:${application.reviewedAt}`,
          message:
            decision === 'approved'
              ? 'Your volunteer application has been approved. Complete your profile and set your availability to receive assignments.'
              : `Your volunteer application was rejected. Reason: ${application.rejectionReason}`,
          metadata: {
            applicationId: application.id,
            status: application.status,
            rejectionReason: application.rejectionReason,
            volunteerName: applicant.name,
          },
        }),
        false,
      ),
    [runMutation, user],
  );

  const updateProfile = useCallback(
    (updates) =>
      runMutation(
        () => serviceUpdateVolunteerProfile(user, updates),
        null,
        false,
      ),
    [runMutation, user],
  );

  const updateAvailability = useCallback(
    (availability) =>
      runMutation(
        () => serviceUpdateVolunteerAvailability(user, availability),
        null,
        false,
      ),
    [runMutation, user],
  );

  const setSuspension = useCallback(
    (volunteerId, isSuspended, reason, until) =>
      runMutation(
        () => serviceSetVolunteerSuspension(user, volunteerId, isSuspended, reason, until),
        null,
        false,
      ),
    [runMutation, user],
  );

  const updateVerification = useCallback(
    (volunteerId, updates) =>
      runMutation(
        () => serviceUpdateVolunteerVerification(user, volunteerId, updates),
        null,
        false,
      ),
    [runMutation, user],
  );

  const uploadEvidence = useCallback(
    (blob, category, filename) =>
      runMutation(
        () => serviceUploadVolunteerEvidence(user, blob, category, filename),
        null,
        false,
      ),
    [runMutation, user],
  );

  const getEvidence = useCallback(
    (evidenceId) => getAuthorizedVolunteerEvidence(user, evidenceId),
    [user],
  );

  const getActivity = useCallback(
    (volunteerId) => serviceGetVolunteerActivity(user, volunteerId),
    [user],
  );

  const submitOffer = useCallback(
    (data) =>
      runMutation(
        () => serviceSubmitAssistanceOffer(user, data),
        (offer) => ({
          type: 'offer_submitted',
          eventKey: `offer:${offer.id}:submitted`,
          incidentId: offer.incidentId,
          message: `A volunteer offered ${offer.type} for "${offer.incidentSnapshot.title}".`,
          metadata: {
            offerId: offer.id,
            incidentId: offer.incidentId,
            incident: offer.incidentSnapshot,
          },
        }),
        false,
      ),
    [runMutation, user],
  );

  const cancelOffer = useCallback(
    (offerId) =>
      runMutation(
        () => serviceCancelAssistanceOffer(user, offerId),
        null,
        false,
      ),
    [runMutation, user],
  );

  const reviewOffer = useCallback(
    (offerId, decision, rejectionReason, overrideReason) =>
      runMutation(
        () => serviceReviewAssistanceOffer(
          user,
          offerId,
          decision,
          rejectionReason,
          overrideReason,
        ),
        ({ offer, assignment }) => ({
          type: decision === 'accepted' ? 'offer_accepted' : 'offer_rejected',
          volunteerId: offer.volunteerId,
          eventKey: `offer:${offer.id}:${decision}:${offer.reviewedAt}`,
          incidentId: offer.incidentId,
          message:
            decision === 'accepted'
              ? `Your offer for "${offer.incidentSnapshot.title}" was accepted and assigned.`
              : `Your offer for "${offer.incidentSnapshot.title}" was declined. Reason: ${offer.rejectionReason}`,
          metadata: {
            offerId: offer.id,
            assignmentId: assignment?.id ?? null,
            incident: offer.incidentSnapshot,
            rejectionReason: offer.rejectionReason,
          },
        }),
        false,
      ),
    [runMutation, user],
  );

  const createAssignments = useCallback(
    (data) =>
      runMutation(
        () => serviceCreateIncidentAssignments(user, data),
        (assignments) =>
          assignments.map((assignment) => ({
            type: 'assignment_created',
            volunteerId: assignment.volunteerId,
            eventKey: `assignment:${assignment.id}:created`,
            incidentId: assignment.incidentId,
            message: `You have been assigned: ${assignment.task} (${assignment.incidentSnapshot.title}).`,
            metadata: {
              assignmentId: assignment.id,
              incident: assignment.incidentSnapshot,
            },
          })),
        false,
      ),
    [runMutation, user],
  );

  const acceptTask = useCallback(
    (assignmentId) =>
      runMutation(
        () => serviceAcceptAssignment(user, assignmentId),
        null,
        false,
      ),
    [runMutation, user],
  );

  const startTask = useCallback(
    (assignmentId) =>
      runMutation(
        () => serviceStartAssignment(user, assignmentId),
        (assignment) => ({
          type: 'assignment_started',
          volunteerId: assignment.volunteerId,
          eventKey: `assignment:${assignment.id}:started`,
          incidentId: assignment.incidentId,
          message: `${user?.name ?? 'A volunteer'} marked "${assignment.task}" as in progress for "${assignment.incidentSnapshot.title}".`,
          metadata: {
            assignmentId: assignment.id,
            task: assignment.task,
            incidentTitle: assignment.incidentSnapshot.title,
            volunteerName: user?.name ?? 'A volunteer',
          },
        }),
        false,
      ),
    [runMutation, user],
  );

  const cancelAssignment = useCallback(
    (assignmentId, reason) =>
      runMutation(
        () => serviceCancelIncidentAssignment(user, assignmentId, reason),
        (assignment) => ({
          type: 'assignment_cancelled',
          volunteerId: assignment.volunteerId,
          eventKey: `assignment:${assignment.id}:cancelled:${assignment.cancelledAt}`,
          incidentId: assignment.incidentId,
          message: `Your assignment for "${assignment.incidentSnapshot.title}" was cancelled. Reason: ${assignment.cancellationReason}`,
          metadata: {
            assignmentId: assignment.id,
            incident: assignment.incidentSnapshot,
            reason: assignment.cancellationReason,
          },
        }),
        false,
      ),
    [runMutation, user],
  );

  const submitCompletion = useCallback(
    (assignmentId, data) =>
      runMutation(
        () => serviceSubmitAssignmentCompletion(user, assignmentId, data),
        ({ completion, assignment }) => ({
          type: 'completion_submitted',
          eventKey: `completion:${completion.id}:submitted`,
          incidentId: assignment.incidentId,
          message: `${user?.name ?? 'A volunteer'} submitted completion for "${assignment.task}" on "${assignment.incidentSnapshot.title}" for administrator review.`,
          metadata: {
            assignmentId: assignment.id,
            completionId: completion.id,
            incident: assignment.incidentSnapshot,
            task: assignment.task,
            incidentTitle: assignment.incidentSnapshot.title,
            volunteerName: user?.name ?? 'A volunteer',
          },
        }),
        false,
      ),
    [runMutation, user],
  );

  const reviewCompletion = useCallback(
    (completionId, decision, reason) =>
      runMutation(
        () => serviceReviewAssignmentCompletion(user, completionId, decision, reason),
        ({ completion, assignment }) => ({
          type:
            decision === 'confirmed'
              ? 'completion_confirmed'
              : 'additional_information_requested',
          volunteerId: completion.volunteerId,
          eventKey: `completion:${completion.id}:${decision}:${completion.reviewedAt}`,
          incidentId: assignment.incidentId,
          message:
            decision === 'confirmed'
              ? `Your completion for "${assignment.incidentSnapshot.title}" was confirmed.`
              : `Please update the completion report for "${assignment.incidentSnapshot.title}". ${completion.requestReason}`,
          metadata: {
            completionId: completion.id,
            assignmentId: assignment.id,
            incident: assignment.incidentSnapshot,
            requestReason: completion.requestReason,
          },
        }),
        false,
      ),
    [runMutation, user],
  );

  const createTeam = useCallback(
    (data) =>
      runMutation(
        () => serviceCreateVolunteerTeam(user, data),
        (team) =>
          (team.volunteerIds ?? []).map((volunteerId) =>
            createTeamMembershipEvent(team, volunteerId, team.createdAt),
          ),
        false,
      ),
    [runMutation, user],
  );

  const updateTeam = useCallback(
    (teamId, updates) =>
      runMutation(
        () => serviceUpdateVolunteerTeam(user, teamId, updates),
        null,
        false,
      ),
    [runMutation, user],
  );

  const updateTeamMember = useCallback(
    (teamId, volunteerId, action) =>
      runMutation(
        () => serviceUpdateVolunteerTeamMember(user, teamId, volunteerId, action),
        (team) =>
          action === 'add'
            ? createTeamMembershipEvent(team, volunteerId, team.updatedAt)
            : null,
        false,
      ),
    [runMutation, user],
  );

  const getTeamMessages = useCallback(
    async (teamId, { silent = false } = {}) => {
      if (!silent) setError(null);
      try {
        return await serviceGetVolunteerTeamMessages(user, teamId);
      } catch (err) {
        if (!silent) setError(err.message ?? 'Could not load team messages');
        throw err;
      }
    },
    [user],
  );

  const sendTeamMessage = useCallback(
    async (teamId, content) => {
      setError(null);
      try {
        const message = await serviceSendVolunteerTeamMessage(
          user,
          teamId,
          content,
        );
        try {
          await announceTeamMessage(message);
        } catch (notificationError) {
          setError(
            `Message was sent, but team notifications could not be delivered: ${notificationError.message}`,
          );
        }
        return message;
      } catch (err) {
        setError(err.message ?? 'Could not send team message');
        throw err;
      }
    },
    [announceTeamMessage, user],
  );

  const deleteTeamMessage = useCallback(
    async (teamId, messageId) => {
      setError(null);
      try {
        return await serviceDeleteVolunteerTeamMessage(
          user,
          teamId,
          messageId,
        );
      } catch (err) {
        setError(err.message ?? 'Could not delete team chat message');
        throw err;
      }
    },
    [user],
  );

  const deactivateTeam = useCallback(
    (teamId) =>
      runMutation(
        () => serviceDeactivateVolunteerTeam(user, teamId),
        null,
        false,
      ),
    [runMutation, user],
  );

  const reactivateTeam = useCallback(
    (teamId) =>
      runMutation(
        () => serviceReactivateVolunteerTeam(user, teamId),
        null,
        false,
      ),
    [runMutation, user],
  );

  const deleteTeam = useCallback(
    async (teamId) => {
      const result = await runMutation(
        () => serviceDeleteVolunteerTeam(user, teamId),
        null,
        false,
      );
      try {
        await refreshNotifications();
      } catch (err) {
        const message = `Team was deleted, but notifications could not be refreshed: ${err.message}`;
        setError(message);
        throw new Error(message, { cause: err });
      }
      return result;
    },
    [refreshNotifications, runMutation, user],
  );

  const flagIncidentForReview = useCallback(
    async (incident, reason) => {
      try {
        const changes = await serviceFlagIncidentForVolunteerReview(
          user,
          incident,
          reason,
        );
        if (changes) await refresh();
        return changes;
      } catch (err) {
        setError(err.message ?? 'Could not flag volunteer records for review');
        throw err;
      }
    },
    [refresh, user],
  );

  const notifyIncidentReview = useCallback(
    async (incident, changes) => {
      if (!changes) return [];
      try {
        return await announceVolunteerEvent({
          type: 'incident_assistance_review',
          eventKey: `incident-review:${changes.reviewId}:${changes.updatedAt}`,
          incidentId: incident.id,
          message: `Active volunteer assistance for "${incident.title}" needs administrator review.`,
          metadata: {
            incidentId: incident.id,
            reviewId: changes.reviewId,
            incident,
          },
        });
      } catch (err) {
        setError(
          `Incident changes were saved, but the volunteer review notification failed: ${err.message}`,
        );
        throw err;
      }
    },
    [announceVolunteerEvent],
  );

  const rollbackIncidentReview = useCallback(
    async (changes) => {
      await serviceRollbackIncidentVolunteerReview(changes);
      await refresh();
    },
    [refresh],
  );

  const resolveIncidentReview = useCallback(
    (incidentId, resolution, reason) =>
      runMutation(
        () => serviceResolveIncidentVolunteerReview(user, incidentId, resolution, reason),
        ({ review, assignments }) =>
          assignments
            .filter((assignment) => assignment.status === 'cancelled')
            .map((assignment) => ({
              type: 'assignment_cancelled',
              volunteerId: assignment.volunteerId,
              eventKey: `assignment:${assignment.id}:review-cancelled:${review.resolvedAt}`,
              incidentId: assignment.incidentId,
              message: `Your assignment for "${assignment.incidentSnapshot.title}" was cancelled after incident review. Reason: ${assignment.cancellationReason}`,
              metadata: { assignmentId: assignment.id, incident: assignment.incidentSnapshot },
            })),
        false,
      ),
    [runMutation, user],
  );

  const hasCurrentWorkspace =
    currentUserKey !== null &&
    workspaceOwnerKey === currentUserKey;
  const hasCurrentWorkspaceAttempt =
    currentUserKey !== null && workspaceOwnerKey === currentUserKey;
  const visibleWorkspace = hasCurrentWorkspace ? workspace : EMPTY_WORKSPACE;
  const visibleMetrics = hasCurrentWorkspace ? metrics : null;
  const visibleError = hasCurrentWorkspaceAttempt ? error : null;
  const visibleIsLoading =
    isAuthLoading ||
    (currentUserKey !== null &&
      (isLoading || (!hasCurrentWorkspace && !visibleError)));

  const value = useMemo(
    () => ({
      ...visibleWorkspace,
      metrics: visibleMetrics,
      isLoading: visibleIsLoading,
      error: visibleError,
      refresh,
      ensureLoaded,
      submitApplication,
      reviewApplication,
      updateProfile,
      updateAvailability,
      setSuspension,
      updateVerification,
      uploadEvidence,
      getEvidence,
      getActivity,
      submitOffer,
      cancelOffer,
      reviewOffer,
      createAssignments,
      acceptTask,
      startTask,
      cancelAssignment,
      submitCompletion,
      reviewCompletion,
      createTeam,
      updateTeam,
      updateTeamMember,
      deactivateTeam,
      reactivateTeam,
      deleteTeam,
      deleteTeamMessage,
      getTeamMessages,
      sendTeamMessage,
      flagIncidentForReview,
      notifyIncidentReview,
      rollbackIncidentReview,
      resolveIncidentReview,
    }),
    [
      visibleWorkspace,
      visibleMetrics,
      visibleIsLoading,
      visibleError,
      refresh,
      ensureLoaded,
      submitApplication,
      reviewApplication,
      updateProfile,
      updateAvailability,
      setSuspension,
      updateVerification,
      uploadEvidence,
      getEvidence,
      getActivity,
      submitOffer,
      cancelOffer,
      reviewOffer,
      createAssignments,
      acceptTask,
      startTask,
      cancelAssignment,
      submitCompletion,
      reviewCompletion,
      createTeam,
      updateTeam,
      updateTeamMember,
      deactivateTeam,
      reactivateTeam,
      deleteTeam,
      deleteTeamMessage,
      getTeamMessages,
      sendTeamMessage,
      flagIncidentForReview,
      notifyIncidentReview,
      rollbackIncidentReview,
      resolveIncidentReview,
    ],
  );

  return (
    <VolunteersContext.Provider value={value}>
      {children}
    </VolunteersContext.Provider>
  );
};
