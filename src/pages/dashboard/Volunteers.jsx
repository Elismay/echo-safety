import { useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  BadgeCheck,
  BookOpenCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  FileCheck2,
  FileLock2,
  HeartHandshake,
  Paperclip,
  Trash2,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import Alert from '../../components/common/Alert';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import Input from '../../components/common/Input';
import MultiValueInput from '../../components/common/MultiValueInput';
import Spinner from '../../components/common/Spinner';
import { useAuth } from '../../hooks/useAuth';
import { useVolunteers } from '../../context/volunteersContext';
import { downloadPrivateEvidence } from '../../utils/privateEvidence';
import { useTranslation } from 'react-i18next';
import { formatLocalizedDateTime } from '../../utils/localeFormat';
import { getVolunteerApplicationViewState } from '../../utils/volunteerApplicationViewState';

const SKILLS = [
  'First aid',
  'Search and rescue',
  'Flood response',
  'Medical support',
  'Shelter support',
  'Communications',
  'Logistics',
  'Welfare checks',
];

const ASSISTANCE_TYPES = [
  'First aid',
  'Search and rescue',
  'Flood response',
  'Medical support',
  'Shelter support',
  'Transport',
  'Supplies',
  'Welfare checks',
];

const MAX_EVIDENCE_FILE_SIZE = 10 * 1024 * 1024;
const ACCEPTED_EVIDENCE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const APPLICATION_STEPS = [
  'applicationInfo',
  'skillsAreas',
  'evidence',
  'review',
];

const splitList = (value) =>
  [...new Set(value.split(',').map((item) => item.trim()).filter(Boolean))];

const joinList = (value) => (Array.isArray(value) ? value.join(', ') : '');

const asList = (value) => {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  return value.filter((item) => {
    if (typeof item !== 'string' || !item.trim()) return false;
    const key = item.trim().toLocaleLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

const formFromData = (data = {}) => ({
  description: data.description ?? '',
  skills: asList(data.skills),
  operatingAreas: joinList(data.operatingAreas),
  assistanceTypes: asList(data.assistanceTypes),
  languages: joinList(data.languages),
  experience: data.experience ?? '',
  equipment: joinList(data.equipment),
});

const VolunteerPage = () => {
  const { t, i18n } = useTranslation(['volunteers', 'common']);
  const formatDate = (value) =>
    formatLocalizedDateTime(value, i18n.language, { dateStyle: 'medium' }) ??
    t('common:actions.unknownDate');
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedApplicationId = searchParams.get('applicationId');
  const requestedVolunteerId = searchParams.get('volunteerId');
  const shouldReduceMotion = useReducedMotion();
  const {
    applications,
    profiles,
    isLoading,
    error,
    submitApplication,
    updateProfile,
    updateAvailability,
    uploadEvidence,
    getEvidence,
  } = useVolunteers();
  const [formEdits, setFormEdits] = useState({});
  const [fileCategory, setFileCategory] = useState('identity');
  const [applicationStep, setApplicationStep] = useState(1);
  const [queuedEvidence, setQueuedEvidence] = useState([]);
  const [evidenceError, setEvidenceError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [formError, setFormError] = useState('');
  const [submittedApplication, setSubmittedApplication] = useState(null);
  const evidenceInputRef = useRef(null);

  const userId = Number(user?.id);
  const profile = useMemo(
    () => profiles.find((item) => Number(item.userId) === userId) ?? null,
    [profiles, userId],
  );
  const latestApplication = useMemo(
    () =>
      [...applications, ...(submittedApplication ? [submittedApplication] : [])]
        .sort(
          (a, b) =>
            new Date(b.submittedAt ?? 0).getTime() -
            new Date(a.submittedAt ?? 0).getTime(),
        )[0] ?? null,
    [applications, submittedApplication],
  );
  const requestedApplication = applications.find(
    (application) => String(application.id) === requestedApplicationId,
  );
  const applicationData = latestApplication?.profileSnapshot;
  const form = useMemo(
    () => ({ ...formFromData(profile ?? applicationData ?? {}), ...formEdits }),
    [applicationData, formEdits, profile],
  );
  const evidenceIds =
    profile?.verification?.evidenceIds ??
    (latestApplication?.status === 'pending'
      ? latestApplication.evidenceIds
      : null) ??
    [];

  const handleTextChange = (field) => (event) => {
    setFormEdits((current) => ({ ...current, [field]: event.target.value }));
    setFormError('');
    setSuccessMessage('');
  };

  const getPayload = () => ({
    description: form.description,
    skills: form.skills,
    operatingAreas: splitList(form.operatingAreas),
    assistanceTypes: form.assistanceTypes,
    languages: splitList(form.languages),
    experience: form.experience,
    equipment: splitList(form.equipment),
  });

  const handleApplicationSubmit = async (event) => {
    event.preventDefault();
    setIsSubmitting(true);
    setFormError('');
    setSuccessMessage('');
    try {
      const result = await submitApplication(getPayload());
      if (result?.application) setSubmittedApplication(result.application);
      setSuccessMessage(t('volunteers:applicationSubmitted'));

      const uploadErrors = [];
      for (const evidence of queuedEvidence) {
        try {
          await uploadEvidence(
            evidence.file,
            evidence.category,
            evidence.file.name,
          );
        } catch (uploadError) {
          uploadErrors.push(
            uploadError.message ?? t('volunteers:evidenceUploadFailed'),
          );
        }
      }

      setQueuedEvidence([]);
      setEvidenceError('');
      if (uploadErrors.length > 0) {
        setFormError(
          t('volunteers:evidenceUploadPartialFailure', {
            reason: uploadErrors.join('; '),
          }),
        );
      }
    } catch (submitError) {
      const errorKey = {
        'Select at least one skill': 'skillRequired',
        'Select at least one assistance type': 'assistanceRequired',
        'Add at least one operating area': 'operatingAreaRequired',
        'A pending or approved volunteer application already exists': 'applicationAlreadyExists',
        'A pending volunteer application already exists': 'applicationAlreadyExists',
      }[submitError.message];
      setFormError(
        errorKey
          ? t(`volunteers:errors.${errorKey}`)
          : submitError.message ?? t('volunteers:applicationSubmitFailed'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEvidenceSelection = (event) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    setEvidenceError('');
    if (!files.length) return;

    const invalidType = files.some(
      (file) => !ACCEPTED_EVIDENCE_TYPES.has(file.type),
    );
    if (invalidType) {
      setEvidenceError(t('volunteers:evidenceFileTypeError'));
      return;
    }

    if (files.some((file) => file.size > MAX_EVIDENCE_FILE_SIZE)) {
      setEvidenceError(t('volunteers:evidenceFileSizeError'));
      return;
    }

    setQueuedEvidence((current) => [
      ...current,
      ...files.map((file, index) => ({
        id: `${file.name}-${file.lastModified}-${Date.now()}-${index}`,
        file,
        category: fileCategory,
      })),
    ]);
  };

  const handleContinueApplication = () => {
    setFormError('');
    setSuccessMessage('');
    if (applicationStep === 2) {
      const errors = [];
      if (!form.skills.length) errors.push(t('volunteers:errors.skillRequired'));
      if (!form.assistanceTypes.length) {
        errors.push(t('volunteers:errors.assistanceRequired'));
      }
      if (!splitList(form.operatingAreas).length) {
        errors.push(t('volunteers:errors.operatingAreaRequired'));
      }
      if (errors.length) {
        setFormError(errors.join(' '));
        return;
      }
    }
    setApplicationStep((current) => Math.min(current + 1, APPLICATION_STEPS.length));
  };

  const handlePreviousApplicationStep = () => {
    setFormError('');
    setEvidenceError('');
    if (applicationStep === 1) {
      navigate(-1);
      return;
    }
    setApplicationStep((current) => Math.max(current - 1, 1));
  };

  const handleProfileSave = async (event) => {
    event.preventDefault();
    setIsSubmitting(true);
    setFormError('');
    setSuccessMessage('');
    try {
      await updateProfile(getPayload());
      setFormEdits({});
      setSuccessMessage(t('volunteers:profileUpdated'));
    } catch (saveError) {
      setFormError(saveError.message ?? t('volunteers:profileUpdateFailed'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAvailabilityChange = async (event) => {
    setFormError('');
    setSuccessMessage('');
    try {
      await updateAvailability(event.target.value);
      setSuccessMessage(t('volunteers:availabilityUpdated'));
    } catch (availabilityError) {
      setFormError(
        availabilityError.message ?? t('volunteers:availabilityUpdateFailed'),
      );
    }
  };

  const handleEvidenceUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setFormError('');
    setSuccessMessage('');
    try {
      await uploadEvidence(file, fileCategory, file.name);
      setSuccessMessage(t('volunteers:evidenceUploaded'));
    } catch (uploadError) {
      setFormError(uploadError.message ?? t('volunteers:evidenceUploadFailed'));
    }
  };

  const downloadEvidence = async (evidenceId) => {
    setFormError('');
    try {
      const evidence = await getEvidence(evidenceId);
      if (!evidence) throw new Error(t('volunteers:evidenceUnavailable'));
      downloadPrivateEvidence(evidence);
    } catch (downloadError) {
      setFormError(downloadError.message ?? t('volunteers:evidenceOpenFailed'));
    }
  };

  if (isAdmin) return <Navigate to="/admin/volunteers" replace />;
  if (isLoading) {
    return (
      <div className="flex min-h-[420px] items-center justify-center">
        <Spinner size="lg" label={t('volunteers:loadingInformation')} />
      </div>
    );
  }

  const {
    isApproved,
    isPending,
    isRejected,
    showApplicationWizard: useApplicationWizard,
  } = getVolunteerApplicationViewState(
    user?.volunteerStatus,
    latestApplication?.status,
  );
  if (isApproved) return <Navigate to="/assistance" replace />;

  const skillSuggestions = SKILLS.map((value) => ({
    value,
    label: t(`volunteers:skillOptions.${value.toLowerCase().replaceAll(' ', '_')}`, {
      defaultValue: value,
    }),
  }));
  const assistanceSuggestions = ASSISTANCE_TYPES.map((value) => ({
    value,
    label: t(`volunteers:assistanceOptions.${value.toLowerCase().replaceAll(' ', '_')}`, {
      defaultValue: value,
    }),
  }));

  return (
    <motion.main
      initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="mx-auto max-w-6xl space-y-6 pt-14 lg:pt-0"
    >
      {(isApproved || isPending) && (
      <header className="relative overflow-hidden rounded-[24px] border border-rain-mist/25 bg-[#142c42]/90 px-5 py-6 shadow-[0_18px_48px_rgba(4,15,28,0.28)] sm:px-8">
        <div className="absolute inset-y-0 left-0 w-1 bg-rain-mist/80" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-rain-mist">{t('volunteers:communityNetwork')}</p>
            <h1 className="mt-2 text-3xl font-semibold text-fog-silver">
              {t('volunteers:volunteerWithEchoSafety')}
            </h1>
            <p className="mt-2 leading-6 text-cloud-grey">
              {t('volunteers:applicationIntro')}
            </p>
          </div>
          <div className="flex h-14 w-14 items-center justify-center self-start rounded-2xl border border-rain-mist/25 bg-rain-blue/20 text-rain-mist sm:self-center">
            <HeartHandshake className="h-7 w-7" aria-hidden="true" />
          </div>
        </div>
      </header>
      )}

      {(error || formError) && (
        <Alert type="error" title={t('volunteers:actionFailed')}>
          {formError || error}
        </Alert>
      )}
      {successMessage && (
        <Alert type="success" title={t('common:actions.success')}>
          {successMessage}
        </Alert>
      )}
      {requestedApplicationId && (
        <Alert
          type={requestedApplication ? 'info' : 'warning'}
          title={
            requestedApplication
              ? t('volunteers:applicationStatusTitle', {
                  status: t(`common:status.${String(requestedApplication.status).toLowerCase()}`, {
                    defaultValue: requestedApplication.status,
                  }),
                })
              : t('volunteers:applicationUnavailable')
          }
        >
          {requestedApplication
            ? requestedApplication.rejectionReason ||
              t('volunteers:submittedAt', { date: formatDate(requestedApplication.submittedAt) })
            : t('volunteers:applicationUnavailableDescription')}
        </Alert>
      )}
      {requestedVolunteerId && (
        <Alert
          type={Number(requestedVolunteerId) === userId ? 'info' : 'warning'}
          title={
            Number(requestedVolunteerId) === userId
              ? t('volunteers:yourProfile')
              : t('volunteers:volunteerUnavailable')
          }
        >
          {Number(requestedVolunteerId) === userId
            ? t('volunteers:profileConnected')
            : t('volunteers:profileUnavailable')}
        </Alert>
      )}

      {isPending && (
        <section
          className="rounded-2xl border border-amber-300/30 bg-amber-400/10 p-5"
          aria-live="polite"
        >
          <div className="flex items-start gap-3">
            <BookOpenCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-200" />
            <div>
              <h2 className="font-semibold text-fog-silver">
                {t('volunteers:applicationUnderReview')}
              </h2>
              <p className="mt-1 text-sm leading-6 text-cloud-grey">
                {t('volunteers:applicationReviewDescription')}
              </p>
              <p className="mt-2 text-sm font-medium text-amber-100">
                {t('common:status.pending')}
              </p>
              <p className="mt-2 text-xs text-cloud-grey">
                {t('volunteers:submittedAt', { date: formatDate(latestApplication?.submittedAt) })}
              </p>
            </div>
          </div>
        </section>
      )}

      {isRejected && (
        <section className="rounded-2xl border border-red-300/30 bg-red-400/10 p-5">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-200" />
            <div>
              <h2 className="font-semibold text-fog-silver">
                {t('volunteers:applicationNotApproved')}
              </h2>
              <p className="mt-1 text-sm leading-6 text-cloud-grey">
                {latestApplication?.rejectionReason ||
                  t('volunteers:noRejectionReason')}
              </p>
              <p className="mt-2 text-xs text-cloud-grey">
                {t('volunteers:resubmitDescription')}
              </p>
            </div>
          </div>
        </section>
      )}

      {useApplicationWizard ? (
      <section className="mx-auto w-full max-w-5xl space-y-5">
        <div className="relative px-1 sm:px-4">
          <div className="absolute left-[12.5%] right-[12.5%] top-5 h-px bg-rain-mist/20">
            <span
              className="block h-full bg-gradient-to-r from-orange-300 to-cyan-300 transition-[width] duration-200"
              style={{ width: `${((applicationStep - 1) / 3) * 100}%` }}
            />
          </div>
          <ol
            aria-label={t('volunteers:applicationProgress')}
            className="relative grid grid-cols-4 gap-1 pb-1 sm:gap-3"
          >
            {APPLICATION_STEPS.map((step, index) => {
              const stepNumber = index + 1;
              const isCurrent = applicationStep === stepNumber;
              const isComplete = applicationStep > stepNumber;
              return (
                <li
                  key={step}
                  aria-current={isCurrent ? 'step' : undefined}
                  className="relative z-10 flex min-w-0 flex-col items-center text-center"
                >
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-full border text-sm font-semibold transition-colors duration-200 ${
                      isCurrent
                        ? 'border-orange-200 bg-orange-300/20 text-orange-100 shadow-[0_0_18px_rgba(251,146,60,0.34)] ring-2 ring-orange-300/20'
                        : isComplete
                          ? 'border-cyan-200/70 bg-cyan-300/15 text-cyan-100'
                          : 'border-rain-mist/20 bg-[#112a3e]/90 text-cloud-grey/65'
                    }`}
                  >
                    {isComplete ? <Check className="h-4 w-4" aria-hidden="true" /> : stepNumber}
                  </span>
                  <span
                    className={`mt-2 text-[13px] leading-tight sm:text-sm ${
                      isCurrent ? 'font-semibold text-cyan-100' : 'text-cloud-grey/70'
                    }`}
                  >
                    {t(`volunteers:steps.${step}`)}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>

        <Card className="relative overflow-hidden border border-rain-mist/35 bg-gradient-to-br from-[#244b63]/95 via-[#1b3d55]/95 to-[#132f46]/95 p-5 shadow-[0_24px_70px_rgba(2,12,24,0.42)] backdrop-blur-2xl sm:p-7">
          <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-sky-300/10 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-28 -left-20 h-56 w-56 rounded-full bg-orange-300/8 blur-3xl" />
          <div className="relative">
            <header className="mb-6 border-b border-rain-mist/15 pb-5">
              <h1 className="text-2xl font-semibold tracking-tight text-fog-silver sm:text-3xl">
                {t('volunteers:application')}
              </h1>
              <p className="mt-1 text-sm leading-6 text-cloud-grey sm:text-base">
                {t('volunteers:applicationFormDescription')}
              </p>
            </header>

            <form
              onSubmit={(event) => {
                if (applicationStep === APPLICATION_STEPS.length) {
                  handleApplicationSubmit(event);
                } else {
                  event.preventDefault();
                }
              }}
              className="space-y-6"
            >
              {applicationStep === 1 && (
                <section aria-labelledby="application-info-heading" className="space-y-5">
                  <h2 id="application-info-heading" className="text-lg font-semibold text-fog-silver">
                    {t('volunteers:steps.applicationInfo')}
                  </h2>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input
                      label={t('volunteers:languages')}
                      value={form.languages}
                      disabled={isSubmitting}
                      onChange={handleTextChange('languages')}
                      placeholder={t('volunteers:languagesPlaceholder')}
                      maxLength={300}
                    />
                    <Input
                      label={t('volunteers:equipment')}
                      value={form.equipment}
                      disabled={isSubmitting}
                      onChange={handleTextChange('equipment')}
                      placeholder={t('volunteers:commaSeparatedItems')}
                      maxLength={500}
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block">
                      <span className="mb-2 block text-sm font-medium text-fog-silver">
                        {t('volunteers:experience')}
                      </span>
                      <textarea
                        value={form.experience}
                        disabled={isSubmitting}
                        onChange={handleTextChange('experience')}
                        rows={4}
                        maxLength={2000}
                        placeholder={t('volunteers:experiencePlaceholder')}
                        className="w-full rounded-xl border border-rain-mist/25 bg-storm-navy/35 px-4 py-3 text-sm text-fog-silver placeholder:text-cloud-grey/60 focus:border-rain-mist/60 focus:outline-none focus:ring-2 focus:ring-rain-mist/20 disabled:opacity-60"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-2 block text-sm font-medium text-fog-silver">
                        {t('volunteers:profileDescription')}
                      </span>
                      <textarea
                        value={form.description}
                        disabled={isSubmitting}
                        onChange={handleTextChange('description')}
                        rows={4}
                        maxLength={2000}
                        placeholder={t('volunteers:profileDescriptionPlaceholder')}
                        className="w-full rounded-xl border border-rain-mist/25 bg-storm-navy/35 px-4 py-3 text-sm text-fog-silver placeholder:text-cloud-grey/60 focus:border-rain-mist/60 focus:outline-none focus:ring-2 focus:ring-rain-mist/20 disabled:opacity-60"
                      />
                    </label>
                  </div>
                </section>
              )}

              {applicationStep === 2 && (
                <section aria-labelledby="skills-areas-heading" className="space-y-5">
                  <div>
                    <h2 id="skills-areas-heading" className="text-lg font-semibold text-fog-silver">
                      {t('volunteers:steps.skillsAreas')}
                    </h2>
                    <p className="mt-1 text-sm text-cloud-grey">
                      {t('volunteers:skillsAreasDescription')}
                    </p>
                  </div>
                  <div className="grid gap-5 sm:grid-cols-2">
                    <MultiValueInput
                      label={t('volunteers:skills')}
                      values={form.skills}
                      suggestions={skillSuggestions}
                      disabled={isSubmitting}
                      onChange={(skills) => {
                        setFormEdits((current) => ({ ...current, skills }));
                        setFormError('');
                        setSuccessMessage('');
                      }}
                    />
                    <MultiValueInput
                      label={t('volunteers:assistanceTypes')}
                      values={form.assistanceTypes}
                      suggestions={assistanceSuggestions}
                      disabled={isSubmitting}
                      onChange={(assistanceTypes) => {
                        setFormEdits((current) => ({ ...current, assistanceTypes }));
                        setFormError('');
                        setSuccessMessage('');
                      }}
                    />
                  </div>
                  <Input
                    label={t('volunteers:operatingAreas')}
                    value={form.operatingAreas}
                    disabled={isSubmitting}
                    onChange={handleTextChange('operatingAreas')}
                    placeholder={t('volunteers:commaSeparatedLocations')}
                    maxLength={500}
                    required
                    hint={t('volunteers:operatingAreasHint')}
                  />
                </section>
              )}

              {applicationStep === 3 && (
                <section aria-labelledby="evidence-heading" className="space-y-5">
                  <div>
                    <h2 id="evidence-heading" className="text-lg font-semibold text-fog-silver">
                      {t('volunteers:steps.evidence')}
                    </h2>
                    <p className="mt-1 text-sm leading-6 text-cloud-grey">
                      {t('volunteers:evidenceStepDescription')}
                    </p>
                  </div>
                  <div className="max-w-sm">
                    <label className="mb-2 block text-sm font-medium text-fog-silver">
                      {t('volunteers:evidenceCategory')}
                    </label>
                    <select
                      value={fileCategory}
                      onChange={(event) => setFileCategory(event.target.value)}
                      disabled={isSubmitting}
                      className="w-full rounded-xl border border-rain-mist/25 bg-storm-navy/50 px-3 py-3 text-sm text-fog-silver focus:border-rain-mist/60 focus:outline-none focus:ring-2 focus:ring-rain-mist/20 disabled:opacity-60"
                    >
                      <option value="identity">{t('volunteers:identityDocument')}</option>
                      <option value="experience">{t('volunteers:experienceEvidence')}</option>
                      <option value="certificate">{t('volunteers:certificateEvidence')}</option>
                    </select>
                  </div>
                  <div>
                    <input
                      ref={evidenceInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      multiple
                      onChange={handleEvidenceSelection}
                      className="sr-only"
                      disabled={isSubmitting}
                    />
                    <button
                      type="button"
                      onClick={() => evidenceInputRef.current?.click()}
                      disabled={isSubmitting}
                      className="flex min-h-28 w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-rain-mist/40 bg-storm-navy/20 px-4 py-6 text-center text-sm text-fog-silver transition-colors hover:border-cyan-200/60 hover:bg-rain-blue/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rain-mist disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <Upload className="h-5 w-5 text-cyan-200" aria-hidden="true" />
                      <span className="font-medium">{t('volunteers:uploadPrivateFile')}</span>
                      <span className="text-xs text-cloud-grey">
                        {t('volunteers:evidenceUploadRules')}
                      </span>
                    </button>
                    {evidenceError && (
                      <p className="mt-2 text-sm text-red-200" role="alert">
                        {evidenceError}
                      </p>
                    )}
                  </div>
                  {queuedEvidence.length > 0 ? (
                    <ul className="space-y-2" aria-label={t('volunteers:queuedEvidence')}>
                      {queuedEvidence.map(({ id, file, category }) => (
                        <li
                          key={id}
                          className="flex min-w-0 items-center gap-3 rounded-xl border border-rain-mist/20 bg-storm-navy/25 px-3 py-2.5"
                        >
                          <Paperclip className="h-4 w-4 shrink-0 text-cyan-200" aria-hidden="true" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm text-fog-silver">{file.name}</span>
                            <span className="block text-xs text-cloud-grey">
                              {t(`volunteers:${category === 'identity' ? 'identityDocument' : category === 'experience' ? 'experienceEvidence' : 'certificateEvidence'}`)}
                              {' · '}
                              {(file.size / (1024 * 1024)).toFixed(1)} MB
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => setQueuedEvidence((current) => current.filter((item) => item.id !== id))}
                            disabled={isSubmitting}
                            aria-label={`${t('volunteers:removeEvidenceFile')} ${file.name}`}
                            className="rounded-lg p-2 text-cloud-grey transition-colors hover:bg-red-300/10 hover:text-red-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rain-mist disabled:opacity-50"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-cloud-grey">
                      {t('volunteers:evidenceOptional')}
                    </p>
                  )}
                </section>
              )}

              {applicationStep === 4 && (
                <section aria-labelledby="review-application-heading" className="space-y-5">
                  <div>
                    <h2 id="review-application-heading" className="text-lg font-semibold text-fog-silver">
                      {t('volunteers:reviewApplication')}
                    </h2>
                    <p className="mt-1 text-sm text-cloud-grey">
                      {t('volunteers:reviewApplicationDescription')}
                    </p>
                  </div>
                  <dl className="grid gap-3 sm:grid-cols-2">
                    {[
                      [t('volunteers:skills'), form.skills.join(', ')],
                      [t('volunteers:assistanceTypes'), form.assistanceTypes.join(', ')],
                      [t('volunteers:operatingAreas'), form.operatingAreas],
                      [t('volunteers:languages'), form.languages],
                      [t('volunteers:equipment'), form.equipment],
                      [t('volunteers:experience'), form.experience],
                      [t('volunteers:profileDescription'), form.description],
                      [
                        t('volunteers:privateEvidence'),
                        queuedEvidence.length
                          ? queuedEvidence.map(({ file }) => file.name).join(', ')
                          : t('volunteers:evidenceOptional'),
                      ],
                    ].map(([label, value]) => (
                      <div key={label} className="min-w-0 rounded-xl border border-rain-mist/15 bg-storm-navy/20 p-3">
                        <dt className="text-xs font-medium text-rain-mist">{label}</dt>
                        <dd className="mt-1 break-words text-sm text-fog-silver">
                          {value || t('common:state.noData')}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  <p className="rounded-xl border border-rain-mist/15 bg-storm-navy/20 p-3 text-xs leading-5 text-cloud-grey">
                    {t('volunteers:applicationReviewDisclaimer')}
                  </p>
                </section>
              )}

              <div className="flex flex-col-reverse gap-3 border-t border-rain-mist/15 pt-5 sm:flex-row sm:items-center sm:justify-between">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handlePreviousApplicationStep}
                  disabled={isSubmitting}
                  className="sm:min-w-28"
                >
                  <ChevronLeft className="mr-1 h-4 w-4" aria-hidden="true" />
                  {t('volunteers:back')}
                </Button>
                {applicationStep < APPLICATION_STEPS.length ? (
                  <Button
                    type="button"
                    onClick={handleContinueApplication}
                    disabled={isSubmitting}
                    className="sm:min-w-36"
                  >
                    {t('volunteers:continue')}
                    <ChevronRight className="ml-1 h-4 w-4" aria-hidden="true" />
                  </Button>
                ) : (
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="sm:min-w-36"
                  >
                    {isSubmitting
                      ? t('common:actions.loading')
                      : isRejected
                        ? t('volunteers:resubmitApplication')
                        : t('volunteers:submitApplication')}
                  </Button>
                )}
              </div>
            </form>
          </div>
        </Card>
      </section>
      ) : (
      <div
        className={`grid gap-5 ${
          isPending
            ? 'xl:grid-cols-1'
            : 'xl:grid-cols-[minmax(0,1.45fr)_minmax(300px,0.75fr)]'
        }`}
      >
        {!isPending && (
        <Card className="border-rain-mist/25 bg-[#142c42]/88 p-5 shadow-[0_16px_40px_rgba(4,15,28,0.2)] sm:p-7">
          <div className="mb-6 flex items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-fog-silver">
                {isApproved ? t('volunteers:yourProfile') : t('volunteers:application')}
              </h2>
              <p className="mt-1 text-sm text-cloud-grey">
                {isApproved
                  ? t('volunteers:profileFormDescription')
                  : t('volunteers:applicationFormDescription')}
              </p>
            </div>
            {isApproved && (
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-sky-300/30 bg-sky-300/10 px-3 py-1 text-xs font-medium text-sky-100">
                <BadgeCheck className="h-4 w-4" />
                {t('common:status.approved')}
              </span>
            )}
          </div>

          <form
            onSubmit={isApproved ? handleProfileSave : handleApplicationSubmit}
            className="space-y-6"
          >
            <div className="grid gap-5 sm:grid-cols-2">
              <MultiValueInput
                label={t('volunteers:skills')}
                values={form.skills}
                suggestions={skillSuggestions}
                disabled={isPending}
                onChange={(skills) => {
                  setFormEdits((current) => ({ ...current, skills }));
                  setFormError('');
                  setSuccessMessage('');
                }}
              />
              <MultiValueInput
                label={t('volunteers:assistanceTypes')}
                values={form.assistanceTypes}
                suggestions={assistanceSuggestions}
                disabled={isPending}
                onChange={(assistanceTypes) => {
                  setFormEdits((current) => ({ ...current, assistanceTypes }));
                  setFormError('');
                  setSuccessMessage('');
                }}
              />
            </div>

            <Input
              label={t('volunteers:operatingAreas')}
              value={form.operatingAreas}
              disabled={isPending}
              onChange={handleTextChange('operatingAreas')}
              placeholder={t('volunteers:commaSeparatedLocations')}
              maxLength={500}
              required
              hint={t('volunteers:operatingAreasHint')}
            />

            <div className="grid gap-5 sm:grid-cols-2">
              <Input
                label={t('volunteers:languages')}
                value={form.languages}
                disabled={isPending}
                onChange={handleTextChange('languages')}
                placeholder={t('volunteers:languagesPlaceholder')}
                maxLength={300}
              />
              <Input
                label={t('volunteers:equipment')}
                value={form.equipment}
                disabled={isPending}
                onChange={handleTextChange('equipment')}
                placeholder={t('volunteers:commaSeparatedItems')}
                maxLength={500}
              />
            </div>

            <label className="block">
              <span className="mb-2 block text-sm font-medium text-fog-silver">
                {t('volunteers:experience')}
              </span>
              <textarea
                value={form.experience}
                disabled={isPending}
                onChange={handleTextChange('experience')}
                rows={4}
                maxLength={2000}
                placeholder={t('volunteers:experiencePlaceholder')}
                className="w-full rounded-xl border border-rain-mist/25 bg-storm-navy/40 px-4 py-3 text-sm text-fog-silver placeholder:text-cloud-grey/60 focus:border-rain-mist/60 focus:outline-none focus:ring-2 focus:ring-rain-mist/20"
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-medium text-fog-silver">
                {t('volunteers:profileDescription')}
              </span>
              <textarea
                value={form.description}
                disabled={isPending}
                onChange={handleTextChange('description')}
                rows={3}
                maxLength={2000}
                placeholder={t('volunteers:profileDescriptionPlaceholder')}
                className="w-full rounded-xl border border-rain-mist/25 bg-storm-navy/40 px-4 py-3 text-sm text-fog-silver placeholder:text-cloud-grey/60 focus:border-rain-mist/60 focus:outline-none focus:ring-2 focus:ring-rain-mist/20"
              />
            </label>

            <div className="flex flex-col gap-3 border-t border-rain-mist/15 pt-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs leading-5 text-cloud-grey">
                {t('volunteers:applicationReviewDisclaimer')}
              </p>
              <Button
                type="submit"
                disabled={isSubmitting || (isPending && !isRejected)}
                className="shrink-0"
              >
                {isSubmitting
                  ? t('common:actions.loading')
                  : isApproved
                    ? t('volunteers:saveProfile')
                    : isPending
                      ? t('volunteers:applicationPending')
                      : isRejected
                        ? t('volunteers:resubmitApplication')
                        : t('volunteers:submitApplication')}
              </Button>
            </div>
          </form>
        </Card>
        )}

        <aside className={`space-y-5 ${isPending ? 'mx-auto w-full max-w-3xl' : ''}`}>
          {isApproved && profile && (
            <Card className="border-rain-mist/25 bg-[#142c42]/88 p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-rain-mist/20 bg-rain-blue/20 text-rain-mist">
                  <FileCheck2 className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-semibold text-fog-silver">{t('volunteers:availability')}</h2>
                  <p className="text-xs text-cloud-grey">
                    {t('volunteers:availabilityDescription')}
                  </p>
                </div>
              </div>
              <label className="mt-5 block">
                <span className="mb-2 block text-sm font-medium text-fog-silver">
                  {t('volunteers:currentStatus')}
                </span>
                <select
                  value={profile.availability}
                  onChange={handleAvailabilityChange}
                  className="w-full rounded-xl border border-rain-mist/25 bg-storm-navy/50 px-3 py-3 text-sm text-fog-silver focus:border-rain-mist/60 focus:outline-none focus:ring-2 focus:ring-rain-mist/20"
                  aria-label={t('volunteers:availability')}
                >
                  <option value="available">{t('volunteers:available')}</option>
                  <option value="busy">{t('volunteers:busy')}</option>
                  <option value="unavailable">{t('volunteers:unavailable')}</option>
                </select>
              </label>
              {profile.suspension?.isSuspended && (
                <p className="mt-3 rounded-lg border border-amber-300/25 bg-amber-300/10 p-3 text-sm text-amber-100">
                  {t('volunteers:assignmentAccessSuspended')}
                  {profile.suspension.reason
                    ? `: ${profile.suspension.reason}`
                    : '.'}
                </p>
              )}
            </Card>
          )}

          {!isPending && (
          <Card className="border-rain-mist/25 bg-[#142c42]/88 p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-rain-mist/20 bg-rain-blue/20 text-rain-mist">
                <FileLock2 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-semibold text-fog-silver">{t('volunteers:privateEvidence')}</h2>
                <p className="text-xs text-cloud-grey">
                  {t('volunteers:evidenceVisibility')}
                </p>
              </div>
            </div>

            <label className="mt-5 block">
              <span className="mb-2 block text-sm font-medium text-fog-silver">
                {t('volunteers:evidenceCategory')}
              </span>
              <select
                value={fileCategory}
                onChange={(event) => setFileCategory(event.target.value)}
                className="w-full rounded-xl border border-rain-mist/25 bg-storm-navy/50 px-3 py-3 text-sm text-fog-silver focus:border-rain-mist/60 focus:outline-none"
              >
                <option value="identity">{t('volunteers:identityDocument')}</option>
                <option value="experience">{t('volunteers:experienceEvidence')}</option>
                <option value="certificate">{t('volunteers:certificateEvidence')}</option>
              </select>
            </label>

            <label className="mt-3 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-rain-mist/35 bg-storm-navy/25 px-4 py-4 text-sm text-fog-silver transition-colors hover:bg-rain-blue/20">
              <Upload className="h-4 w-4 text-rain-mist" />
              {t('volunteers:uploadPrivateFile')}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={handleEvidenceUpload}
                className="sr-only"
                disabled={!isPending && !isApproved}
              />
            </label>
            <p className="mt-2 text-xs leading-5 text-cloud-grey">
              {t('volunteers:evidenceUploadRules')}
            </p>

            {evidenceIds.length > 0 && (
              <ul className="mt-4 space-y-2 border-t border-rain-mist/15 pt-4">
                {evidenceIds.map((id) => (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => downloadEvidence(id)}
                      className="inline-flex items-center gap-2 text-left text-sm text-rain-mist underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-rain-mist"
                    >
                      <FileCheck2 className="h-4 w-4 shrink-0" />
                      {t('volunteers:openPrivateEvidence')}
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {isApproved && profile?.verification && (
              <dl className="mt-4 space-y-2 border-t border-rain-mist/15 pt-4 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-cloud-grey">{t('volunteers:identityDocument')}</dt>
                  <dd className="font-medium capitalize text-fog-silver">
                    {profile.verification.identityStatus}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-cloud-grey">{t('volunteers:experience')}</dt>
                  <dd className="font-medium capitalize text-fog-silver">
                    {profile.verification.experienceStatus}
                  </dd>
                </div>
                {profile.verification.notes && (
                  <p className="text-xs leading-5 text-cloud-grey">
                    {profile.verification.notes}
                  </p>
                )}
              </dl>
            )}
          </Card>
          )}

          <Card className="border-rain-mist/15 bg-[#10263a]/70 p-5">
            <h2 className="font-semibold text-fog-silver">{t('volunteers:whatNext')}</h2>
            <ol className="mt-4 space-y-3 text-sm text-cloud-grey">
              <li className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-rain-mist/20 bg-rain-blue/20 text-xs text-rain-mist">
                  1
                </span>
                {t('volunteers:nextStepReview')}
              </li>
              <li className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-rain-mist/20 bg-rain-blue/20 text-xs text-rain-mist">
                  2
                </span>
                {t('volunteers:nextStepProfile')}
              </li>
              <li className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-rain-mist/20 bg-rain-blue/20 text-xs text-rain-mist">
                  3
                </span>
                {t('volunteers:nextStepCoordination')}
              </li>
            </ol>
          </Card>
        </aside>
      </div>
      )}
    </motion.main>
  );
};

export default VolunteerPage;
