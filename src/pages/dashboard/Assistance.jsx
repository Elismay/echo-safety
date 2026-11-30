import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  ClipboardList,
  Clock3,
  HeartHandshake,
  MapPin,
  MessageSquare,
  Send,
  ShieldCheck,
  Users,
} from 'lucide-react';
import Alert from '../../components/common/Alert';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import EmptyState from '../../components/common/EmptyState';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import Spinner from '../../components/common/Spinner';
import { useIncidents } from '../../context/incidentsContext';
import { useNotifications } from '../../context/notificationsContext';
import { useVolunteers } from '../../context/volunteersContext';
import { useAuth } from '../../hooks/useAuth';
import { useTranslation } from 'react-i18next';
import { formatLocalizedDateTime } from '../../utils/localeFormat';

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

const prettyStatus = (value) => String(value ?? 'unknown').replaceAll('_', ' ');

const getInitials = (name) =>
  String(name || 'User')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? '')
    .join('')
    .toUpperCase();

const Assistance = () => {
  const { t, i18n } = useTranslation(['volunteers', 'common', 'reports']);
  const formatMessageDate = (value) =>
    formatLocalizedDateTime(value, i18n.language) ?? t('common:actions.unknownTime');
  const { user, isAdmin } = useAuth();
  const shouldReduceMotion = useReducedMotion();
  const { incidents, isLoading: areIncidentsLoading } = useIncidents();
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
    submitOffer,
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
  } = useVolunteers();
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [offerForm, setOfferForm] = useState({
    type: '',
    description: '',
    resources: '',
  });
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
  const [chatError, setChatError] = useState('');
  const handledTeamRoute = useRef(null);
  const handledEntityRoute = useRef(null);
  const handledMessageRoute = useRef(null);
  const handledIncidentRoute = useRef(null);

  const userId = Number(user?.id);
  const profile = useMemo(
    () => profiles.find((item) => Number(item.userId) === userId) ?? null,
    [profiles, userId],
  );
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

  const handleAction = async (
    action,
    message,
    formatError = (actionError) => actionError.message ?? 'The requested action failed.',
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
      } catch (chatLoadError) {
        setChatError(chatLoadError.message ?? 'Could not load this team chat.');
      } finally {
        setIsChatLoading(false);
      }

      if (messagesLoaded) {
        try {
          await markTeamChatRead(team.id);
        } catch (readError) {
          setChatError(
            `Chat opened, but its notifications could not be marked as read: ${readError.message}`,
          );
        }
      }
    },
    [getTeamMessages, markTeamChatRead],
  );

  const requestedTeamId = searchParams.get('teamId');
  const requestedIncidentId = searchParams.get('incidentId');
  const requestedIncidentAction = searchParams.get('action');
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
        setFormError('This team chat is no longer available to your account.'),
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
          setFormError('This assistance offer is no longer available to your account.');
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
          setFormError('This completion report is no longer available to your account.');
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
          setFormError('This assignment is no longer available to your account.');
        } else {
          scrollToTarget(`assistance-assignment-${assignment.id}`);
        }
        return;
      }

      const review = incidentReviews.find(
        (item) => String(item.id) === requestedReviewId,
      );
      if (!review) {
        setFormError('This incident review is no longer available to your account.');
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
        setChatError('The referenced team message is no longer available.'),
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
  ]);

  const handleTeamMessageSubmit = async (event) => {
    event.preventDefault();
    if (!teamChatTeam || !teamMessageDraft.trim() || isChatSending) return;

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
      setChatError(sendError.message ?? 'Could not send this message.');
    } finally {
      setIsChatSending(false);
    }
  };

  const closeTeamChat = () => {
    setTeamChatTeam(null);
    setTeamChatMessages([]);
    setTeamMessageDraft('');
    setChatError('');
  };

  const openOffer = useCallback(
    (incident) => {
      setSelectedIncident(incident);
      setOfferForm({
        type: profile?.assistanceTypes?.[0] ?? '',
        description: '',
        resources: '',
      });
      setFormError('');
    },
    [profile?.assistanceTypes],
  );

  useEffect(() => {
    if (!requestedIncidentId || requestedIncidentAction !== 'offer') {
      handledIncidentRoute.current = null;
      return;
    }
    const routeKey = `${requestedIncidentId}:${requestedIncidentAction}`;
    if (
      isLoading ||
      areIncidentsLoading ||
      handledIncidentRoute.current === routeKey
    ) {
      return;
    }
    handledIncidentRoute.current = routeKey;

    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      const incident = incidents.find(
        (item) => String(item.id) === requestedIncidentId,
      );
      if (!incident) {
        setFormError('This incident is no longer available for an assistance offer.');
      } else if (isAdmin) {
        setFormError('Administrators coordinate offers and assignments from this page.');
      } else if (user?.role === 'user' && user?.volunteerStatus === 'approved') {
        openOffer(incident);
      } else {
        setFormError('An approved volunteer account is required to offer assistance.');
      }
    });
    return () => {
      active = false;
    };
  }, [
    areIncidentsLoading,
    incidents,
    isAdmin,
    isLoading,
    openOffer,
    requestedIncidentAction,
    requestedIncidentId,
    user,
  ]);

  const handleOfferSubmit = async (event) => {
    event.preventDefault();
    if (!selectedIncident) return;
    const saved = await handleAction(
      () =>
        submitOffer({
          incidentId: selectedIncident.id,
          ...offerForm,
        }),
      'Assistance offer sent to administrators.',
    );
    if (saved) setSelectedIncident(null);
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
        ? 'Offer accepted and an assignment created.'
        : 'Offer rejected with the recorded reason.',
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
      'Completion report submitted for administrator review.',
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
        ? 'Active assistance records cancelled after review.'
        : 'Administrator review complete; assistance records remain active.',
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
      'Assignment cancelled; its history is retained.',
    );
    if (saved) {
      setCancelTarget(null);
      setCancelReason('');
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[420px] items-center justify-center">
        <Spinner size="lg" label="Loading assistance operations..." />
      </div>
    );
  }

  const isApprovedVolunteer = user?.role === 'user' && user?.volunteerStatus === 'approved';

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
          {formError || error}
        </Alert>
      )}
      {success && (
        <Alert type="success" title={t('common:actions.success')}>
          {success}
        </Alert>
      )}

      <section aria-labelledby="team-chats-heading" className="space-y-4">
        <div>
          <h2
            id="team-chats-heading"
            className="flex items-center gap-2 text-xl font-semibold text-fog-silver"
          >
            <MessageSquare className="h-5 w-5 text-rain-mist" />
            {t('volunteers:teamChats')}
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
                    {team.specialization || 'General response'}
                  </p>
                  <p className="mt-1 text-xs text-cloud-grey">
                    {t('volunteers:memberCount', { count: (team.volunteerIds ?? []).length })}
                    {!team.isActive ? ` · ${t('volunteers:deactivatedTeam')}` : ''}
                  </p>
                </div>
                <Button
                  variant="secondary"
                  disabled={isChatLoading}
                  aria-label={t('volunteers:openTeamChat', { teamName: team.name })}
                  onClick={() => openTeamChat(team)}
                >
                  <MessageSquare className="mr-2 h-4 w-4" />
                  {t('volunteers:openChat')}
                </Button>
              </Card>
            ))}
          </div>
        )}
      </section>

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
          <section aria-labelledby="incident-offers-heading">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="incident-offers-heading" className="text-xl font-semibold text-fog-silver">
                  {t('volunteers:openIncidents')}
                </h2>
                <p className="mt-1 text-sm text-cloud-grey">
                  {t('volunteers:offerProfileSupport')}
                </p>
              </div>
              <Link
                to="/volunteers"
                className="text-sm text-rain-mist underline-offset-4 hover:underline"
              >
                {t('volunteers:updateCapabilities')}
              </Link>
            </div>
            {actionableIncidents.length === 0 ? (
              <EmptyState
                icon={<MapPin className="h-7 w-7" />}
                title={t('volunteers:noOpenIncidents')}
                description={t('volunteers:noOpenIncidentsDescription')}
              />
            ) : (
              <div className="grid gap-3 lg:grid-cols-2">
                {actionableIncidents.map((incident) => {
                  const alreadyOffered = ownOffers.some(
                    (offer) =>
                      Number(offer.incidentId) === Number(incident.id) &&
                      ['pending', 'accepted', 'completion_pending', 'needs_review'].includes(
                        offer.status,
                      ),
                  );
                  return (
                    <Card
                      key={incident.id}
                      className="border-rain-mist/20 bg-[#142c42]/82 p-5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="font-semibold text-fog-silver">
                            {incident.title}
                          </h3>
                          <p className="mt-1 flex items-center gap-1.5 text-sm text-cloud-grey">
                            <MapPin className="h-3.5 w-3.5 shrink-0" />
                            {incident.location || t('reports:locationMissing')}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full border border-rain-mist/20 bg-rain-blue/20 px-2.5 py-1 text-xs capitalize text-cloud-grey">
                          {incident.severity
                            ? t(`common:severity.${String(incident.severity).toLowerCase()}`)
                            : t('common:severity.unclassified')}
                        </span>
                      </div>
                      <p className="mt-3 text-sm text-cloud-grey">
                        {incident.type} · {incident.status}
                      </p>
                      <Button
                        className="mt-4"
                        disabled={
                          alreadyOffered || profile?.isCurrentlySuspended
                        }
                        onClick={() => openOffer(incident)}
                      >
                        {alreadyOffered ? t('volunteers:offerAlreadyActive') : t('volunteers:offerAssistance')}
                      </Button>
                    </Card>
                  );
                })}
              </div>
            )}
          </section>

          <section className="grid gap-5 xl:grid-cols-2">
            <div>
              <h2 className="mb-4 flex items-center gap-2 text-xl font-semibold text-fog-silver">
                <ClipboardList className="h-5 w-5 text-rain-mist" />
                {t('volunteers:yourAssignments')}
              </h2>
              {ownAssignments.length === 0 ? (
                <EmptyState
                  icon={<ClipboardList className="h-7 w-7" />}
                  title={t('volunteers:noAssignments')}
                  description={t('volunteers:noAssignmentsDescription')}
                />
              ) : (
                <div className="space-y-3">
                  {[...ownAssignments]
                    .sort(
                      (a, b) =>
                        new Date(b.createdAt).getTime() -
                        new Date(a.createdAt).getTime(),
                    )
                    .map((assignment) => {
                      const assignmentCompletions = completions
                        .filter(
                          (item) => item.assignmentId === assignment.id,
                        )
                        .sort(
                          (a, b) =>
                            new Date(b.createdAt).getTime() -
                            new Date(a.createdAt).getTime(),
                        );
                      return (
                        <Card
                          key={assignment.id}
                          id={`assistance-assignment-${assignment.id}`}
                          className="border-rain-mist/20 bg-[#142c42]/82 p-5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="font-semibold text-fog-silver">
                              {assignment.task}
                            </h3>
                            <span className="rounded-full border border-rain-mist/20 px-2.5 py-1 text-xs capitalize text-cloud-grey">
                              {prettyStatus(assignment.status)}
                            </span>
                          </div>
                          <p className="mt-2 text-sm text-cloud-grey">
                            {assignment.incidentSnapshot?.title ??
                              `Incident #${assignment.incidentId}`}
                          </p>
                          <p className="mt-1 text-xs text-cloud-grey">
                            {assignment.incidentSnapshot?.location || 'Location not recorded'} ·{' '}
                            {assignment.priority} priority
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
                                  <p className="text-xs font-medium capitalize text-rain-mist">
                                    {prettyStatus(completion.reviewStatus)}
                                  </p>
                                  <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-cloud-grey">
                                    {completion.description}
                                  </p>
                                  {completion.notes && (
                                    <p className="mt-2 text-xs text-cloud-grey">
                                      Notes: {completion.notes}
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
                                    'Assignment accepted.',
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
                                    'Assignment marked in progress.',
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
                    })}
                </div>
              )}
            </div>

            <div>
              <h2 className="mb-4 flex items-center gap-2 text-xl font-semibold text-fog-silver">
                <Clock3 className="h-5 w-5 text-rain-mist" />
                {t('volunteers:yourOffers')}
              </h2>
              {ownOffers.length === 0 ? (
                <EmptyState
                  icon={<HeartHandshake className="h-7 w-7" />}
                  title={t('volunteers:noAssistanceOffers')}
                  description={t('volunteers:noAssistanceOffersDescription')}
                />
              ) : (
                <div className="space-y-3">
                  {[...ownOffers]
                    .sort(
                      (a, b) =>
                        new Date(b.createdAt).getTime() -
                        new Date(a.createdAt).getTime(),
                    )
                    .map((offer) => (
                      <Card
                        key={offer.id}
                        id={`assistance-offer-${offer.id}`}
                        className="border-rain-mist/20 bg-[#142c42]/82 p-5"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <h3 className="font-semibold text-fog-silver">
                            {offer.incidentSnapshot?.title ??
                              `Incident #${offer.incidentId}`}
                          </h3>
                          <span className="rounded-full border border-rain-mist/20 px-2.5 py-1 text-xs capitalize text-cloud-grey">
                            {prettyStatus(offer.status)}
                          </span>
                        </div>
                        <p className="mt-2 text-sm text-cloud-grey">
                          {offer.type} · {offer.description}
                        </p>
                        {offer.rejectionReason && (
                          <p className="mt-2 text-sm text-amber-100">
                            Reason: {offer.rejectionReason}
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
                                'Assistance offer cancelled.',
                              )
                            }
                          >
                            Withdraw offer
                          </Button>
                        )}
                      </Card>
                    ))}
                </div>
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
                Incident assistance reviews
              </h2>
              <p className="mt-1 text-sm text-cloud-grey">
                Resolved or deleted incidents with active help require an administrator decision.
              </p>
              {incidentReviews.filter((review) => review.status === 'pending').length === 0 ? (
                <p className="mt-4 text-sm text-cloud-grey">
                  No active assistance reviews.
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
                            `Incident #${review.incidentId}`}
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
                          Review active support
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
                                `Incident #${offer.incidentId}`}
                            </h3>
                            <p className="mt-1 text-sm text-cloud-grey">
                              {volunteerById.get(Number(offer.volunteerId))?.name ??
                                `Volunteer #${offer.volunteerId}`}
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
                                `Incident #${assignment.incidentId}`}
                              {' · '}
                              {volunteerById.get(Number(assignment.volunteerId))?.name ??
                                `Volunteer #${assignment.volunteerId}`}
                            </p>
                          </div>
                          <span className="rounded-full border border-rain-mist/20 px-2.5 py-1 text-xs capitalize text-cloud-grey">
                            {prettyStatus(assignment.status)}
                          </span>
                        </div>
                        {assignment.requiresAdminReview && (
                          <p className="mt-3 rounded-lg border border-amber-300/25 bg-amber-300/10 p-3 text-sm text-amber-100">
                            Review required: {assignment.incidentReviewReason}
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
                            Cancel assignment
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
        title={teamChatTeam ? t('volunteers:teamChatTitle', { teamName: teamChatTeam.name }) : t('volunteers:teamChats')}
        className="max-w-2xl"
      >
        {teamChatTeam && (
          <div className="space-y-4">
            <p className="text-sm text-cloud-grey">
              This private chat is available to current team members and administrators.
            </p>
            {chatError && (
              <Alert type="error" title={t('volunteers:teamChatError')}>
                {chatError}
              </Alert>
            )}
            <div
              role="log"
              aria-label={`${teamChatTeam.name} messages`}
              aria-live="polite"
              className="scroll-area max-h-[50vh] min-h-40 space-y-3 overflow-y-auto rounded-xl border border-rain-mist/20 bg-storm-navy/35 p-4"
            >
              {isChatLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Spinner size="sm" label="Loading team messages" />
                </div>
              ) : teamChatMessages.length === 0 ? (
                <p className="py-8 text-center text-sm text-cloud-grey">
                  No messages yet. Send the first team update.
                </p>
              ) : (
                teamChatMessages.map((message) => {
                  const senderLabel =
                    message.senderRole === 'admin'
                      ? 'Admin'
                      : message.senderName;
                  const avatarInitials =
                    message.senderRole === 'admin'
                      ? 'AD'
                      : getInitials(senderLabel);
                  return (
                    <article
                      key={message.id}
                      id={`team-message-${message.id}`}
                      className={`flex items-start gap-3 rounded-xl border border-rain-mist/15 bg-[#142c42]/75 p-3 ${
                        String(message.id) === requestedMessageId
                          ? 'ring-1 ring-rain-mist/50'
                          : ''
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${
                          message.senderRole === 'admin'
                            ? 'border-sky-200/30 bg-sky-200/15 text-sky-100'
                            : 'border-rain-mist/25 bg-rain-blue/35 text-fog-silver'
                        }`}
                      >
                        {avatarInitials}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                          <p className="font-medium text-fog-silver">
                            {senderLabel}
                          </p>
                          <time
                            dateTime={message.createdAt}
                            className="text-xs text-cloud-grey"
                          >
                            {formatMessageDate(message.createdAt)}
                          </time>
                        </div>
                        <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-cloud-grey">
                          {message.content}
                        </p>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
            <form onSubmit={handleTeamMessageSubmit} className="space-y-3">
              <label className="block">
                <span className="mb-2 block text-sm font-medium text-fog-silver">
                  Message
                </span>
                <textarea
                  value={teamMessageDraft}
                  onChange={(event) => setTeamMessageDraft(event.target.value)}
                  rows={3}
                  maxLength={2000}
                  placeholder={t('volunteers:messagePlaceholder')}
                  disabled={isChatSending || isChatLoading}
                  className="w-full rounded-xl border border-rain-mist/25 bg-storm-navy/40 px-4 py-3 text-sm text-fog-silver placeholder:text-cloud-grey/60 focus:border-rain-mist/60 focus:outline-none focus:ring-2 focus:ring-rain-mist/20"
                />
              </label>
              <div className="flex justify-end border-t border-rain-mist/15 pt-3">
                <Button
                  type="submit"
                  disabled={
                    isChatSending ||
                    isChatLoading ||
                    !teamMessageDraft.trim()
                  }
                >
                  <Send className="mr-2 h-4 w-4" />
                  {isChatSending ? 'Sending…' : 'Send message'}
                </Button>
              </div>
            </form>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(selectedIncident)}
        onClose={() => setSelectedIncident(null)}
        title={t('volunteers:offerAssistance')}
        className="max-w-xl"
      >
        {selectedIncident && (
          <form onSubmit={handleOfferSubmit} className="space-y-4">
            <div className="rounded-xl border border-rain-mist/15 bg-storm-navy/30 p-4">
              <h3 className="font-semibold text-fog-silver">
                {selectedIncident.title}
              </h3>
              <p className="mt-1 text-sm text-cloud-grey">
                {selectedIncident.location || 'Location not provided'}
              </p>
            </div>
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-fog-silver">
                Assistance type
              </span>
              <select
                value={offerForm.type}
                onChange={(event) =>
                  setOfferForm((current) => ({ ...current, type: event.target.value }))
                }
                required
                className="w-full rounded-xl border border-rain-mist/25 bg-storm-navy/50 px-3 py-3 text-sm text-fog-silver focus:border-rain-mist/60 focus:outline-none"
              >
                <option value="">{t('volunteers:chooseSupportType')}</option>
                {(profile?.assistanceTypes ?? []).map((type) => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-fog-silver">
                How can you help?
              </span>
              <textarea
                value={offerForm.description}
                onChange={(event) =>
                  setOfferForm((current) => ({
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
              label="Resources you can provide (optional)"
              value={offerForm.resources}
              onChange={(event) =>
                setOfferForm((current) => ({
                  ...current,
                  resources: event.target.value,
                }))
              }
              maxLength={1000}
            />
            <div className="flex justify-end gap-2 border-t border-rain-mist/15 pt-4">
              <Button variant="ghost" onClick={() => setSelectedIncident(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving || !offerForm.type}>
                Send offer
              </Button>
            </div>
          </form>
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
              {volunteerById.get(Number(selectedOffer.volunteerId))?.name ??
                `Volunteer #${selectedOffer.volunteerId}`}{' '}
              offered {selectedOffer.type} for{' '}
              {selectedOffer.incidentSnapshot?.title ?? 'this incident'}.
            </p>
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-fog-silver">
                Decision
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
                  Rejection reason (required)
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
                label="Override reason if volunteer is busy/unavailable"
                value={overrideReason}
                onChange={(event) => setOverrideReason(event.target.value)}
                maxLength={500}
              />
            )}
            <div className="flex justify-end gap-2 border-t border-rain-mist/15 pt-4">
              <Button variant="ghost" onClick={() => setSelectedOffer(null)}>
                Close
              </Button>
              <Button
                variant={offerDecision === 'rejected' ? 'danger' : 'primary'}
                disabled={
                  isSaving ||
                  (offerDecision === 'rejected' && !offerReason.trim())
                }
                onClick={handleOfferReview}
              >
                {offerDecision === 'accepted' ? 'Accept offer' : 'Reject offer'}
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
                Completion description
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
              label="Notes (optional)"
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
                Private evidence (optional)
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
                className="block w-full text-sm text-cloud-grey file:mr-3 file:rounded-lg file:border-0 file:bg-rain-blue/40 file:px-3 file:py-2 file:text-sm file:text-fog-silver"
              />
              <span className="mt-1 block text-xs text-cloud-grey">
                Up to five JPG, PNG, WebP, or PDF files, 10 MB each. Files remain private.
              </span>
            </label>
            {completionForm.files.length > 0 && (
              <p className="text-xs text-cloud-grey">
                {completionForm.files.length} file(s) selected
              </p>
            )}
            <div className="flex justify-end gap-2 border-t border-rain-mist/15 pt-4">
              <Button
                variant="ghost"
                onClick={() => setCompletionAssignment(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving}>
                Send for review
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
                  `Incident #${reviewTarget.incidentId}`}
              </h3>
              <p className="mt-1 text-sm text-cloud-grey">{reviewTarget.reason}</p>
            </div>
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-fog-silver">
                Decision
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
                Review reason (required)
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
                Close
              </Button>
              <Button
                variant={reviewResolution === 'cancel' ? 'danger' : 'primary'}
                disabled={isSaving || !reviewReason.trim()}
                onClick={handleReviewResolution}
              >
                Complete review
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
              This cancels the assignment but keeps its record and incident
              relationship for history.
            </p>
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-fog-silver">
                Cancellation reason (required)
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
                Keep assignment
              </Button>
              <Button
                variant="danger"
                disabled={isSaving || !cancelReason.trim()}
                onClick={handleAssignmentCancel}
              >
                Cancel assignment
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </motion.main>
  );
};

export default Assistance;
