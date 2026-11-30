import { useMemo, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  BadgeCheck,
  BookOpenCheck,
  FileCheck2,
  FileLock2,
  HeartHandshake,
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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [formError, setFormError] = useState('');
  const [submittedApplication, setSubmittedApplication] = useState(null);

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
    latestApplication?.evidenceIds ??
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

  const isApproved =
    user?.volunteerStatus === 'approved' ||
    latestApplication?.status === 'approved';
  const isPending =
    user?.volunteerStatus === 'pending' ||
    latestApplication?.status === 'pending';
  const isRejected =
    user?.volunteerStatus === 'rejected' ||
    latestApplication?.status === 'rejected';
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

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(300px,0.75fr)]">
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

        <aside className="space-y-5">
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
    </motion.main>
  );
};

export default VolunteerPage;
