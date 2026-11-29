import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Activity,
  BadgeCheck,
  ClipboardCheck,
  Clock3,
  FileLock2,
  Flag,
  HeartHandshake,
  Shield,
  Users,
} from 'lucide-react';
import Alert from '../../components/common/Alert';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import EmptyState from '../../components/common/EmptyState';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import Spinner from '../../components/common/Spinner';
import { useAuth } from '../../hooks/useAuth';
import { useVolunteers } from '../../context/volunteersContext';
import { downloadPrivateEvidence } from '../../utils/privateEvidence';

const TABS = [
  { id: 'applications', label: 'Applications' },
  { id: 'roster', label: 'Volunteer roster' },
  { id: 'teams', label: 'Teams' },
  { id: 'completions', label: 'Completion review' },
  { id: 'performance', label: 'Performance' },
];

const dateLabel = (value) => {
  if (!value) return 'Not recorded';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Not recorded'
    : date.toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
};

const statusClass = (status) => {
  if (['approved', 'available', 'completed', 'verified', 'confirmed'].includes(status)) {
    return 'border-sky-300/30 bg-sky-300/10 text-sky-100';
  }
  if (['pending', 'busy', 'completion_pending'].includes(status)) {
    return 'border-amber-300/30 bg-amber-300/10 text-amber-100';
  }
  if (['rejected', 'unavailable', 'cancelled'].includes(status)) {
    return 'border-slate-300/25 bg-slate-300/10 text-slate-200';
  }
  return 'border-rain-mist/20 bg-rain-blue/20 text-cloud-grey';
};

