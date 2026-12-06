import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLiveSync } from '../../hooks/useLiveSync';
import { Link, useSearchParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  ClipboardList,
  HeartHandshake,
  LockKeyhole,
  MessageSquare,
  Send,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import {
  Cell,
  Pie,
  PieChart as RechartsPieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import Alert from '../../components/common/Alert';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import EmptyState from '../../components/common/EmptyState';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import Spinner from '../../components/common/Spinner';
import AnimatedNumber from '../../components/common/AnimatedNumber';
import ChartViewport from '../../components/common/ChartViewport';
import { useIncidents } from '../../context/incidentsContext';
import { useNotifications } from '../../context/notificationsContext';
import { useVolunteers } from '../../context/volunteersContext';
import { useAuth } from '../../hooks/useAuth';
import { Trans, useTranslation } from 'react-i18next';
import {
  formatLocalizedDateTime,
  formatLocalizedNumber,
} from '../../utils/localeFormat';

const ACTIVE_ASSIGNMENTS = [
  'assigned',
  'accepted',
  'in_progress',
  'completion_pending',
  'needs_review',
];

const ASSIGNMENT_ERROR_KEYS = {
  'Assignment details are required': 'detailsRequired',
  'Assignments can only be created for an open incident': 'incidentMustBeOpen',
  'Required task is required': 'taskRequired',
  'Required task must be text with at most 300 characters': 'taskInvalid',
  'Instructions must be text with at most 2000 characters': 'instructionsInvalid',
  'Invalid assignment priority': 'invalidPriority',
  'Active team not found': 'teamUnavailable',
  'Select at least one volunteer': 'volunteerRequired',
  'Volunteer is busy or unavailable. An administrator override reason is required.':
    'availabilityOverrideRequired',
  'Volunteers cannot override assignment availability restrictions':
    'availabilityOverrideNotAllowed',
};

const COMPLETION_ERROR_KEYS = {
  'Only active assignments can be submitted for completion': 'assignmentInactive',
  'Completion report is required': 'completionRequired',
  'Completion description is required': 'descriptionRequired',
  'Upload no more than five completion evidence files': 'tooManyEvidenceFiles',
  'Completion evidence must be valid files': 'invalidEvidenceFiles',
  'Evidence files must be JPG, PNG, WebP, or PDF': 'unsupportedEvidenceFile',
  'Each completion evidence file must be 10 MB or smaller': 'evidenceFileTooLarge',
};

const prettyStatus = (value) => String(value ?? 'unknown').replaceAll('_', ' ');

const getInitials = (name) =>
  String(name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? '')
    .join('')
    .toUpperCase();

const translateContextError = (message, t) => {
  const errorMessage = String(message ?? '');
  if (errorMessage.includes('do not have access to this team chat')) {
    return t('volunteers:missionDashboard.errors.teamAccessDenied');
  }
  if (errorMessage.toLowerCase().includes('inactive team')) {
    return t('volunteers:missionDashboard.errors.inactiveTeam');
  }
  if (errorMessage.includes('Could not load team messages')) {
    return t('volunteers:missionDashboard.errors.teamMessagesLoadFailed');
  }
  if (errorMessage.includes('team notifications could not be delivered')) {
    return t('volunteers:missionDashboard.errors.teamNotificationsFailed');
  }
  return errorMessage;
};

const Assistance = () => {
  const { t, i18n } = useTranslation(['volunteers', 'common', 'reports']);
  const formatMessageDate = (value) =>
    formatLocalizedDateTime(value, i18n.language) ?? t('common:actions.unknownTime');
  const { user, isAdmin: isSuperAdmin } = useAuth();
  const isAdmin = isSuperAdmin || user?.role === 'operations_manager';
  const shouldReduceMotion = useReducedMotion();
  const { incidents } = useIncidents();
  const { markTeamChatRead } = useNotifications();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    profiles,
    teams,
    offers,
    assignments,
    completions,
    incidentReviews,
    users,
    isLoading,
    error,
    cancelOffer,
    reviewOffer,
    createAssignments,
    acceptTask,
    startTask,
    cancelAssignment,
    submitCompletion,
    resolveIncidentReview,
    getTeamMessages,
    sendTeamMessage,
    deleteTeamMessage,
  } = useVolunteers();
  const [selectedOffer, setSelectedOffer] = useState(null);
  const [offerDecision, setOfferDecision] = useState('accepted');
  const [offerReason, setOfferReason] = useState('');
  const [overrideReason, setOverrideReason] = useState('');
  const [assignmentForm, setAssignmentForm] = useState({
    incidentId: '',
    volunteerIds: [],
    teamId: '',
    task: '',
    instructions: '',
    priority: 'normal',
    overrideReason: '',
  });
  const [completionAssignment, setCompletionAssignment] = useState(null);
  const [completionForm, setCompletionForm] = useState({
    description: '',
    notes: '',
    files: [],
  });
  const [reviewTarget, setReviewTarget] = useState(null);
  const [reviewResolution, setReviewResolution] = useState('cancel');
  const [reviewReason, setReviewReason] = useState('');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [formError, setFormError] = useState('');
  const [success, setSuccess] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [teamChatTeam, setTeamChatTeam] = useState(null);
  const [teamChatMessages, setTeamChatMessages] = useState([]);
  const [teamMessageDraft, setTeamMessageDraft] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [isChatSending, setIsChatSending] = useState(false);
  const [isChatDeleting, setIsChatDeleting] = useState(false);
  const [teamChatMessageTarget, setTeamChatMessageTarget] = useState(null);
  const [chatError, setChatError] = useState('');
  const handledTeamRoute = useRef(null);
  const handledEntityRoute = useRef(null);
  const handledMessageRoute = useRef(null);

  const userId = Number(user?.id);
  const actionableIncidents = useMemo(
    () =>
      incidents.filter(
        (incident) =>
          !['resolved', 'rejected'].includes(
            String(incident.status ?? '').trim().toLowerCase(),
          ),
      ),
    [incidents],
  );
  const ownOffers = useMemo(
    () =>
      isAdmin
        ? offers
        : offers.filter((offer) => Number(offer.volunteerId) === userId),
    [isAdmin, offers, userId],
  );
  const ownAssignments = useMemo(
    () =>
      isAdmin
        ? assignments
        : assignments.filter(
            (assignment) => Number(assignment.volunteerId) === userId,
          ),
    [assignments, isAdmin, userId],
  );
  const adminAssignedMissions = useMemo(
    () => ownAssignments.filter((assignment) => !assignment.sourceOfferId),
    [ownAssignments],
  );
  const volunteeringMissions = useMemo(
    () =>
      ownOffers.map((offer) => ({
        offer,
        assignment:
          ownAssignments.find(
            (assignment) =>
              String(assignment.sourceOfferId) === String(offer.id),
          ) ?? null,
      })),
    [ownAssignments, ownOffers],
  );
  const volunteerById = useMemo(
    () => new Map(users.map((item) => [Number(item.id), item])),
    [users],
  );
  const profileById = useMemo(
    () => new Map(profiles.map((item) => [Number(item.userId), item])),
    [profiles],
  );
  const activeTeams = useMemo(
    () => teams.filter((team) => team.isActive),
    [teams],
  );
  const chatTeams = useMemo(
    () =>
      isAdmin
        ? teams
        : user?.role === 'user' && user?.volunteerStatus === 'approved'
          ? teams.filter((team) =>
              team.volunteerIds?.some(
                (volunteerId) => Number(volunteerId) === userId,
              ),
            )
          : [],
    [isAdmin, teams, user, userId],
  );
  const eligibleVolunteers = useMemo(
    () =>
      users.filter((volunteer) => {
        const volunteerProfile = profileById.get(Number(volunteer.id));
        return (
          volunteer.role === 'user' &&
          volunteer.volunteerStatus === 'approved' &&
          volunteer.isActive !== false &&
          !volunteer.deletedAt &&
          !volunteerProfile?.isCurrentlySuspended
        );
      }),
    [profileById, users],
  );
  const missionStatusData = useMemo(() => {
    const processingStatuses = new Set([
      'accepted',
      'in_progress',
      'completion_pending',
      'needs_review',
    ]);
    const counts = {
      completed: 0,
      processing: 0,
      pending: 0,
      other: 0,
    };
    for (const assignment of ownAssignments) {
      if (assignment.status === 'completed') counts.completed += 1;
      else if (assignment.status === 'assigned') counts.pending += 1;
      else if (processingStatuses.has(assignment.status)) counts.processing += 1;
      else counts.other += 1;
    }
    return [
      {
        key: 'completed',
        label: t('volunteers:missionDashboard.completed'),
        value: counts.completed,
        color: '#75c6a6',
      },
      {
        key: 'processing',
        label: t('volunteers:missionDashboard.processing'),
        value: counts.processing,
        color: '#78b9df',
      },
      {
        key: 'pending',
        label: t('volunteers:missionDashboard.pending'),
        value: counts.pending,
        color: '#e8b968',
      },
      {
        key: 'other',
        label: t('volunteers:missionDashboard.other'),
        value: counts.other,
        color: '#93a4b4',
      },
    ];
  }, [ownAssignments, t]);
  const nonZeroMissionStatusData = useMemo(
    () => missionStatusData.filter((item) => item.value > 0),
    [missionStatusData],
  );

  const handleAction = async (
    action,
    message,
    formatError = (actionError) =>
      actionError.message ??
      t('volunteers:directAssignment.errors.requestFailed'),
  ) => {
    setFormError('');
    setSuccess('');
    setIsSaving(true);
    try {
      await action();
      setSuccess(message);
      return true;
    } catch (actionError) {
      setFormError(formatError(actionError));
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const openTeamChat = useCallback(
    async (team) => {
      setTeamChatTeam(team);
      setTeamChatMessages([]);
      setTeamMessageDraft('');
      setChatError('');
      setIsChatLoading(true);
      let messagesLoaded = false;
      try {
        setTeamChatMessages(await getTeamMessages(team.id));
        messagesLoaded = true;
      } catch {
        setChatError(
          t('volunteers:missionDashboard.errors.teamMessagesLoadFailed'),
        );
      } finally {
        setIsChatLoading(false);
      }

      if (messagesLoaded) {
        try {
          await markTeamChatRead(team.id);
        } catch {
          setChatError(
            t('volunteers:missionDashboard.errors.chatReadFailed'),
          );
        }
      }
    },
    [getTeamMessages, markTeamChatRead, t],
  );

  // Live chat: pick up messages sent by others while the chat is open.
  const teamChatLogRef = useRef(null);
  const chatStickToBottomRef = useRef(true);
  const teamChatMessagesRef = useRef(teamChatMessages);
  const activeChatTeamId = teamChatTeam?.id ?? null;
  const activeChatTeamIdRef = useRef(activeChatTeamId);

  useEffect(() => {
    teamChatMessagesRef.current = teamChatMessages;
  }, [teamChatMessages]);

  useEffect(() => {
    activeChatTeamIdRef.current = activeChatTeamId;
  }, [activeChatTeamId]);

  const syncTeamChat = useCallback(async () => {
    const teamId = activeChatTeamIdRef.current;
    if (teamId === null) return;

    const latest = await getTeamMessages(teamId, { silent: true });
    if (activeChatTeamIdRef.current !== teamId) return;

    const current = teamChatMessagesRef.current;
    const knownIds = new Set(current.map((message) => message.id));
    const arrived = latest.filter((message) => !knownIds.has(message.id));
    if (arrived.length === 0 && latest.length === current.length) return;

    setTeamChatMessages(latest);
    if (arrived.length > 0) {
      try {
        await markTeamChatRead(teamId);
      } catch {
        // Notification read state is retried on the next incoming message.
      }
    }
  }, [getTeamMessages, markTeamChatRead]);

  useLiveSync(syncTeamChat, {
    enabled: activeChatTeamId !== null && !isChatLoading,
    intervalMs: 3000,
    storageKeys: ['echo-safety-volunteers'],
  });

  const previousChatLengthRef = useRef(0);
  useEffect(() => {
    const previousLength = previousChatLengthRef.current;
    previousChatLengthRef.current = teamChatMessages.length;
    const log = teamChatLogRef.current;
    if (!log || previousLength === 0) return;
    if (teamChatMessages.length > previousLength && chatStickToBottomRef.current) {
      log.scrollTop = log.scrollHeight;
    }
  }, [teamChatMessages.length]);

  const handleChatLogScroll = (event) => {
    const log = event.currentTarget;
    chatStickToBottomRef.current =
      log.scrollHeight - log.scrollTop - log.clientHeight < 120;
  };

  const requestedTeamId = searchParams.get('teamId');
  const requestedTeamView = searchParams.get('view');
  const requestedOfferId = searchParams.get('offerId');
  const requestedAssignmentId = searchParams.get('assignmentId');
  const requestedCompletionId = searchParams.get('completionId');
  const requestedReviewId = searchParams.get('reviewId');
  const requestedMessageId = searchParams.get('messageId');

  useEffect(() => {
    if (!requestedTeamId) {
      handledTeamRoute.current = null;
      return;
    }
    if (isLoading || handledTeamRoute.current === requestedTeamId) return;
    handledTeamRoute.current = requestedTeamId;

    const team = chatTeams.find(
      (item) => String(item.id) === requestedTeamId,
    );
    if (requestedTeamView !== 'details') {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          next.delete('teamId');
          return next;
        },
        { replace: true },
      );
    }
    if (
      team &&
      (requestedTeamView === 'details' ||
        String(teamChatTeam?.id) !== requestedTeamId)
    ) {
      if (requestedTeamView === 'details') {
        window.requestAnimationFrame(() => {
          document
            .getElementById(`assistance-team-${team.id}`)
            ?.scrollIntoView({
              behavior: shouldReduceMotion ? 'auto' : 'smooth',
              block: 'center',
            });
        });
      } else {
        void Promise.resolve().then(() => openTeamChat(team));
      }
    } else if (!team) {
      void Promise.resolve().then(() =>
        setFormError(t('volunteers:missionDashboard.errors.teamUnavailable')),
      );
    }
  }, [
    chatTeams,
    isLoading,
    openTeamChat,
    requestedTeamId,
    requestedTeamView,
    setSearchParams,
    shouldReduceMotion,
    t,
    teamChatTeam?.id,
  ]);

  useEffect(() => {
    if (isLoading) return;
    const targetKey = [
      requestedOfferId,
      requestedAssignmentId,
      requestedCompletionId,
      requestedReviewId,
    ].join('|');
    if (!requestedOfferId && !requestedAssignmentId && !requestedCompletionId && !requestedReviewId) {
      handledEntityRoute.current = null;
      return;
    }
    if (handledEntityRoute.current === targetKey) return;
    handledEntityRoute.current = targetKey;

    void Promise.resolve().then(() => {
      const scrollToTarget = (id) => {
        window.requestAnimationFrame(() => {
          document.getElementById(id)?.scrollIntoView({
            behavior: shouldReduceMotion ? 'auto' : 'smooth',
            block: 'center',
          });
        });
      };

      if (requestedOfferId) {
        const offer = ownOffers.find(
          (item) => String(item.id) === requestedOfferId,
        );
        if (!offer) {
          setFormError(t('volunteers:missionDashboard.errors.offerUnavailable'));
        } else if (isAdmin && offer.status === 'pending') {
          setSelectedOffer(offer);
          setOfferDecision('accepted');
          setOfferReason('');
          setOverrideReason('');
        } else {
          scrollToTarget(`assistance-offer-${offer.id}`);
        }
        return;
      }

      if (requestedCompletionId) {
        const completion = completions.find(
          (item) => String(item.id) === requestedCompletionId,
        );
        if (!completion) {
          setFormError(t('volunteers:missionDashboard.errors.completionUnavailable'));
        } else {
          scrollToTarget(`assistance-completion-${completion.id}`);
        }
        return;
      }

      if (requestedAssignmentId) {
        const assignment = ownAssignments.find(
          (item) => String(item.id) === requestedAssignmentId,
        );
        if (!assignment) {
          setFormError(t('volunteers:missionDashboard.errors.assignmentUnavailable'));
        } else {
          scrollToTarget(`assistance-assignment-${assignment.id}`);
        }
        return;
      }

      const review = incidentReviews.find(
        (item) => String(item.id) === requestedReviewId,
      );
      if (!review) {
        setFormError(t('volunteers:missionDashboard.errors.reviewUnavailable'));
      } else {
        scrollToTarget(`assistance-review-${review.id}`);
      }
    });
  }, [
    completions,
    incidentReviews,
    isAdmin,
    isLoading,
    ownAssignments,
    ownOffers,
    requestedAssignmentId,
    requestedCompletionId,
    requestedOfferId,
    requestedReviewId,
    shouldReduceMotion,
    t,
  ]);

  useEffect(() => {
    if (!requestedMessageId || !teamChatTeam || isChatLoading) {
      if (!requestedMessageId) handledMessageRoute.current = null;
      return;
    }
    if (handledMessageRoute.current === requestedMessageId) return;
    handledMessageRoute.current = requestedMessageId;

    const messageExists = teamChatMessages.some(
      (message) => String(message.id) === requestedMessageId,
    );
    if (!messageExists) {
      void Promise.resolve().then(() =>
        setChatError(t('volunteers:missionDashboard.errors.messageUnavailable')),
      );
      return;
    }
    window.requestAnimationFrame(() => {
      document
        .getElementById(`team-message-${requestedMessageId}`)
        ?.scrollIntoView({
          behavior: shouldReduceMotion ? 'auto' : 'smooth',
          block: 'center',
        });
    });
  }, [
    isChatLoading,
    requestedMessageId,
    shouldReduceMotion,
    teamChatMessages,
    teamChatTeam,
    t,
  ]);

  const handleTeamMessageSubmit = async (event) => {
    event.preventDefault();
    if (
      !teamChatTeam?.isActive ||
      !teamMessageDraft.trim() ||
      isChatSending
    ) return;

    setIsChatSending(true);
    setChatError('');
    try {
      const message = await sendTeamMessage(
        teamChatTeam.id,
        teamMessageDraft,
      );
      setTeamChatMessages((current) => [...current, message]);
      setTeamMessageDraft('');
    } catch (sendError) {
      if (sendError.message?.includes('do not have access')) {
        setTeamChatMessages([]);
      }
      setChatError(
        sendError.message?.includes('inactive')
          ? t('volunteers:missionDashboard.errors.inactiveTeam')
          : sendError.message?.includes('do not have access')
            ? t('volunteers:missionDashboard.errors.teamAccessDenied')
            : t('volunteers:missionDashboard.errors.teamMessageSendFailed'),
      );
    } finally {
      setIsChatSending(false);
    }
  };

  const handleTeamMessageDelete = async (message) => {
    if (!teamChatTeam || isChatDeleting) return;

    setIsChatDeleting(true);
    setChatError('');
    try {
      await deleteTeamMessage(teamChatTeam.id, message.id);
      setTeamChatMessages((current) =>
        current.filter((item) => item.id !== message.id),
      );
      setTeamChatMessageTarget(null);
    } catch {
      setChatError(
        t('volunteers:missionDashboard.teamMessageDeleteFailed'),
      );
    } finally {
      setIsChatDeleting(false);
    }
  };

  const closeTeamChat = () => {
    setTeamChatTeam(null);
    setTeamChatMessages([]);
    setTeamMessageDraft('');
    setTeamChatMessageTarget(null);
    setChatError('');
  };

  const handleOfferReview = async () => {
    if (!selectedOffer) return;
    const saved = await handleAction(
      () =>
        reviewOffer(
          selectedOffer.id,
          offerDecision,
          offerReason,
          overrideReason,
        ),
      offerDecision === 'accepted'
        ? t('volunteers:missionDashboard.offerAccepted')
        : t('volunteers:missionDashboard.offerRejected'),
    );
    if (saved) {
      setSelectedOffer(null);
      setOfferReason('');
      setOverrideReason('');
    }
  };

  const toggleVolunteer = (volunteerId) => {
    setAssignmentForm((current) => ({
      ...current,
      volunteerIds: current.volunteerIds.includes(volunteerId)
        ? current.volunteerIds.filter((id) => id !== volunteerId)
        : [...current.volunteerIds, volunteerId],
    }));
    setFormError('');
  };

  const handleAssignmentCreate = async (event) => {
    event.preventDefault();
    const saved = await handleAction(
      () =>
        createAssignments({
          ...assignmentForm,
          incidentId: Number(assignmentForm.incidentId),
          volunteerIds: assignmentForm.volunteerIds.map(Number),
          teamId: assignmentForm.teamId || null,
        }),
      t('volunteers:directAssignment.created'),
      (actionError) => {
        const key = ASSIGNMENT_ERROR_KEYS[actionError.message];
        if (key) return t(`volunteers:directAssignment.errors.${key}`);
        if (/^Volunteer \d+ is not an active approved volunteer$/.test(actionError.message ?? '')) {
          return t('volunteers:directAssignment.errors.volunteerUnavailable');
        }
        return actionError.message ?? t('volunteers:directAssignment.errors.requestFailed');
      },
    );
    if (saved) {
      setAssignmentForm({
        incidentId: '',
        volunteerIds: [],
        teamId: '',
        task: '',
        instructions: '',
        priority: 'normal',
        overrideReason: '',
      });
    }
  };

  const handleCompletionSubmit = async (event) => {
    event.preventDefault();
    if (!completionAssignment) return;
    const saved = await handleAction(
      () =>
        submitCompletion(completionAssignment.id, {
          ...completionForm,
        }),
      t('volunteers:missionDashboard.completionSubmitted'),
      (actionError) => {
        const key = COMPLETION_ERROR_KEYS[actionError.message];
        return key
          ? t(`volunteers:missionDashboard.errors.${key}`)
          : actionError.message ??
              t('volunteers:missionDashboard.errors.requestFailed');
      },
    );
    if (saved) {
      setCompletionAssignment(null);
      setCompletionForm({ description: '', notes: '', files: [] });
    }
  };

  const handleReviewResolution = async () => {
    if (!reviewTarget) return;
    const saved = await handleAction(
      () =>
        resolveIncidentReview(
          reviewTarget.incidentId,
          reviewResolution,
          reviewReason,
        ),
      reviewResolution === 'cancel'
        ? t('volunteers:missionDashboard.assistanceCancelled')
        : t('volunteers:missionDashboard.assistanceContinues'),
    );
    if (saved) {
      setReviewTarget(null);
      setReviewReason('');
    }
  };

  const handleAssignmentCancel = async () => {
    if (!cancelTarget) return;
    const saved = await handleAction(
      () => cancelAssignment(cancelTarget.id, cancelReason),
      t('volunteers:missionDashboard.assignmentCancelled'),
    );
    if (saved) {
      setCancelTarget(null);
      setCancelReason('');
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[420px] items-center justify-center">
        <Spinner size="lg" label={t('volunteers:loadingAssistance')} />
      </div>
    );
  }

  const isApprovedVolunteer = user?.role === 'user' && user?.volunteerStatus === 'approved';
  const renderMissionCard = (assignment) => {
    const assignmentCompletions = completions
      .filter((item) => item.assignmentId === assignment.id)
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
    const status = String(assignment.status ?? 'unknown').toLowerCase();
    const priority = ['low', 'normal', 'high', 'urgent'].includes(
      String(assignment.priority).toLowerCase(),
    )
      ? String(assignment.priority).toLowerCase()
      : 'normal';
    return (
      <Card
        key={assignment.id}
        id={`assistance-assignment-${assignment.id}`}
        className="border-rain-mist/20 bg-[#142c42]/82 p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold text-fog-silver">{assignment.task}</h3>
          <span className="rounded-full border border-rain-mist/20 px-2.5 py-1 text-xs text-cloud-grey">
            {t(`common:status.${status}`, {
              defaultValue: prettyStatus(status),
            })}
          </span>
        </div>
        <p className="mt-2 text-sm text-cloud-grey">
          {assignment.incidentSnapshot?.title ??
            t('volunteers:missionDashboard.incidentNumber', {
              id: assignment.incidentId,
            })}
        </p>
        <p className="mt-1 text-xs text-cloud-grey">
          {assignment.incidentSnapshot?.location ||
            t('volunteers:missionDashboard.locationUnknown')}
          {' · '}
          {t('volunteers:missionDashboard.priorityLabel', {
            priority: t(`volunteers:directAssignment.priorities.${priority}`),
          })}
        </p>
        {assignment.instructions && (
          <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-cloud-grey">
            {assignment.instructions}
          </p>
        )}
        {assignmentCompletions.length > 0 && (
          <div className="mt-4 space-y-3 rounded-xl border border-rain-mist/15 bg-storm-navy/25 p-3">
            <h4 className="text-sm font-medium text-fog-silver">
              {t('volunteers:completionReports')}
            </h4>
            {assignmentCompletions.map((completion) => (
              <div
                key={completion.id}
                id={`assistance-completion-${completion.id}`}
                className={`rounded-lg border border-rain-mist/15 p-3 ${
                  String(completion.id) === requestedCompletionId
                    ? 'ring-1 ring-rain-mist/50'
                    : ''
                }`}
              >
                <p className="text-xs font-medium text-rain-mist">
                  {t(`common:status.${completion.reviewStatus}`, {
                    defaultValue: prettyStatus(completion.reviewStatus),
                  })}
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-cloud-grey">
                  {completion.description}
                </p>
                {completion.notes && (
                  <p className="mt-2 text-xs text-cloud-grey">
                    {t('volunteers:missionDashboard.notes')}: {completion.notes}
                  </p>
                )}
                {completion.requestReason && (
                  <Alert
                    type="warning"
                    className="mt-2"
                    title={t('volunteers:updateRequested')}
                  >
                    {completion.requestReason}
                  </Alert>
                )}
              </div>
            ))}
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-2 border-t border-rain-mist/15 pt-4">
          {assignment.status === 'assigned' && (
            <Button
              disabled={isSaving}
              onClick={() =>
                handleAction(
                  () => acceptTask(assignment.id),
                  t('volunteers:missionDashboard.missionAccepted'),
                )
              }
            >
              {t('volunteers:acceptTask')}
            </Button>
          )}
          {assignment.status === 'accepted' && (
            <Button
              disabled={isSaving}
              onClick={() =>
                handleAction(
                  () => startTask(assignment.id),
                  t('volunteers:missionDashboard.missionStarted'),
                )
              }
            >
              {t('volunteers:startTask')}
            </Button>
          )}
          {['accepted', 'in_progress'].includes(assignment.status) && (
            <Button
              variant="secondary"
              onClick={() => {
                setCompletionAssignment(assignment);
                setCompletionForm({
                  description: '',
                  notes: '',
                  files: [],
                });
              }}
            >
              {t('volunteers:submitCompletion')}
            </Button>
          )}
        </div>
      </Card>
    );
  };

  return (
    <motion.main
      initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="mx-auto max-w-7xl space-y-6 pt-14 lg:pt-0"
    >
      <header className="relative overflow-hidden rounded-[24px] border border-rain-mist/25 bg-[#142c42]/90 px-5 py-6 shadow-[0_18px_48px_rgba(4,15,28,0.28)] sm:px-8">
        <div className="absolute inset-y-0 left-0 w-1 bg-rain-mist/80" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-rain-mist">
              {isAdmin ? t('volunteers:responseCoordination') : t('volunteers:communityResponse')}
            </p>
            <h1 className="mt-2 text-3xl font-semibold text-fog-silver">
              {t('volunteers:assistance')}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-cloud-grey">
              {isAdmin
                ? t('volunteers:adminAssistanceDescription')
                : t('volunteers:volunteerAssistanceDescription')}
            </p>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-rain-mist/20 bg-rain-blue/20 text-rain-mist">
            <HeartHandshake className="h-6 w-6" />
          </div>
        </div>
      </header>

      {(error || formError) && (
        <Alert type="error" title={t('volunteers:actionFailed')}>
          {formError || translateContextError(error, t)}
        </Alert>
      )}
      {success && (
        <Alert type="success" title={t('common:actions.success')}>
          {success}
        </Alert>
      )}

      {(isAdmin || isApprovedVolunteer) && (
      <section aria-labelledby="team-chats-heading" className="space-y-4">
        <div>
          <h2
            id="team-chats-heading"
            className="flex items-center gap-2 text-xl font-semibold text-fog-silver"
          >
            <MessageSquare className="h-5 w-5 text-rain-mist" />
            {isAdmin ? t('volunteers:teamChats') : t('volunteers:missionDashboard.myTeams')}
          </h2>
          <p className="mt-1 text-sm text-cloud-grey">
            {t('volunteers:teamChatDescription')}
          </p>
        </div>
        {chatTeams.length === 0 ? (
          <EmptyState
            icon={<Users className="h-7 w-7" />}
            title={isAdmin ? t('volunteers:noTeamsCreated') : t('volunteers:noTeams')}
            description={
              isAdmin
                ? t('volunteers:createTeamPrompt')
                : t('volunteers:noTeamsDescription')
            }
          />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {chatTeams.map((team) => (
              <Card
                key={team.id}
                id={`assistance-team-${team.id}`}
                className={`flex flex-wrap items-center justify-between gap-4 border-rain-mist/20 bg-[#142c42]/82 p-5 ${
                  String(team.id) === requestedTeamId
                    ? 'ring-1 ring-rain-mist/50'
                    : ''
                }`}
              >
                <div>
                  <h3 className="font-semibold text-fog-silver">{team.name}</h3>
                  <p className="mt-1 text-sm text-cloud-grey">
                    {team.specialization || t('volunteers:missionDashboard.generalResponse')}
                  </p>
                  <p className="mt-1 text-xs text-cloud-grey">
                    {t('volunteers:memberCount', { count: (team.volunteerIds ?? []).length })}
                    {' · '}
                    {team.isActive
                      ? t('volunteers:missionDashboard.activeTeam')
                      : t('volunteers:deactivatedTeam')}
                  </p>
                </div>
                <Button
                  variant="secondary"
                  disabled={isChatLoading}
                  aria-label={t('volunteers:openTeamChat', { teamName: team.name })}
                  onClick={() => openTeamChat(team)}
                >
                  <MessageSquare className="me-2 h-4 w-4" />
                  {t('volunteers:openChat')}
                </Button>
              </Card>
            ))}
          </div>
        )}
      </section>
      )}

      {!isAdmin && !isApprovedVolunteer && (
        <Card className="border-amber-300/25 bg-amber-400/10 p-6">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-100" />
            <div>
              <h2 className="font-semibold text-fog-silver">
                {t('volunteers:approvalRequired')}
              </h2>
              <p className="mt-1 text-sm leading-6 text-cloud-grey">
                {t('volunteers:approvalDescription')}
              </p>
              <Link
                to="/volunteers"
                className="mt-3 inline-flex text-sm font-medium text-rain-mist underline-offset-4 hover:underline"
              >
                {t('volunteers:applicationStatus')}
              </Link>
            </div>
          </div>
        </Card>
      )}

      {!isAdmin && isApprovedVolunteer && (
        <>
          <Card className="border-rain-mist/20 bg-[#142c42]/82 p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold text-fog-silver">
                  {t('volunteers:missionDashboard.statisticsTitle')}
                </h2>
                <p className="mt-1 text-sm text-cloud-grey">
                  {t('volunteers:missionDashboard.statisticsDescription')}
                </p>
              </div>
              <p className="rounded-full border border-rain-mist/20 bg-rain-blue/15 px-3 py-1 text-sm text-fog-silver">
                <Trans
                  i18nKey="volunteers:missionDashboard.totalMissions"
                  count={ownAssignments.length}
                  components={{
                    count: (
                      <AnimatedNumber
                        value={ownAssignments.length}
                        locale={i18n.language}
                      />
                    ),
                  }}
                />
              </p>
            </div>
            <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(220px,0.85fr)] lg:items-center">
              <div className="h-64 min-w-0" aria-label={t('volunteers:missionDashboard.chartLabel')}>
                {ownAssignments.length === 0 ? (
                  <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-rain-mist/20 text-center text-sm text-cloud-grey">
                    {t('volunteers:missionDashboard.noMissions')}
                  </div>
                ) : (
                  <ChartViewport
                    className="h-full w-full"
                    shouldReduceMotion={shouldReduceMotion}
                  >
                    {(isAnimationActive) => (
                    <ResponsiveContainer width="100%" height="100%">
                      <RechartsPieChart>
                        <Pie
                          data={nonZeroMissionStatusData}
                          dataKey="value"
                          nameKey="label"
                          innerRadius="58%"
                          outerRadius="84%"
                          paddingAngle={3}
                          isAnimationActive={isAnimationActive}
                          animationDuration={700}
                        >
                          {nonZeroMissionStatusData.map((item) => (
                            <Cell key={item.key} fill={item.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(value, name) => [
                            formatLocalizedNumber(Number(value), i18n.language),
                            name,
                          ]}
                        />
                      </RechartsPieChart>
                    </ResponsiveContainer>
                    )}
                  </ChartViewport>
                )}
              </div>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                {missionStatusData.map((item) => (
                  <li
                    key={item.key}
                    className="flex items-center justify-between gap-3 rounded-lg border border-rain-mist/15 bg-storm-navy/20 px-3 py-2"
                  >
                    <span className="flex min-w-0 items-center gap-2 text-sm text-cloud-grey">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.label}
                    </span>
                    <span className="font-semibold tabular-nums text-fog-silver">
                      <AnimatedNumber
                        value={item.value}
                        locale={i18n.language}
                        duration={0.7}
                      />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </Card>

          <section className="grid gap-5 xl:grid-cols-2">
            <div className="space-y-3">
              <div>
                <h2 className="flex items-center gap-2 text-xl font-semibold text-fog-silver">
                  <ClipboardList className="h-5 w-5 text-rain-mist" />
                  {t('volunteers:missionDashboard.adminAssignedTitle')}
                </h2>
                <p className="mt-1 text-sm text-cloud-grey">
                  {t('volunteers:missionDashboard.adminAssignedDescription')}
                </p>
              </div>
              {adminAssignedMissions.length === 0 ? (
                <EmptyState
                  icon={<ClipboardList className="h-7 w-7" />}
                  title={t('volunteers:missionDashboard.noAdminMissions')}
                  description={t('volunteers:missionDashboard.noAdminMissionsDescription')}
                />
              ) : (
                [...adminAssignedMissions]
                  .sort(
                    (a, b) =>
                      new Date(b.createdAt).getTime() -
                      new Date(a.createdAt).getTime(),
                  )
                  .map(renderMissionCard)
              )}
            </div>

            <div className="space-y-3">
              <div>
                <h2 className="flex items-center gap-2 text-xl font-semibold text-fog-silver">
                  <HeartHandshake className="h-5 w-5 text-rain-mist" />
                  {t('volunteers:missionDashboard.volunteeringTitle')}
                </h2>
                <p className="mt-1 text-sm text-cloud-grey">
                  {t('volunteers:missionDashboard.volunteeringDescription')}
                </p>
              </div>
              {volunteeringMissions.length === 0 ? (
                <EmptyState
                  icon={<HeartHandshake className="h-7 w-7" />}
                  title={t('volunteers:missionDashboard.noVolunteeringMissions')}
                  description={t('volunteers:missionDashboard.noVolunteeringMissionsDescription')}
                />
              ) : (
                [...volunteeringMissions]
                  .sort(
                    (a, b) =>
                      new Date(b.offer.createdAt).getTime() -
                      new Date(a.offer.createdAt).getTime(),
                  )
                  .map(({ offer, assignment }) => {
                    if (assignment) return renderMissionCard(assignment);
                    return (
                      <Card
                        key={offer.id}
                        id={`assistance-offer-${offer.id}`}
                        className="border-rain-mist/20 bg-[#142c42]/82 p-5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="font-semibold text-fog-silver">
                            {offer.incidentSnapshot?.title ??
                              t('volunteers:missionDashboard.incidentNumber', {
                                id: offer.incidentId,
                              })}
                          </h3>
                          <span className="rounded-full border border-rain-mist/20 px-2.5 py-1 text-xs text-cloud-grey">
                            {t(`common:status.${offer.status}`, {
                              defaultValue: prettyStatus(offer.status),
                            })}
                          </span>
                        </div>
                        <p className="mt-2 text-sm text-cloud-grey">
                          {offer.type} · {offer.description}
                        </p>
                        {offer.rejectionReason && (
                          <p className="mt-2 text-sm text-amber-100">
                            {t('volunteers:missionDashboard.rejectionReason')}:{' '}
                            {offer.rejectionReason}
                          </p>
                        )}
                        {offer.status === 'pending' && (
                          <Button
                            variant="ghost"
                            className="mt-3"
                            disabled={isSaving}
                            onClick={() =>
                              handleAction(
                                () => cancelOffer(offer.id),
                                t('volunteers:missionDashboard.offerWithdrawn'),
                              )
                            }
                          >
                            {t('volunteers:missionDashboard.withdrawOffer')}
                          </Button>
                        )}
                      </Card>
                    );
                  })
              )}
            </div>
          </section>
        </>
      )}

      {isAdmin && (
        <div className="grid gap-5 xl:grid-cols-[minmax(300px,0.8fr)_minmax(0,1.2fr)]">
          <div className="space-y-5">
            <Card className="border-rain-mist/20 bg-[#142c42]/82 p-5">
              <div className="flex items-center gap-3">
                <Users className="h-5 w-5 text-rain-mist" />
                <div>
                  <h2 className="font-semibold text-fog-silver">
                    {t('volunteers:directAssignment.title')}
                  </h2>
                  <p className="text-xs text-cloud-grey">
                    {t('volunteers:directAssignment.description')}
                  </p>
                </div>
              </div>
              <form onSubmit={handleAssignmentCreate} className="mt-5 space-y-4">
                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-fog-silver">
                    {t('volunteers:directAssignment.incident')}
                  </span>
                  <select
                    value={assignmentForm.incidentId}
                    onChange={(event) =>
                      setAssignmentForm((current) => ({
                        ...current,
                        incidentId: event.target.value,
                      }))
                    }
                    required
                    className="w-full rounded-xl border border-rain-mist/25 bg-storm-navy/50 px-3 py-3 text-sm text-fog-silver focus:border-rain-mist/60 focus:outline-none"
                  >
                    <option value="">{t('volunteers:selectOpenIncident')}</option>
                    {actionableIncidents.map((incident) => (
                      <option key={incident.id} value={incident.id}>
                        {incident.title} · {incident.location || t('volunteers:directAssignment.noLocation')}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-fog-silver">
                    {t('volunteers:directAssignment.teamOptional')}
                  </span>
                  <select
                    value={assignmentForm.teamId}
                    onChange={(event) =>
                      setAssignmentForm((current) => ({
                        ...current,
                        teamId: event.target.value,
                        volunteerIds: [],
                      }))
                    }
                    className="w-full rounded-xl border border-rain-mist/25 bg-storm-navy/50 px-3 py-3 text-sm text-fog-silver focus:border-rain-mist/60 focus:outline-none"
                  >
                    <option value="">{t('volunteers:chooseVolunteersInstead')}</option>
                    {activeTeams.map((team) => (
                      <option key={team.id} value={team.id}>
                        {team.name} · {t('volunteers:memberCount', {
                          count: (team.volunteerIds ?? []).length,
                        })}
                      </option>
                    ))}
                  </select>
                </label>
                {!assignmentForm.teamId && (
                  <fieldset>
                    <legend className="mb-2 text-sm font-medium text-fog-silver">
                      {t('volunteers:directAssignment.approvedVolunteers')}
                    </legend>
                    <div className="scroll-area max-h-44 space-y-2 overflow-y-auto rounded-xl border border-rain-mist/15 bg-storm-navy/25 p-3">
                      {eligibleVolunteers.length === 0 ? (
                        <p className="text-sm text-cloud-grey">
                          {t('volunteers:directAssignment.noEligibleVolunteers')}
                        </p>
                      ) : (
                        eligibleVolunteers.map((volunteer) => {
                          const availability =
                            profileById.get(Number(volunteer.id))?.effectiveAvailability ??
                            profileById.get(Number(volunteer.id))?.availability ??
                            'unavailable';
                          const availabilityKey = ['available', 'busy', 'unavailable'].includes(
                            availability,
                          )
                            ? availability
                            : 'unavailable';
                          return (
                            <label
                              key={volunteer.id}
                              className="flex items-center gap-2 text-sm text-cloud-grey"
                            >
                              <input
                                type="checkbox"
                                checked={assignmentForm.volunteerIds.includes(
                                  String(volunteer.id),
                                )}
                                onChange={() => toggleVolunteer(String(volunteer.id))}
                                className="accent-sky-300"
                              />
                              {volunteer.name}
                              <span className="text-xs">
                                {t(`volunteers:${availabilityKey}`)}
                              </span>
                            </label>
                          );
                        })
                      )}
                    </div>
                  </fieldset>
                )}
                <Input
                  label={t('volunteers:directAssignment.task')}
                  value={assignmentForm.task}
                  onChange={(event) =>
                    setAssignmentForm((current) => ({
                      ...current,
                      task: event.target.value,
                    }))
                  }
                  required
                  maxLength={300}
                />
                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-fog-silver">
                    {t('volunteers:directAssignment.instructions')}
                  </span>
                  <textarea
                    value={assignmentForm.instructions}
                    onChange={(event) =>
                      setAssignmentForm((current) => ({
                        ...current,
                        instructions: event.target.value,
                      }))
                    }
                    rows={3}
                    maxLength={2000}
                    className="w-full rounded-xl border border-rain-mist/25 bg-storm-navy/40 px-4 py-3 text-sm text-fog-silver focus:border-rain-mist/60 focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-fog-silver">
                    {t('volunteers:directAssignment.priority')}
                  </span>
                  <select
                    value={assignmentForm.priority}
                    onChange={(event) =>
                      setAssignmentForm((current) => ({
                        ...current,
                        priority: event.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-rain-mist/25 bg-storm-navy/50 px-3 py-3 text-sm capitalize text-fog-silver focus:border-rain-mist/60 focus:outline-none"
                  >
                    {['low', 'normal', 'high', 'urgent'].map((priority) => (
                      <option key={priority} value={priority}>
                        {t(`volunteers:directAssignment.priorities.${priority}`)}
                      </option>
                    ))}
                  </select>
                </label>
                <Input
                  label={t('volunteers:directAssignment.overrideReason')}
                  value={assignmentForm.overrideReason}
                  onChange={(event) =>
                    setAssignmentForm((current) => ({
                      ...current,
                      overrideReason: event.target.value,
                    }))
                  }
                  maxLength={500}
                />
                <Button
                  type="submit"
                  disabled={
                    isSaving ||
                    !assignmentForm.incidentId ||
                    (!assignmentForm.teamId && !assignmentForm.volunteerIds.length)
                  }
                  className="w-full"
                >
                  {t('volunteers:directAssignment.create')}
                </Button>
              </form>
            </Card>

            <Card className="border-rain-mist/20 bg-[#142c42]/82 p-5">
              <h2 className="flex items-center gap-2 font-semibold text-fog-silver">
                <AlertTriangle className="h-5 w-5 text-amber-200" />
                {t('volunteers:missionDashboard.incidentReviews')}
              </h2>
              <p className="mt-1 text-sm text-cloud-grey">
                {t('volunteers:missionDashboard.incidentReviewsDescription')}
              </p>
              {incidentReviews.filter((review) => review.status === 'pending').length === 0 ? (
                <p className="mt-4 text-sm text-cloud-grey">
                  {t('volunteers:missionDashboard.noIncidentReviews')}
                </p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {incidentReviews
                    .filter((review) => review.status === 'pending')
                    .map((review) => (
                      <li
                        key={review.id}
                         id={`assistance-review-${review.id}`}
                        className="rounded-xl border border-rain-mist/15 bg-storm-navy/25 p-3"
                      >
                        <p className="font-medium text-fog-silver">
                          {review.incidentSnapshot?.title ??
                            t('volunteers:missionDashboard.incidentNumber', {
                              id: review.incidentId,
                            })}
                        </p>
                        <p className="mt-1 text-xs text-cloud-grey">{review.reason}</p>
                        <Button
                          variant="secondary"
                          className="mt-3"
                          onClick={() => {
                            setReviewTarget(review);
                            setReviewReason('');
                          }}
                        >
                          {t('volunteers:missionDashboard.reviewActiveSupport')}
                        </Button>
                      </li>
                    ))}
                </ul>
              )}
            </Card>
          </div>

          <div className="space-y-5">
            <section>
              <h2 className="mb-3 text-lg font-semibold text-fog-silver">
                {t('volunteers:offersAwaitingReview')}
              </h2>
              {offers.filter((offer) => offer.status === 'pending').length === 0 ? (
                <EmptyState
                  icon={<HeartHandshake className="h-7 w-7" />}
                  title={t('volunteers:noOffersAwaitingReview')}
                  description={t('volunteers:noOffersAwaitingReviewDescription')}
                />
              ) : (
                <div className="space-y-3">
                  {offers
                    .filter((offer) => offer.status === 'pending')
                    .map((offer) => (
                      <Card
                        key={offer.id}
                        id={`assistance-offer-${offer.id}`}
                        className="border-rain-mist/20 bg-[#142c42]/82 p-5"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h3 className="font-semibold text-fog-silver">
                              {offer.incidentSnapshot?.title ??
                                t('volunteers:missionDashboard.incidentNumber', {
                                  id: offer.incidentId,
                                })}
                            </h3>
                            <p className="mt-1 text-sm text-cloud-grey">
                              {volunteerById.get(Number(offer.volunteerId))?.name ??
                                t('volunteers:missionDashboard.volunteerNumber', {
                                  id: offer.volunteerId,
                                })}
                              {' · '}
                              {offer.type}
                            </p>
                          </div>
                          <Button
                            variant="secondary"
                            onClick={() => {
                              setSelectedOffer(offer);
                              setOfferDecision('accepted');
                              setOfferReason('');
                              setOverrideReason('');
                            }}
                          >
                            {t('volunteers:reviewOffer')}
                          </Button>
                        </div>
                        <p className="mt-3 text-sm leading-6 text-cloud-grey">
                          {offer.description}
                        </p>
                        {offer.resources && (
                          <p className="mt-2 text-xs text-cloud-grey">
                            {t('volunteers:resources')}: {offer.resources}
                          </p>
                        )}
                      </Card>
                    ))}
                </div>
              )}
            </section>

            <section>
              <h2 className="mb-3 text-lg font-semibold text-fog-silver">
                {t('volunteers:assignmentHistory')}
              </h2>
              {ownAssignments.length === 0 ? (
                <EmptyState
                  icon={<ClipboardList className="h-7 w-7" />}
                  title={t('volunteers:noAssignmentsRecorded')}
                  description={t('volunteers:noAssignmentsRecordedDescription')}
                />
              ) : (
                <div className="space-y-3">
                  {[...ownAssignments]
                    .sort(
                      (a, b) =>
                        new Date(b.createdAt).getTime() -
                        new Date(a.createdAt).getTime(),
                    )
                    .map((assignment) => (
                      <Card
                        key={assignment.id}
                        id={`assistance-assignment-${assignment.id}`}
                        className="border-rain-mist/20 bg-[#142c42]/82 p-5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <h3 className="font-semibold text-fog-silver">
                              {assignment.task}
                            </h3>
                            <p className="mt-1 text-sm text-cloud-grey">
                              {assignment.incidentSnapshot?.title ??
                                t('volunteers:missionDashboard.incidentNumber', {
                                  id: assignment.incidentId,
                                })}
                              {' · '}
                              {volunteerById.get(Number(assignment.volunteerId))?.name ??
                                t('volunteers:missionDashboard.volunteerNumber', {
                                  id: assignment.volunteerId,
                                })}
                            </p>
                          </div>
                          <span className="rounded-full border border-rain-mist/20 px-2.5 py-1 text-xs capitalize text-cloud-grey">
                            {t(`common:status.${assignment.status}`, {
                              defaultValue: prettyStatus(assignment.status),
                            })}
                          </span>
                        </div>
                        {assignment.requiresAdminReview && (
                          <p className="mt-3 rounded-lg border border-amber-300/25 bg-amber-300/10 p-3 text-sm text-amber-100">
                            {t('volunteers:missionDashboard.reviewRequired', {
                              reason: assignment.incidentReviewReason,
                            })}
                          </p>
                        )}
                        {isAdmin && ACTIVE_ASSIGNMENTS.includes(assignment.status) && (
                          <Button
                            variant="danger"
                            className="mt-4"
                            onClick={() => {
                              setCancelTarget(assignment);
                              setCancelReason('');
                            }}
                          >
                            {t('volunteers:missionDashboard.cancelAssignment')}
                          </Button>
                        )}
                      </Card>
                    ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      <Modal
        isOpen={Boolean(teamChatTeam)}
        onClose={closeTeamChat}
        title={
          teamChatTeam ? (
            <span className="team-chat-heading">
              <span className="team-chat-heading-icon" aria-hidden="true">
                <Users className="h-5 w-5" />
              </span>
              <span className="team-chat-heading-copy">
                <span className="team-chat-heading-label">
                  {t('volunteers:missionDashboard.teamChatHeading')}
                </span>
                <span className="team-chat-heading-team">
                  {teamChatTeam.name}
                </span>
              </span>
            </span>
          ) : (
            t('volunteers:teamChats')
          )
        }
        className="team-chat-modal"
        footer={
          teamChatTeam?.isActive ? (
            <form
              onSubmit={handleTeamMessageSubmit}
              className="team-chat-composer"
            >
              <label className="sr-only" htmlFor="team-chat-message">
                {t('volunteers:missionDashboard.messageLabel')}
              </label>
              <textarea
                id="team-chat-message"
                value={teamMessageDraft}
                onChange={(event) => setTeamMessageDraft(event.target.value)}
                rows={1}
                maxLength={2000}
                placeholder={t('volunteers:messagePlaceholder')}
                disabled={isChatSending || isChatLoading}
                className="team-chat-input"
              />
              <Button
                type="submit"
                disabled={
                  isChatSending ||
                  isChatLoading ||
                  !teamMessageDraft.trim()
                }
                className="team-chat-send"
              >
                <Send className="me-2 h-4 w-4" />
                {isChatSending
                  ? t('volunteers:missionDashboard.sending')
                  : t('volunteers:missionDashboard.sendMessage')}
              </Button>
            </form>
          ) : null
        }
      >
        {teamChatTeam && (
          <div className="team-chat-content">
            <div className="team-chat-access">
              <LockKeyhole className="h-4 w-4 shrink-0" aria-hidden="true" />
              <p>{t('volunteers:missionDashboard.teamChatAccess')}</p>
            </div>
            {!teamChatTeam.isActive && (
              <Alert type="warning" title={t('volunteers:deactivatedTeam')}>
                {t('volunteers:missionDashboard.teamChatReadOnly')}
              </Alert>
            )}
            {chatError && (
              <Alert type="error" title={t('volunteers:teamChatError')}>
                {chatError}
              </Alert>
            )}
            <div
              role="log"
              aria-label={`${teamChatTeam.name} messages`}
              aria-live="polite"
              ref={teamChatLogRef}
              onScroll={handleChatLogScroll}
              className="team-chat-log scroll-area"
            >
              {isChatLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Spinner size="sm" label={t('volunteers:missionDashboard.loadingTeamMessages')} />
                </div>
              ) : teamChatMessages.length === 0 ? (
                <div className="team-chat-empty">
                  <MessageSquare className="h-10 w-10" aria-hidden="true" />
                  <p>{t('volunteers:missionDashboard.noTeamMessages')}</p>
                </div>
              ) : (
                teamChatMessages.map((message) => {
                  const senderLabel =
                    message.senderRole === 'admin'
                      ? t('volunteers:missionDashboard.adminSender')
                      : message.senderName;
                  const avatarInitials =
                    message.senderRole === 'admin'
                      ? 'AD'
                      : getInitials(senderLabel);
                  return (
                    <article
                      key={message.id}
                      id={`team-message-${message.id}`}
                      className={`team-chat-message ${
                        String(message.id) === requestedMessageId
                          ? 'team-chat-message--highlighted'
                          : ''
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`team-chat-avatar ${
                          message.senderRole === 'admin'
                            ? 'team-chat-avatar--admin'
                            : ''
                        }`}
                      >
                        {avatarInitials}
                      </span>
                      <div className="team-chat-message-body">
                        <div className="team-chat-message-meta">
                          <p className="font-medium text-fog-silver">
                            {senderLabel}
                          </p>
                          <div className="team-chat-message-meta-actions">
                            <time
                              dateTime={message.createdAt}
                              className="text-xs text-cloud-grey"
                            >
                              {formatMessageDate(message.createdAt)}
                            </time>
                            {isAdmin && (
                              <Button
                                type="button"
                                variant="ghost"
                                className="team-chat-delete-trigger"
                                aria-label={t(
                                  'volunteers:missionDashboard.deleteTeamMessage',
                                )}
                                aria-expanded={
                                  teamChatMessageTarget === message.id
                                }
                                aria-controls={
                                  teamChatMessageTarget === message.id
                                    ? `delete-team-message-${message.id}`
                                    : undefined
                                }
                                title={t(
                                  'volunteers:missionDashboard.deleteTeamMessage',
                                )}
                                disabled={isChatDeleting}
                                onClick={() =>
                                  setTeamChatMessageTarget((current) =>
                                    current === message.id ? null : message.id,
                                  )
                                }
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </Button>
                            )}
                          </div>
                        </div>
                        <p className="team-chat-message-text">
                          {message.content}
                        </p>
                        {isAdmin && teamChatMessageTarget === message.id && (
                          <div
                            id={`delete-team-message-${message.id}`}
                            className="team-chat-delete-confirm"
                            role="group"
                          >
                            <p>
                              {t(
                                'volunteers:missionDashboard.confirmDeleteTeamMessage',
                              )}
                            </p>
                            <div className="team-chat-delete-actions">
                              <Button
                                type="button"
                                variant="ghost"
                                disabled={isChatDeleting}
                                onClick={() => setTeamChatMessageTarget(null)}
                              >
                                {t('common:actions.cancel')}
                              </Button>
                              <Button
                                type="button"
                                variant="danger"
                                disabled={isChatDeleting}
                                onClick={() =>
                                  void handleTeamMessageDelete(message)
                                }
                              >
                                <Trash2 className="me-2 h-4 w-4" aria-hidden="true" />
                                {isChatDeleting
                                  ? t('common:actions.loading')
                                  : t(
                                      'volunteers:missionDashboard.deleteTeamMessage',
                                    )}
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(selectedOffer)}
        onClose={() => setSelectedOffer(null)}
        title={t('volunteers:reviewOffer')}
        className="max-w-xl"
      >
        {selectedOffer && (
          <div className="space-y-4">
            <p className="text-sm leading-6 text-cloud-grey">
              {t('volunteers:missionDashboard.offerSummary', {
                name:
                  volunteerById.get(Number(selectedOffer.volunteerId))?.name ??
                  t('volunteers:missionDashboard.volunteerNumber', {
                    id: selectedOffer.volunteerId,
                  }),
                type: selectedOffer.type,
                incident:
                  selectedOffer.incidentSnapshot?.title ??
                  t('volunteers:missionDashboard.incidentNumber', {
                    id: selectedOffer.incidentId,
                  }),
              })}
            </p>
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-fog-silver">
                {t('volunteers:missionDashboard.decision')}
              </span>
              <select
                value={offerDecision}
                onChange={(event) => setOfferDecision(event.target.value)}
                className="w-full rounded-xl border border-rain-mist/25 bg-storm-navy/50 px-3 py-3 text-sm text-fog-silver focus:border-rain-mist/60 focus:outline-none"
              >
                <option value="accepted">{t('volunteers:acceptAndCreateAssignment')}</option>
                <option value="rejected">{t('volunteers:rejectOffer')}</option>
              </select>
            </label>
            {offerDecision === 'rejected' ? (
              <label className="block">
                <span className="mb-2 block text-sm font-medium text-fog-silver">
                  {t('volunteers:missionDashboard.rejectionReasonRequired')}
                </span>
                <textarea
                  value={offerReason}
                  onChange={(event) => setOfferReason(event.target.value)}
                  rows={3}
                  maxLength={1000}
                  className="w-full rounded-xl border border-rain-mist/25 bg-storm-navy/40 px-4 py-3 text-sm text-fog-silver focus:border-rain-mist/60 focus:outline-none"
                />
              </label>
            ) : (
              <Input
                label={t('volunteers:missionDashboard.overrideReason')}
                value={overrideReason}
                onChange={(event) => setOverrideReason(event.target.value)}
                maxLength={500}
              />
            )}
            <div className="flex justify-end gap-2 border-t border-rain-mist/15 pt-4">
              <Button variant="ghost" onClick={() => setSelectedOffer(null)}>
                {t('common:actions.close')}
              </Button>
              <Button
                variant={offerDecision === 'rejected' ? 'danger' : 'primary'}
                disabled={
                  isSaving ||
                  (offerDecision === 'rejected' && !offerReason.trim())
                }
                onClick={handleOfferReview}
              >
                {offerDecision === 'accepted'
                  ? t('volunteers:missionDashboard.acceptOffer')
                  : t('volunteers:missionDashboard.rejectOffer')}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(completionAssignment)}
        onClose={() => setCompletionAssignment(null)}
        title={t('volunteers:submitCompletion')}
        className="max-w-xl"
      >
        {completionAssignment && (
          <form onSubmit={handleCompletionSubmit} className="space-y-4">
            <p className="text-sm text-cloud-grey">
              {completionAssignment.task} ·{' '}
              {completionAssignment.incidentSnapshot?.title}
            </p>
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-fog-silver">
                {t('volunteers:missionDashboard.completionDescription')}
              </span>
              <textarea
                value={completionForm.description}
                onChange={(event) =>
                  setCompletionForm((current) => ({
                    ...current,
                    description: event.target.value,
                  }))
                }
                rows={4}
                maxLength={2000}
                required
                className="w-full rounded-xl border border-rain-mist/25 bg-storm-navy/40 px-4 py-3 text-sm text-fog-silver focus:border-rain-mist/60 focus:outline-none"
              />
            </label>
            <Input
              label={t('volunteers:missionDashboard.notesOptional')}
              value={completionForm.notes}
              onChange={(event) =>
                setCompletionForm((current) => ({
                  ...current,
                  notes: event.target.value,
                }))
              }
              maxLength={1000}
            />
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-fog-silver">
                {t('volunteers:missionDashboard.privateEvidence')}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                multiple
                onChange={(event) =>
                  setCompletionForm((current) => ({
                    ...current,
                    files: Array.from(event.target.files ?? []),
                  }))
                }
                className="block w-full text-sm text-cloud-grey file:me-3 file:rounded-lg file:border-0 file:bg-rain-blue/40 file:px-3 file:py-2 file:text-sm file:text-fog-silver"
              />
              <span className="mt-1 block text-xs text-cloud-grey">
                {t('volunteers:missionDashboard.evidenceUploadDescription')}
              </span>
            </label>
            {completionForm.files.length > 0 && (
              <p className="text-xs text-cloud-grey">
                {t('volunteers:missionDashboard.filesSelected', {
                  count: completionForm.files.length,
                })}
              </p>
            )}
            <div className="flex justify-end gap-2 border-t border-rain-mist/15 pt-4">
              <Button
                variant="ghost"
                onClick={() => setCompletionAssignment(null)}
              >
                {t('common:actions.cancel')}
              </Button>
              <Button type="submit" disabled={isSaving}>
                {t('volunteers:missionDashboard.sendForReview')}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        title={t('volunteers:reviewIncidentAssistance')}
        className="max-w-xl"
      >
        {reviewTarget && (
          <div className="space-y-4">
            <div className="rounded-xl border border-rain-mist/15 bg-storm-navy/30 p-4">
              <h3 className="font-semibold text-fog-silver">
                {reviewTarget.incidentSnapshot?.title ??
                  t('volunteers:missionDashboard.incidentNumber', {
                    id: reviewTarget.incidentId,
                  })}
              </h3>
              <p className="mt-1 text-sm text-cloud-grey">{reviewTarget.reason}</p>
            </div>
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-fog-silver">
                {t('volunteers:missionDashboard.decision')}
              </span>
              <select
                value={reviewResolution}
                onChange={(event) => setReviewResolution(event.target.value)}
                className="w-full rounded-xl border border-rain-mist/25 bg-storm-navy/50 px-3 py-3 text-sm text-fog-silver focus:border-rain-mist/60 focus:outline-none"
              >
                <option value="cancel">{t('volunteers:cancelActiveRecords')}</option>
                <option value="continue">{t('volunteers:keepAssistanceActive')}</option>
              </select>
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-fog-silver">
                {t('volunteers:missionDashboard.reviewReasonRequired')}
              </span>
              <textarea
                value={reviewReason}
                onChange={(event) => setReviewReason(event.target.value)}
                rows={3}
                maxLength={1000}
                className="w-full rounded-xl border border-rain-mist/25 bg-storm-navy/40 px-4 py-3 text-sm text-fog-silver focus:border-rain-mist/60 focus:outline-none"
              />
            </label>
            <div className="flex justify-end gap-2 border-t border-rain-mist/15 pt-4">
              <Button variant="ghost" onClick={() => setReviewTarget(null)}>
                {t('common:actions.close')}
              </Button>
              <Button
                variant={reviewResolution === 'cancel' ? 'danger' : 'primary'}
                disabled={isSaving || !reviewReason.trim()}
                onClick={handleReviewResolution}
              >
                {t('volunteers:missionDashboard.completeReview')}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title={t('volunteers:cancelAssignment')}
        className="max-w-lg"
      >
        {cancelTarget && (
          <div className="space-y-4">
            <p className="text-sm leading-6 text-cloud-grey">
              {t('volunteers:missionDashboard.cancelAssignmentDescription')}
            </p>
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-fog-silver">
                {t('volunteers:missionDashboard.cancellationReasonRequired')}
              </span>
              <textarea
                value={cancelReason}
                onChange={(event) => setCancelReason(event.target.value)}
                rows={3}
                maxLength={1000}
                className="w-full rounded-xl border border-rain-mist/25 bg-storm-navy/40 px-4 py-3 text-sm text-fog-silver focus:border-rain-mist/60 focus:outline-none"
              />
            </label>
            <div className="flex justify-end gap-2 border-t border-rain-mist/15 pt-4">
              <Button variant="ghost" onClick={() => setCancelTarget(null)}>
                {t('volunteers:missionDashboard.keepAssignment')}
              </Button>
              <Button
                variant="danger"
                disabled={isSaving || !cancelReason.trim()}
                onClick={handleAssignmentCancel}
              >
                {t('volunteers:missionDashboard.cancelAssignment')}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </motion.main>
  );
};

export default Assistance;