const StatusPill = ({ value }) => (
  <span
    className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium capitalize ${statusClass(value)}`}
  >
    {String(value || 'unknown').replaceAll('_', ' ')}
  </span>
);

const AdminVolunteers = () => {
  const { user } = useAuth();
  const shouldReduceMotion = useReducedMotion();
  const [searchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const {
    applications,
    profiles,
    teams,
    users,
    completions,
    metrics,
    isLoading,
    error,
    reviewApplication,
    setSuspension,
    updateVerification,
    getEvidence,
    getActivity,
    createTeam,
    updateTeam,
    updateTeamMember,
    deactivateTeam,
    reviewCompletion,
  } = useVolunteers();
  const [activeTab, setActiveTab] = useState(
    () => TABS.some((tab) => tab.id === requestedTab) ? requestedTab : 'applications',
  );
  const [search, setSearch] = useState('');
  const [applicationStatus, setApplicationStatus] = useState('pending');
  const [selectedApplication, setSelectedApplication] = useState(null);
  const [reviewReason, setReviewReason] = useState('');
  const [suspensionTarget, setSuspensionTarget] = useState(null);
  const [suspensionReason, setSuspensionReason] = useState('');
  const [suspensionUntil, setSuspensionUntil] = useState('');
  const [verificationTarget, setVerificationTarget] = useState(null);
  const [verificationForm, setVerificationForm] = useState({
    identityStatus: 'unverified',
    experienceStatus: 'unverified',
    certificates: '',
    notes: '',
  });
  const [activity, setActivity] = useState(null);
  const [completionTarget, setCompletionTarget] = useState(null);
  const [completionReason, setCompletionReason] = useState('');
  const [teamForm, setTeamForm] = useState({
    name: '',
    specialization: '',
    operatingAreas: '',
    description: '',
  });
  const [editingTeam, setEditingTeam] = useState(null);
  const [memberSelections, setMemberSelections] = useState({});
  const [isSaving, setIsSaving] = useState(false);
  const [pageError, setPageError] = useState('');
  const [success, setSuccess] = useState('');
  const handledTarget = useRef(null);
  const applicationId = searchParams.get('applicationId');
  const completionId = searchParams.get('completionId');
  const teamId = searchParams.get('teamId');
  const volunteerId = searchParams.get('volunteerId');

  const profileByUser = useMemo(
    () => new Map(profiles.map((profile) => [Number(profile.userId), profile])),
    [profiles],
  );
  const userById = useMemo(
    () => new Map(users.map((item) => [Number(item.id), item])),
    [users],
  );
  const lastActivityByUser = useMemo(
    () =>
      new Map(
        (metrics?.lastActivityByVolunteer ?? []).map((item) => [
          Number(item.userId),
          item.lastActivity,
        ]),
      ),
    [metrics],
  );

  const visibleApplications = useMemo(() => {
    const query = search.trim().toLowerCase();
    return applications
      .filter((application) =>
        applicationStatus === 'all'
          ? true
          : application.status === applicationStatus,
      )
      .filter((application) => {
        if (!query) return true;
        const applicant = userById.get(Number(application.userId));
        return `${applicant?.name ?? ''} ${applicant?.email ?? ''} ${application.status}`
          .toLowerCase()
          .includes(query);
      })
      .sort(
        (a, b) =>
          new Date(b.submittedAt ?? 0).getTime() -
          new Date(a.submittedAt ?? 0).getTime(),
      );
  }, [applicationStatus, applications, search, userById]);

  const visibleVolunteers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return users
      .filter((item) => item.volunteerStatus === 'approved')
      .filter((item) => {
        if (!query) return true;
        return `${item.name} ${item.email}`.toLowerCase().includes(query);
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [search, users]);

  const pendingCompletions = useMemo(
    () => completions.filter((completion) => completion.reviewStatus === 'pending'),
    [completions],
  );
  const targetCompletion = completions.find(
    (completion) => String(completion.id) === completionId,
  );
  const visibleCompletions = useMemo(() => {
    if (
      targetCompletion &&
      !pendingCompletions.some(
        (completion) => String(completion.id) === String(targetCompletion.id),
      )
    ) {
      return [targetCompletion, ...pendingCompletions];
    }
    return pendingCompletions;
  }, [pendingCompletions, targetCompletion]);

  useEffect(() => {
    if (isLoading) return;
    const targetKey = [applicationId, completionId, teamId, volunteerId].join('|');
    if (!applicationId && !completionId && !teamId && !volunteerId) {
      handledTarget.current = null;
      return;
    }
    if (handledTarget.current === targetKey) return;
    handledTarget.current = targetKey;

    void Promise.resolve().then(() => {
      if (applicationId) {
        const application = applications.find(
          (item) => String(item.id) === applicationId,
        );
        setActiveTab('applications');
        setApplicationStatus('all');
        if (application) {
          setSelectedApplication(application);
          setReviewReason('');
        } else {
          setPageError('The referenced application is no longer available.');
        }
        return;
      }

      if (completionId) {
        const completion = completions.find(
          (item) => String(item.id) === completionId,
        );
        setActiveTab('completions');
        if (completion) {
          setCompletionTarget(completion);
          setCompletionReason('');
        } else {
          setPageError('The referenced completion report is no longer available.');
        }
        return;
      }

      if (teamId) {
        const team = teams.find((item) => String(item.id) === teamId);
        setActiveTab('teams');
        if (!team) setPageError('The referenced team is no longer available.');
        return;
      }

      if (volunteerId) {
        const volunteer = users.find((item) => String(item.id) === volunteerId);
        setActiveTab('roster');
        if (volunteer?.volunteerStatus === 'approved') {
          setSearch(volunteer.name ?? '');
        } else {
          setPageError('The referenced volunteer is no longer available.');
        }
      }
    });
  }, [
    applicationId,
    applications,
    completionId,
    completions,
    isLoading,
    teams,
    teamId,
    users,
    volunteerId,
  ]);

  const handleAction = async (action, successText) => {
    setPageError('');
    setSuccess('');
    setIsSaving(true);
    try {
      await action();
      setSuccess(successText);
      return true;
    } catch (actionError) {
      setPageError(actionError.message ?? 'The requested action failed.');
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleApplicationReview = async (decision) => {
    if (!selectedApplication) return;
    const completed = await handleAction(
      () =>
        reviewApplication(
          selectedApplication.id,
          decision,
          reviewReason,
        ),
      decision === 'approved'
        ? 'Volunteer application approved.'
        : 'Volunteer application rejected with the recorded reason.',
    );
    if (completed) {
      setSelectedApplication(null);
      setReviewReason('');
    }
  };

  const openVerification = (volunteer) => {
    const verification = profileByUser.get(Number(volunteer.id))?.verification ?? {};
    setVerificationForm({
      identityStatus: verification.identityStatus ?? 'unverified',
      experienceStatus: verification.experienceStatus ?? 'unverified',
      certificates: (verification.certificates ?? []).join(', '),
      notes: verification.notes ?? '',
    });
    setVerificationTarget(volunteer);
  };

  const saveVerification = async () => {
    if (!verificationTarget) return;
    const saved = await handleAction(
      () =>
        updateVerification(verificationTarget.id, {
          identityStatus: verificationForm.identityStatus,
          experienceStatus: verificationForm.experienceStatus,
          certificates: verificationForm.certificates
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean),
          notes: verificationForm.notes,
        }),
      'Verification record updated.',
    );
    if (saved) setVerificationTarget(null);
  };

  const openSuspension = (volunteer) => {
    const profile = profileByUser.get(Number(volunteer.id));
    setSuspensionTarget(volunteer);
    setSuspensionReason(profile?.suspension?.reason ?? '');
    setSuspensionUntil(profile?.suspension?.until?.slice(0, 10) ?? '');
  };

  const saveSuspension = async (isSuspended) => {
    if (!suspensionTarget) return;
    const saved = await handleAction(
      () =>
        setSuspension(
          suspensionTarget.id,
          isSuspended,
          suspensionReason,
          isSuspended && suspensionUntil
            ? new Date(`${suspensionUntil}T23:59:59`).toISOString()
            : null,
        ),
      isSuspended
        ? 'Volunteer assignment access suspended.'
        : 'Volunteer assignment access restored.',
    );
    if (saved) setSuspensionTarget(null);
  };

  const downloadEvidence = async (id) => {
    setPageError('');
    try {
      const evidence = await getEvidence(id);
      if (!evidence) throw new Error('Evidence file is no longer available');
      downloadPrivateEvidence(evidence);
    } catch (downloadError) {
      setPageError(downloadError.message ?? 'Could not open private evidence.');
    }
  };

  const showActivity = async (volunteer) => {
    setPageError('');
    try {
      setActivity(await getActivity(volunteer.id));
    } catch (activityError) {
      setPageError(activityError.message ?? 'Could not load volunteer history.');
    }
  };

  const handleTeamCreate = async (event) => {
    event.preventDefault();
    const saved = await handleAction(
      () => {
        const fields = {
          ...teamForm,
          operatingAreas: teamForm.operatingAreas
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean),
        };
        return editingTeam
          ? updateTeam(editingTeam.id, fields)
          : createTeam(fields);
      },
      editingTeam ? 'Team information updated.' : 'Response team created.',
    );
    if (saved) {
      setEditingTeam(null);
      setTeamForm({
        name: '',
        specialization: '',
        operatingAreas: '',
        description: '',
      });
    }
  };

  const editTeam = (team) => {
    setEditingTeam(team);
    setTeamForm({
      name: team.name,
      specialization: team.specialization ?? '',
      operatingAreas: (team.operatingAreas ?? []).join(', '),
      description: team.description ?? '',
    });
  };

  const handleTeamMember = async (teamId, action) => {
    const volunteerId = memberSelections[teamId];
    if (!volunteerId) {
      setPageError('Select a volunteer first.');
      return;
    }
    const saved = await handleAction(
      () => updateTeamMember(teamId, Number(volunteerId), action),
      action === 'add' ? 'Volunteer added to team.' : 'Volunteer removed from team.',
    );
    if (saved) {
      setMemberSelections((current) => ({ ...current, [teamId]: '' }));
    }
  };

  const handleCompletionReview = async (decision) => {
    if (!completionTarget) return;
    const saved = await handleAction(
      () =>
        reviewCompletion(
          completionTarget.id,
          decision,
          completionReason,
        ),
      decision === 'confirmed'
        ? 'Completion confirmed.'
        : 'Additional information requested from the volunteer.',
    );
    if (saved) {
      setCompletionTarget(null);
      setCompletionReason('');
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[420px] items-center justify-center">
        <Spinner size="lg" label="Loading volunteer operations..." />
      </div>
    );
  }

  const allRelevantErrors = [error, pageError].filter(Boolean);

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
            <p className="text-sm font-medium text-rain-mist">Operations desk</p>
            <h1 className="mt-2 text-3xl font-semibold text-fog-silver">
              Volunteer management
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-cloud-grey">
              Review applications, keep the roster safe and current, and follow
              assistance work through completion.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-cloud-grey">
            <Shield className="h-4 w-4 text-rain-mist" />
            Signed in as {user?.name}
          </div>
        </div>
      </header>

      {allRelevantErrors.map((message, index) => (
        <Alert key={`${index}-${message}`} type="error" title="Action needs attention">
          {message}
        </Alert>
      ))}
      {success && (
        <Alert type="success" title="Saved">
          {success}
        </Alert>
      )}

      <nav
        className="flex gap-2 overflow-x-auto rounded-2xl border border-rain-mist/15 bg-[#10263a]/70 p-2"
        aria-label="Volunteer administration sections"
      >
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            aria-current={activeTab === tab.id ? 'page' : undefined}
            className={`shrink-0 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-rain-mist ${
              activeTab === tab.id
                ? 'border border-rain-mist/30 bg-rain-blue/35 text-fog-silver'
                : 'border border-transparent text-cloud-grey hover:bg-rain-blue/20 hover:text-fog-silver'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {activeTab === 'applications' && (
        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <Input
              label="Search applications"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Name, email, or status"
              className="flex-1"
            />
            <label className="block min-w-48">
              <span className="mb-2 block text-sm font-medium text-fog-silver">
                Status
              </span>
              <select
                value={applicationStatus}
                onChange={(event) => setApplicationStatus(event.target.value)}
                className="w-full rounded-xl border border-rain-mist/25 bg-storm-navy/50 px-3 py-3 text-sm text-fog-silver focus:border-rain-mist/60 focus:outline-none"
              >
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="all">All applications</option>
              </select>
            </label>
          </div>

          {visibleApplications.length === 0 ? (
            <EmptyState
              icon={<ClipboardCheck className="h-7 w-7" />}
              title="No applications found"
              description="Applications that match this filter will appear here."
            />
          ) : (
            <div className="space-y-3">
              {visibleApplications.map((application) => {
                const applicant = userById.get(Number(application.userId));
                return (
                  <Card
                    key={application.id}
                    className={`border-rain-mist/20 bg-[#142c42]/82 p-4 sm:p-5 ${
                      String(application.id) === applicationId
                        ? 'ring-1 ring-rain-mist/50'
                        : ''
                    }`}
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-semibold text-fog-silver">
                            {applicant?.name ?? 'Account unavailable'}
                          </h2>
                          <StatusPill value={application.status} />
                          {application.migrated && (
                            <span className="rounded-full border border-rain-mist/20 px-2 py-1 text-[11px] text-cloud-grey">
                              Legacy record
                            </span>
                          )}
                        </div>
                        <p className="mt-1 truncate text-sm text-cloud-grey">
                          {applicant?.email ?? 'User account is inactive or removed'}
                        </p>
                        <p className="mt-2 text-xs text-cloud-grey">
                          Submitted {dateLabel(application.submittedAt)}
                          {application.reviewedAt
                            ? ` · reviewed ${dateLabel(application.reviewedAt)}`
                            : ''}
                        </p>
                      </div>
                      <Button
                        variant="secondary"
                        onClick={() => {
                          setSelectedApplication(application);
                          setReviewReason('');
                        }}
                        className="shrink-0"
                      >
                        Review application
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeTab === 'roster' && (
        <section className="space-y-4">
          <Input
            label="Search volunteer roster"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Name or email"
          />
          {visibleVolunteers.length === 0 ? (
            <EmptyState
              icon={<Users className="h-7 w-7" />}
              title="No approved volunteers"
              description="Approved volunteers will appear after their applications are reviewed."
            />
          ) : (
            <div className="grid gap-3 lg:grid-cols-2">
              {visibleVolunteers.map((volunteer) => {
                const profile = profileByUser.get(Number(volunteer.id));
                const isSuspended = Boolean(
                  profile?.isCurrentlySuspended ??
                    profile?.suspension?.isSuspended,
                );
                return (
                  <Card
                    key={volunteer.id}
                    className={`border-rain-mist/20 bg-[#142c42]/82 p-5 ${
                      String(volunteer.id) === volunteerId
                        ? 'ring-1 ring-rain-mist/50'
                        : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="truncate font-semibold text-fog-silver">
                          {volunteer.name}
                        </h2>
                        <p className="truncate text-sm text-cloud-grey">
                          {volunteer.email}
                        </p>
                      </div>
                      <StatusPill
                        value={
                          isSuspended
                            ? 'suspended'
                            : profile?.effectiveAvailability ??
                              profile?.availability ??
                              'unavailable'
                        }
                      />
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2 text-xs text-cloud-grey">
                      <span>
                        Identity: {profile?.verification?.identityStatus ?? 'unverified'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Experience: {profile?.verification?.experienceStatus ?? 'unverified'}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-cloud-grey">
                      Last activity: {dateLabel(lastActivityByUser.get(Number(volunteer.id)))}
                    </p>
                    {profile?.skills?.length > 0 && (
                      <p className="mt-3 text-sm leading-6 text-cloud-grey">
                        {profile.skills.join(' · ')}
                      </p>
                    )}
                    <div className="mt-5 flex flex-wrap gap-2 border-t border-rain-mist/15 pt-4">
                      <Button
                        variant="secondary"
                        onClick={() => openVerification(volunteer)}
                      >
                        <BadgeCheck className="h-4 w-4" />
                        Verification
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={() => showActivity(volunteer)}
                      >
                        <Activity className="h-4 w-4" />
                        Activity
                      </Button>
                      <Button
                        variant={isSuspended ? 'primary' : 'danger'}
                        onClick={() => openSuspension(volunteer)}
                      >
                        {isSuspended ? 'Restore access' : 'Suspend'}
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeTab === 'teams' && (
        <section className="grid gap-5 xl:grid-cols-[minmax(280px,0.75fr)_minmax(0,1.25fr)]">
          <Card className="h-fit border-rain-mist/20 bg-[#142c42]/82 p-5">
            <h2 className="text-lg font-semibold text-fog-silver">
              {editingTeam ? `Edit ${editingTeam.name}` : 'Create a response team'}
            </h2>
            <p className="mt-1 text-sm leading-6 text-cloud-grey">
              Teams reference approved volunteer accounts. Historical assignments
              remain intact if a team is deactivated.
            </p>
            <form onSubmit={handleTeamCreate} className="mt-5 space-y-4">
              <Input
                label="Team name"
                value={teamForm.name}
                onChange={(event) =>
                  setTeamForm((current) => ({ ...current, name: event.target.value }))
                }
                required
                maxLength={100}
              />
              <Input
                label="Specialization"
                value={teamForm.specialization}
                onChange={(event) =>
                  setTeamForm((current) => ({
                    ...current,
                    specialization: event.target.value,
                  }))
                }
                maxLength={120}
              />
              <Input
                label="Operating areas"
                value={teamForm.operatingAreas}
                onChange={(event) =>
                  setTeamForm((current) => ({
                    ...current,
                    operatingAreas: event.target.value,
                  }))
                }
                placeholder="Separate areas with commas"
              />
              <label className="block">
                <span className="mb-2 block text-sm font-medium text-fog-silver">
                  Description
                </span>
                <textarea
                  value={teamForm.description}
                  onChange={(event) =>
                    setTeamForm((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                  rows={3}
                  maxLength={1000}
                  className="w-full rounded-xl border border-rain-mist/25 bg-storm-navy/40 px-4 py-3 text-sm text-fog-silver focus:border-rain-mist/60 focus:outline-none"
                />
              </label>
              <Button type="submit" disabled={isSaving}>
                {editingTeam ? 'Save team' : 'Create team'}
              </Button>
              {editingTeam && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setEditingTeam(null);
                    setTeamForm({
                      name: '',
                      specialization: '',
                      operatingAreas: '',
                      description: '',
                    });
                  }}
                >
                  Cancel edit
                </Button>
              )}
            </form>
          </Card>

          <div className="space-y-3">
            {teams.length === 0 ? (
              <EmptyState
                icon={<HeartHandshake className="h-7 w-7" />}
                title="No teams created"
                description="Create a team when coordinated response groups are needed."
              />
            ) : (
              teams.map((team) => (
                <Card
                  key={team.id}
                  className={`border-rain-mist/20 bg-[#142c42]/82 p-5 ${
                    String(team.id) === teamId ? 'ring-1 ring-rain-mist/50' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="font-semibold text-fog-silver">{team.name}</h2>
                      <p className="mt-1 text-sm text-cloud-grey">
                        {team.specialization || 'No specialization recorded'}
                      </p>
                      <p className="mt-1 text-xs text-cloud-grey">
                        {(team.operatingAreas ?? []).join(' · ') || 'No operating areas'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusPill value={team.isActive ? 'active' : 'deactivated'} />
                      {team.isActive && (
                        <>
                          <Button
                            variant="secondary"
                            onClick={() => editTeam(team)}
                          >
                            Edit
                          </Button>
                          <Button
                            variant="danger"
                            disabled={isSaving}
                            onClick={() =>
                              handleAction(
                                () => deactivateTeam(team.id),
                                'Team deactivated; its assignment history is retained.',
                              )
                            }
                          >
                            Deactivate
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                  {team.description && (
                    <p className="mt-3 text-sm leading-6 text-cloud-grey">
                      {team.description}
                    </p>
                  )}
                  <div className="mt-4 flex flex-wrap gap-2">
                    {(team.volunteerIds ?? []).map((volunteerId) => (
                      <span
                        key={volunteerId}
                        className="inline-flex items-center gap-2 rounded-full border border-rain-mist/20 bg-storm-navy/30 px-3 py-1.5 text-xs text-fog-silver"
                      >
                        {userById.get(Number(volunteerId))?.name ?? `Volunteer #${volunteerId}`}
                        {team.isActive && (
                          <button
                            type="button"
                            onClick={() =>
                              handleAction(
                                () =>
                                  updateTeamMember(
                                    team.id,
                                    Number(volunteerId),
                                    'remove',
                                  ),
                                'Volunteer removed from team.',
                              )
                            }
                            className="rounded px-1 text-cloud-grey hover:text-fog-silver focus-visible:outline focus-visible:outline-2 focus-visible:outline-rain-mist"
                            aria-label={`Remove volunteer ${volunteerId} from ${team.name}`}
                          >
                            ×
                          </button>
                        )}
                      </span>
                    ))}
                    {(team.volunteerIds ?? []).length === 0 && (
                      <span className="text-sm text-cloud-grey">No members yet.</span>
                    )}
                  </div>
                  {team.isActive && (
                    <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                      <select
                        value={memberSelections[team.id] ?? ''}
                        onChange={(event) =>
                          setMemberSelections((current) => ({
                            ...current,
                            [team.id]: event.target.value,
                          }))
                        }
                        className="min-w-0 flex-1 rounded-xl border border-rain-mist/25 bg-storm-navy/50 px-3 py-2.5 text-sm text-fog-silver focus:border-rain-mist/60 focus:outline-none"
                        aria-label={`Select volunteer to add to ${team.name}`}
                      >
                        <option value="">Add an approved volunteer</option>
                        {visibleVolunteers
                          .filter(
                            (volunteer) =>
                              !(team.volunteerIds ?? []).includes(Number(volunteer.id)) &&
                              !profileByUser.get(Number(volunteer.id))?.suspension?.isSuspended,
                          )
                          .map((volunteer) => (
                            <option key={volunteer.id} value={volunteer.id}>
                              {volunteer.name}
                            </option>
                          ))}
                      </select>
                      <Button
                        variant="secondary"
                        disabled={isSaving || !memberSelections[team.id]}
                        onClick={() => handleTeamMember(team.id, 'add')}
                      >
                        Add member
                      </Button>
                    </div>
                  )}
                </Card>
              ))
            )}
          </div>
        </section>
      )}

      {activeTab === 'completions' && (
        <section className="space-y-3">
          {visibleCompletions.length === 0 ? (
            <EmptyState
              icon={<ClipboardCheck className="h-7 w-7" />}
              title="No completion reports awaiting review"
              description="Submitted assistance reports will appear here."
            />
          ) : (
            visibleCompletions.map((completion) => (
              <Card
                key={completion.id}
                className={`border-rain-mist/20 bg-[#142c42]/82 p-5 ${
                  String(completion.id) === completionId
                    ? 'ring-1 ring-rain-mist/50'
                    : ''
                }`}
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-semibold text-fog-silver">
                        {userById.get(Number(completion.volunteerId))?.name ??
                          `Volunteer #${completion.volunteerId}`}
                      </h2>
                      <StatusPill value={completion.reviewStatus} />
                    </div>
                    <p className="mt-2 max-w-3xl text-sm leading-6 text-cloud-grey">
                      {completion.description}
                    </p>
                    <p className="mt-2 text-xs text-cloud-grey">
                      Submitted {dateLabel(completion.completedAt)}
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setCompletionTarget(completion);
                      setCompletionReason('');
                    }}
                  >
                    {completion.reviewStatus === 'pending'
                      ? 'Review completion'
                      : 'View completion'}
                  </Button>
                </div>
              </Card>
            ))
          )}
        </section>
      )}

      {activeTab === 'performance' && (
        <section className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              ['Approved volunteers', metrics?.approvedVolunteers ?? 0, Users],
              ['Available now', metrics?.availableVolunteers ?? 0, BadgeCheck],
              ['Busy', metrics?.busyVolunteers ?? 0, Activity],
              ['Unavailable', metrics?.unavailableVolunteers ?? 0, Clock3],
              ['Suspended', metrics?.suspendedVolunteers ?? 0, Flag],
              ['Assignments', metrics?.totalAssignments ?? 0, HeartHandshake],
              ['Completed', metrics?.completedAssignments ?? 0, ClipboardCheck],
              ['Pending', metrics?.pendingAssignments ?? 0, Clock3],
              ['Cancelled', metrics?.cancelledAssignments ?? 0, Shield],
            ].map(([label, value, Icon]) => (
              <Card
                key={label}
                className="border-rain-mist/20 bg-[#142c42]/82 p-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm text-cloud-grey">{label}</p>
                    <p className="mt-2 text-3xl font-semibold text-fog-silver">
                      {value}
                    </p>
                  </div>
                  <Icon className="h-5 w-5 text-rain-mist" aria-hidden="true" />
                </div>
              </Card>
            ))}
          </div>
          <Card className="border-rain-mist/20 bg-[#142c42]/82 p-5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-semibold text-fog-silver">Completion rate</h2>
                <p className="mt-1 text-sm text-cloud-grey">
                  Completed assignments divided by completed plus currently pending assignments.
                </p>
              </div>
              <p className="text-3xl font-semibold text-rain-mist">
                {Math.round((metrics?.completionRate ?? 0) * 100)}%
              </p>
            </div>
            <p className="mt-3 text-xs text-cloud-grey">
              Cancelled tasks are excluded. Values are calculated from stored volunteer records.
            </p>
          </Card>
        </section>
      )}

      <Modal
        isOpen={Boolean(selectedApplication)}
        onClose={() => setSelectedApplication(null)}
        title="Application review"
        className="max-w-2xl"
      >
        {selectedApplication && (() => {
          const applicant = userById.get(Number(selectedApplication.userId));
          const snapshot = selectedApplication.profileSnapshot ?? {};
          const canReview = selectedApplication.status === 'pending';
          return (
            <div className="space-y-5">
              <div className="rounded-xl border border-rain-mist/15 bg-storm-navy/30 p-4">
                <h3 className="font-semibold text-fog-silver">
                  {applicant?.name ?? 'Account unavailable'}
                </h3>
                <p className="mt-1 text-sm text-cloud-grey">
                  {applicant?.email ?? 'This account may be inactive.'}
                </p>
                <p className="mt-2 text-xs text-cloud-grey">
                  Submitted {dateLabel(selectedApplication.submittedAt)}
                </p>
              </div>
              {snapshot.skills?.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium text-fog-silver">Skills</h3>
                  <p className="mt-1 text-sm text-cloud-grey">{snapshot.skills.join(', ')}</p>
                </div>
              )}
              {snapshot.assistanceTypes?.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium text-fog-silver">Assistance types</h3>
                  <p className="mt-1 text-sm text-cloud-grey">
                    {snapshot.assistanceTypes.join(', ')}
                  </p>
                </div>
              )}
              {snapshot.operatingAreas?.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium text-fog-silver">Operating areas</h3>
                  <p className="mt-1 text-sm text-cloud-grey">
                    {snapshot.operatingAreas.join(', ')}
                  </p>
                </div>
              )}
              {snapshot.languages?.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium text-fog-silver">Languages</h3>
                  <p className="mt-1 text-sm text-cloud-grey">
                    {snapshot.languages.join(', ')}
                  </p>
                </div>
              )}
              {snapshot.equipment?.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium text-fog-silver">Available equipment</h3>
                  <p className="mt-1 text-sm text-cloud-grey">
                    {snapshot.equipment.join(', ')}
                  </p>
                </div>
              )}
              {snapshot.description && (
                <div>
                  <h3 className="text-sm font-medium text-fog-silver">
                    Volunteer description
                  </h3>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-cloud-grey">
                    {snapshot.description}
                  </p>
                </div>
              )}
              {snapshot.experience && (
                <div>
                  <h3 className="text-sm font-medium text-fog-silver">Experience</h3>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-cloud-grey">
                    {snapshot.experience}
                  </p>
                </div>
              )}
              {selectedApplication.rejectionReason && (
                <Alert type="warning" title="Previous rejection reason">
                  {selectedApplication.rejectionReason}
                </Alert>
              )}
              {(selectedApplication.evidenceIds ?? []).length > 0 && (
                <div className="rounded-xl border border-rain-mist/15 p-4">
                  <h3 className="flex items-center gap-2 text-sm font-medium text-fog-silver">
                    <FileLock2 className="h-4 w-4 text-rain-mist" />
                    Private application evidence
                  </h3>
                  <ul className="mt-3 space-y-2">
                    {selectedApplication.evidenceIds.map((id) => (
                      <li key={id}>
                        <button
                          type="button"
                          onClick={() => downloadEvidence(id)}
                          className="text-sm text-rain-mist underline-offset-4 hover:underline"
                        >
                          Open evidence file
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {canReview && (
                <>
                  <label className="block">
                    <span className="mb-2 block text-sm font-medium text-fog-silver">
                      Rejection reason (required when rejecting)
                    </span>
                    <textarea
                      value={reviewReason}
                      onChange={(event) => setReviewReason(event.target.value)}
                      rows={3}
                      maxLength={1000}
                      className="w-full rounded-xl border border-rain-mist/25 bg-storm-navy/40 px-4 py-3 text-sm text-fog-silver focus:border-rain-mist/60 focus:outline-none"
                    />
                  </label>
                  <div className="flex flex-wrap justify-end gap-2 border-t border-rain-mist/15 pt-4">
                    <Button
                      variant="danger"
                      disabled={
                        isSaving ||
                        !reviewReason.trim() ||
                        !applicant ||
                        applicant.isActive === false ||
                        Boolean(applicant.deletedAt)
                      }
                      onClick={() => handleApplicationReview('rejected')}
                    >
                      Reject application
                    </Button>
                    <Button
                      disabled={
                        isSaving ||
                        !applicant ||
                        applicant.isActive === false ||
                        Boolean(applicant.deletedAt)
                      }
                      onClick={() => handleApplicationReview('approved')}
                    >
                      Approve application
                    </Button>
                  </div>
                </>
              )}
            </div>
          );
        })()}
      </Modal>

      <Modal
        isOpen={Boolean(suspensionTarget)}
        onClose={() => setSuspensionTarget(null)}
        title="Assignment access"
        className="max-w-lg"
      >
        {suspensionTarget && (
          <div className="space-y-4">
            <p className="text-sm leading-6 text-cloud-grey">
              {profileByUser.get(Number(suspensionTarget.id))?.isCurrentlySuspended
                ? 'Restore this volunteer’s assignment access.'
                : 'Suspend this volunteer from receiving new assignments. Existing history is retained.'}
            </p>
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-fog-silver">
                Reason (required)
              </span>
              <textarea
                value={suspensionReason}
                onChange={(event) => setSuspensionReason(event.target.value)}
                rows={3}
                maxLength={1000}
                className="w-full rounded-xl border border-rain-mist/25 bg-storm-navy/40 px-4 py-3 text-sm text-fog-silver focus:border-rain-mist/60 focus:outline-none"
              />
            </label>
            {!profileByUser.get(Number(suspensionTarget.id))?.isCurrentlySuspended && (
              <Input
                label="Optional end date"
                type="date"
                value={suspensionUntil}
                onChange={(event) => setSuspensionUntil(event.target.value)}
              />
            )}
            <div className="flex justify-end gap-2 border-t border-rain-mist/15 pt-4">
              <Button variant="ghost" onClick={() => setSuspensionTarget(null)}>
                Close
              </Button>
              <Button
                variant={
                  profileByUser.get(Number(suspensionTarget.id))?.isCurrentlySuspended
                    ? 'primary'
                    : 'danger'
                }
                disabled={isSaving || !suspensionReason.trim()}
                onClick={() =>
                  saveSuspension(
                    !profileByUser.get(Number(suspensionTarget.id))?.isCurrentlySuspended,
                  )
                }
              >
                {profileByUser.get(Number(suspensionTarget.id))?.isCurrentlySuspended
                  ? 'Restore access'
                  : 'Suspend volunteer'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(verificationTarget)}
        onClose={() => setVerificationTarget(null)}
        title="Review volunteer verification"
        className="max-w-lg"
      >
        {verificationTarget && (
          <div className="space-y-4">
            <p className="text-sm text-cloud-grey">
              {verificationTarget.name} · verification remains unconfirmed until
              you review the evidence and save an explicit decision.
            </p>
            {(profileByUser.get(Number(verificationTarget.id))?.verification?.evidenceIds ??
              []).length > 0 && (
              <div className="rounded-xl border border-rain-mist/15 bg-storm-navy/25 p-4">
                <h3 className="flex items-center gap-2 text-sm font-medium text-fog-silver">
                  <FileLock2 className="h-4 w-4 text-rain-mist" />
                  Private verification evidence
                </h3>
                <ul className="mt-3 space-y-2">
                  {profileByUser
                    .get(Number(verificationTarget.id))
                    .verification.evidenceIds.map((id) => (
                      <li key={id}>
                        <button
                          type="button"
                          onClick={() => downloadEvidence(id)}
                          className="text-sm text-rain-mist underline-offset-4 hover:underline"
                        >
                          Open evidence file
                        </button>
                      </li>
                    ))}
                </ul>
              </div>
            )}
            {[
              ['identityStatus', 'Identity status'],
              ['experienceStatus', 'Experience status'],
            ].map(([field, label]) => (
              <label key={field} className="block">
                <span className="mb-2 block text-sm font-medium text-fog-silver">
                  {label}
                </span>
                <select
                  value={verificationForm[field]}
                  onChange={(event) =>
                    setVerificationForm((current) => ({
                      ...current,
                      [field]: event.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-rain-mist/25 bg-storm-navy/50 px-3 py-3 text-sm capitalize text-fog-silver focus:border-rain-mist/60 focus:outline-none"
                >
                  {['unverified', 'pending', 'verified', 'rejected'].map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <Input
              label="Certificates and qualifications"
              value={verificationForm.certificates}
              onChange={(event) =>
                setVerificationForm((current) => ({
                  ...current,
                  certificates: event.target.value,
                }))
              }
              placeholder="Separate entries with commas"
            />
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-fog-silver">
                Administrator notes
              </span>
              <textarea
                value={verificationForm.notes}
                onChange={(event) =>
                  setVerificationForm((current) => ({
                    ...current,
                    notes: event.target.value,
                  }))
                }
                rows={3}
                maxLength={2000}
                className="w-full rounded-xl border border-rain-mist/25 bg-storm-navy/40 px-4 py-3 text-sm text-fog-silver focus:border-rain-mist/60 focus:outline-none"
              />
            </label>
            <div className="flex justify-end border-t border-rain-mist/15 pt-4">
              <Button disabled={isSaving} onClick={saveVerification}>
                Save verification review
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(activity)}
        onClose={() => setActivity(null)}
        title="Volunteer activity history"
        className="max-w-xl"
      >
        {activity && (
          <div>
            <div className="rounded-xl border border-rain-mist/15 bg-storm-navy/30 p-4">
              <h3 className="font-semibold text-fog-silver">
                {activity.volunteer.name}
              </h3>
              <p className="mt-1 text-sm text-cloud-grey">
                Last activity: {dateLabel(activity.lastActivity)}
              </p>
            </div>
            {activity.events.length === 0 ? (
              <p className="mt-5 text-sm text-cloud-grey">
                No dated activity is available for this account.
              </p>
            ) : (
              <ol className="mt-5 space-y-4">
                {activity.events.map((event) => (
                  <li key={event.id} className="flex gap-3">
                    <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-rain-mist" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-fog-silver">
                        {event.label}
                      </p>
                      <p className="mt-1 text-xs capitalize text-cloud-grey">
                        {event.kind} · {event.status} · {dateLabel(event.createdAt)}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(completionTarget)}
        onClose={() => setCompletionTarget(null)}
        title="Completion report review"
        className="max-w-2xl"
      >
        {completionTarget && (
          <div className="space-y-5">
            <div>
              <p className="text-xs text-cloud-grey">
                Assignment {completionTarget.assignmentId} · volunteer{' '}
                {userById.get(Number(completionTarget.volunteerId))?.name ??
                  completionTarget.volunteerId}
              </p>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-fog-silver">
                {completionTarget.description}
              </p>
              {completionTarget.notes && (
                <p className="mt-3 text-sm text-cloud-grey">
                  Notes: {completionTarget.notes}
                </p>
              )}
            </div>
            {(completionTarget.evidenceIds ?? []).length > 0 && (
              <div className="rounded-xl border border-rain-mist/15 p-4">
                <h3 className="flex items-center gap-2 text-sm font-medium text-fog-silver">
                  <FileLock2 className="h-4 w-4 text-rain-mist" />
                  Private completion evidence
                </h3>
                <ul className="mt-3 space-y-2">
                  {completionTarget.evidenceIds.map((id) => (
                    <li key={id}>
                      <button
                        type="button"
                        onClick={() => downloadEvidence(id)}
                        className="text-sm text-rain-mist underline-offset-4 hover:underline"
                      >
                        Open evidence file
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {completionTarget.reviewStatus === 'pending' ? (
              <>
                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-fog-silver">
                    Request additional information (required for that action)
                  </span>
                  <textarea
                    value={completionReason}
                    onChange={(event) => setCompletionReason(event.target.value)}
                    rows={3}
                    maxLength={1000}
                    className="w-full rounded-xl border border-rain-mist/25 bg-storm-navy/40 px-4 py-3 text-sm text-fog-silver focus:border-rain-mist/60 focus:outline-none"
                  />
                </label>
                <div className="flex flex-wrap justify-end gap-2 border-t border-rain-mist/15 pt-4">
                  <Button
                    variant="secondary"
                    disabled={isSaving || !completionReason.trim()}
                    onClick={() => handleCompletionReview('changes_requested')}
                  >
                    Request changes
                  </Button>
                  <Button
                    disabled={isSaving}
                    onClick={() => handleCompletionReview('confirmed')}
                  >
                    Confirm completion
                  </Button>
                </div>
              </>
              ) : (
                <p className="border-t border-rain-mist/15 pt-4 text-sm text-cloud-grey">
                  This completion report is {completionTarget.reviewStatus}.
                </p>
              )}
          </div>
        )}
      </Modal>
    </motion.main>
  );
};

export default AdminVolunteers;
