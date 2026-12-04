import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock3,
  ExternalLink,
  FileText,
  HeartHandshake,
  Image as ImageIcon,
  Info,
  MapPinned,
  MapPin,
  Pencil,
  Siren,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import Alert from '../../components/common/Alert';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import AnimatedNumber from '../../components/common/AnimatedNumber';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import Spinner from '../../components/common/Spinner';
import Textarea from '../../components/common/Textarea';
import { useIncidents } from '../../context/incidentsContext';
import { useVolunteers } from '../../context/volunteersContext';
import { useAuth } from '../../hooks/useAuth';
import { canEditIncident } from '../../services/incidentsService';
import { buildIncidentTimeline } from '../../utils/incidentTimeline';
import { formatLocalizedDateTime, formatLocalizedNumber } from '../../utils/localeFormat';
import { PERMISSIONS } from '../../utils/permissions';
import { useTranslation } from 'react-i18next';

const INCIDENT_STATUSES = [
  'Pending',
  'Verified',
  'Processing',
  'Resolved',
  'Rejected',
];
const INCIDENT_SEVERITIES = ['Low', 'Moderate', 'High', 'Critical'];
const ACTIVE_ASSIGNMENT_STATUSES = [
  'assigned',
  'accepted',
  'in_progress',
  'completion_pending',
  'needs_review',
];

const STATUS_STYLES = {
  Pending: 'border-amber-300/35 bg-amber-400/10 text-amber-100',
  Verified: 'border-sky-300/35 bg-sky-400/10 text-sky-100',
  Processing: 'border-blue-300/35 bg-blue-400/10 text-blue-100',
  Resolved: 'border-emerald-300/35 bg-emerald-400/10 text-emerald-100',
  Rejected: 'border-red-300/35 bg-red-400/10 text-red-100',
};

const SEVERITY_STYLES = {
  Low: 'border-emerald-300/35 bg-emerald-400/10 text-emerald-100',
  Moderate: 'border-amber-300/35 bg-amber-400/10 text-amber-100',
  High: 'border-orange-300/35 bg-orange-400/10 text-orange-100',
  Critical: 'border-red-300/35 bg-red-400/10 text-red-100',
};

const SEVERITY_ICONS = {
  Low: Info,
  Moderate: AlertCircle,
  High: AlertTriangle,
  Critical: Siren,
};

const resolveLookupId = (rawId) => {
  const numericId = Number(rawId);
  return Number.isInteger(numericId) && String(numericId) === rawId
    ? numericId
    : rawId;
};

const hasCoordinates = (incident) => {
  if (
    incident?.latitude == null ||
    incident?.longitude == null ||
    incident.latitude === '' ||
    incident.longitude === ''
  ) {
    return false;
  }
  const latitude = Number(incident.latitude);
  const longitude = Number(incident.longitude);
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
};

const getMapUrls = (incident) => {
  const latitude = Number(incident.latitude);
  const longitude = Number(incident.longitude);
  const padding = 0.01;
  const bounds = [
    Math.max(-180, longitude - padding),
    Math.max(-90, latitude - padding),
    Math.min(180, longitude + padding),
    Math.min(90, latitude + padding),
  ]
    .map((coordinate) => coordinate.toFixed(6))
    .join('%2C');
  const marker = `${latitude.toFixed(6)}%2C${longitude.toFixed(6)}`;
  return {
    embed: `https://www.openstreetmap.org/export/embed.html?bbox=${bounds}&layer=mapnik&marker=${marker}`,
    external: `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=16/${latitude}/${longitude}`,
  };
};

const getInitials = (value) =>
  String(value || 'R')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? '')
    .join('')
    .toUpperCase();

const IncidentDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();
  const { t, i18n } = useTranslation(['reports', 'common', 'admin', 'volunteers']);
  const formatDateTime = (value) =>
    formatLocalizedDateTime(value, i18n.language) ?? t('common:state.notAvailable');
  const formatNumber = (value) => formatLocalizedNumber(value, i18n.language);
  const formatIncidentType = (value) =>
    value
      ? t(`reports:types.${value}`, {
          defaultValue: value.replaceAll('-', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()),
        })
      : t('common:state.unknown');
  const {
    getById,
    getImageURLs,
    getPublicReporterProfile,
    getAdminNotes,
    addAdminNote,
    updateStatus,
    classifySeverity,
    remove,
  } = useIncidents();
  const {
    incidentEvents,
    profiles,
    offers,
    assignments,
    completions,
    users,
    isLoading: isVolunteerDataLoading,
    submitOffer,
  } = useVolunteers();
  const { user, isAuthenticated, can } = useAuth();
  const canManageIncidents = can(PERMISSIONS.INCIDENTS_MANAGE);

  const [incident, setIncident] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryToken, setRetryToken] = useState(0);
  const [imageUrlsById, setImageUrlsById] = useState({});
  const [isLoadingImages, setIsLoadingImages] = useState(false);
  const [imageError, setImageError] = useState('');
  const [selectedImage, setSelectedImage] = useState(null);
  const [reporterState, setReporterState] = useState({
    incidentId: null,
    profile: null,
  });
  const [adminNotes, setAdminNotes] = useState([]);
  const [notesIncidentId, setNotesIncidentId] = useState(null);
  const [notesError, setNotesError] = useState('');
  const [noteDraft, setNoteDraft] = useState('');
  const [isSavingNote, setIsSavingNote] = useState(false);
  const [statusDraft, setStatusDraft] = useState('Pending');
  const [severityDraft, setSeverityDraft] = useState('');
  const [statusReason, setStatusReason] = useState('');
  const [adminActionError, setAdminActionError] = useState('');
  const [adminActionMessage, setAdminActionMessage] = useState('');
  const [isSavingAdminAction, setIsSavingAdminAction] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isOfferDialogOpen, setIsOfferDialogOpen] = useState(false);
  const [isSubmittingOffer, setIsSubmittingOffer] = useState(false);
  const [offerError, setOfferError] = useState('');
  const [offerSuccess, setOfferSuccess] = useState('');
  const [offerForm, setOfferForm] = useState({
    type: '',
    description: '',
    resources: '',
  });

  useEffect(() => {
    let active = true;
    let createdUrls = [];

    const fetchIncident = async () => {
      setIsLoading(true);
      setError('');
      setIncident(null);
      setImageUrlsById({});
      setIsLoadingImages(false);
      setImageError('');
      setSelectedImage(null);

      try {
        if (!id) throw new Error('Invalid incident ID.');
        const result = await getById(resolveLookupId(id));
        if (!active) return;
        if (!result) {
          setIncident(null);
          return;
        }
        setIncident(result);
        setStatusDraft(result.status ?? 'Pending');
        setSeverityDraft(result.severity ?? '');

        const imageIds = Array.isArray(result.images)
          ? [...new Set(result.images.filter(Boolean))]
          : [];
        if (imageIds.length === 0) return;

        setIsLoadingImages(true);
        try {
          const imageResults = await getImageURLs(imageIds);
          const urlMap = {};
          imageResults.forEach(({ id: imageId, url }) => {
            if (typeof url === 'string' && url.startsWith('blob:')) {
              urlMap[imageId] = url;
              createdUrls.push(url);
            }
          });
          if (!active) {
            createdUrls.forEach((url) => URL.revokeObjectURL(url));
            createdUrls = [];
            return;
          }
          setImageUrlsById(urlMap);
          if (Object.keys(urlMap).length < imageIds.length) {
            setImageError('Some public incident photos could not be loaded.');
          }
        } catch (imageLoadError) {
          if (active) {
            setImageError(
              imageLoadError instanceof Error
                ? imageLoadError.message
                : 'Incident photos could not be loaded.',
            );
          }
        } finally {
          if (active) setIsLoadingImages(false);
        }
      } catch (loadError) {
        if (active) {
          setError(
            loadError instanceof Error && loadError.message
              ? loadError.message
              : 'Failed to load incident details.',
          );
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };

    void fetchIncident();
    return () => {
      active = false;
      createdUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [getById, getImageURLs, id, retryToken]);

  useEffect(() => {
    if (!incident) return undefined;
    let active = true;
    const incidentKey = String(incident.id);
    const profileRequest = Promise.resolve()
      .then(() => getPublicReporterProfile(incident.reporterId))
      .then((profile) => {
        if (active) {
          setReporterState({ incidentId: incidentKey, profile });
        }
      })
      .catch(() => {
        if (active) {
          setReporterState({ incidentId: incidentKey, profile: null });
        }
      });

    const notesRequest = canManageIncidents
      ? Promise.resolve()
          .then(() => getAdminNotes(incident.id))
          .then((notes) => {
            if (active) {
              setAdminNotes(notes);
              setNotesIncidentId(incidentKey);
              setNotesError('');
            }
          })
          .catch((notesLoadError) => {
            if (active) {
              setNotesIncidentId(incidentKey);
              setNotesError(notesLoadError.message ?? 'Internal notes could not be loaded.');
            }
          })
      : Promise.resolve();

    void Promise.all([profileRequest, notesRequest]);
    return () => {
      active = false;
    };
  }, [
    getAdminNotes,
    getPublicReporterProfile,
    incident,
    canManageIncidents,
  ]);

  useEffect(() => {
    if (!selectedImage) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setSelectedImage(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedImage]);

  const images = (Array.isArray(incident?.images) ? incident.images : [])
    .filter(Boolean)
    .map((imageId) => ({ id: imageId, url: imageUrlsById[imageId] }))
    .filter((image) => image.url);

  const canViewVolunteerResponse =
    canManageIncidents ||
    (user?.role === 'user' && user?.volunteerStatus === 'approved');
  const relatedOffers = canViewVolunteerResponse
    ? offers.filter(
        (offer) => String(offer.incidentId) === String(incident?.id),
      )
    : [];
  const relatedAssignments = canViewVolunteerResponse
    ? assignments.filter(
        (assignment) =>
          String(assignment.incidentId) === String(incident?.id),
      )
    : [];
  const relatedCompletions = canViewVolunteerResponse
    ? completions.filter((completion) =>
        relatedAssignments.some(
          (assignment) => assignment.id === completion.assignmentId,
        ),
      )
    : [];
  const timeline = buildIncidentTimeline(
    incident,
    canViewVolunteerResponse ? incidentEvents : [],
  );

  const navigateBack = () => {
    const from = location.state?.from;
    if (
      from &&
      typeof from.pathname === 'string' &&
      from.pathname.startsWith('/') &&
      !from.pathname.startsWith('//')
    ) {
      navigate(
        { pathname: from.pathname, search: from.search ?? '', hash: from.hash ?? '' },
        { state: location.state?.reportListState ? { reportListState: location.state.reportListState } : undefined },
      );
      return;
    }
    navigate(canManageIncidents ? '/admin/reports' : '/reports');
  };

  const handleAdminStatusSave = async () => {
    setAdminActionError('');
    setAdminActionMessage('');
    setIsSavingAdminAction(true);
    try {
      const updated = await updateStatus(
        incident.id,
        statusDraft,
        user,
        statusDraft === 'Rejected' ? statusReason : '',
      );
      setIncident(updated);
      setStatusReason('');
      setAdminActionMessage(t('admin:statusUpdated'));
    } catch (actionError) {
      setAdminActionError(actionError.message ?? t('admin:statusUpdateFailed'));
    } finally {
      setIsSavingAdminAction(false);
    }
  };

  const handleAdminSeveritySave = async () => {
    setAdminActionError('');
    setAdminActionMessage('');
    setIsSavingAdminAction(true);
    try {
      const updated = await classifySeverity(incident.id, severityDraft, user);
      setIncident(updated);
      setAdminActionMessage(t('admin:severityUpdated'));
    } catch (actionError) {
      setAdminActionError(actionError.message ?? t('admin:severityUpdateFailed'));
    } finally {
      setIsSavingAdminAction(false);
    }
  };

  const handleAddNote = async (event) => {
    event.preventDefault();
    if (!noteDraft.trim() || isSavingNote) return;
    setNotesError('');
    setIsSavingNote(true);
    try {
      const savedNote = await addAdminNote(incident.id, noteDraft);
      setAdminNotes((current) =>
        notesIncidentId === String(incident.id)
          ? [...current, savedNote]
          : [savedNote],
      );
      setNotesIncidentId(String(incident.id));
      setNotesError('');
      setNoteDraft('');
    } catch (noteError) {
      setNotesError(noteError.message ?? t('admin:noteSaveFailed'));
    } finally {
      setIsSavingNote(false);
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    setAdminActionError('');
    try {
      const deleted = await remove(incident.id, user);
      if (!deleted) throw new Error('Incident could not be deleted.');
      setIsDeleteOpen(false);
      navigate('/admin/reports', {
        state: location.state?.reportListState
          ? { reportListState: location.state.reportListState }
          : undefined,
      });
    } catch (deleteError) {
      setAdminActionError(deleteError.message ?? 'Incident could not be deleted.');
    } finally {
      setIsDeleting(false);
    }
  };

  const openVolunteerApplication = () => {
    const search = `?incidentId=${encodeURIComponent(String(incident.id))}`;
    if (!isAuthenticated) {
      navigate('/login', {
        state: {
          from: {
            pathname: '/volunteers',
            search,
          },
        },
      });
      return;
    }
    navigate(`/volunteers${search}`);
  };

  const handleRetry = () => setRetryToken((current) => current + 1);
  const statusLabel = incident?.status ?? 'Pending';
  const canEdit = canEditIncident(incident, user);
  const severityValue = INCIDENT_SEVERITIES.includes(incident?.severity)
    ? incident.severity
    : null;
  const severityLabel = severityValue
    ? t(`common:severity.${severityValue.toLowerCase()}`)
    : t('common:severity.unclassified');
  const SeverityIcon = SEVERITY_ICONS[severityValue] ?? Info;
  const reporter =
    reporterState.incidentId === String(incident?.id)
      ? reporterState.profile
      : null;
  const reporterName =
    reporter?.name ??
    (typeof incident?.reporterName === 'string' ? incident.reporterName : null) ??
    t('common:state.anonymous');
  const coordinatesAvailable = hasCoordinates(incident);
  const mapUrls = coordinatesAvailable ? getMapUrls(incident) : null;
  const isApprovedVolunteer =
    user?.role === 'user' && user?.volunteerStatus === 'approved';
  const volunteerProfile = profiles.find(
    (item) => Number(item.userId) === Number(user?.id),
  );
  const hasActiveOfferForIncident = relatedOffers.some(
    (offer) =>
      Number(offer.volunteerId) === Number(user?.id) &&
      ['pending', 'accepted', 'completion_pending', 'needs_review'].includes(
        offer.status,
      ),
  );
  const canOfferAssistance =
    Boolean(incident) &&
    isApprovedVolunteer &&
    !volunteerProfile?.isCurrentlySuspended &&
    (volunteerProfile?.assistanceTypes?.length ?? 0) > 0 &&
    !['resolved', 'rejected'].includes(
      String(incident?.status ?? '').trim().toLowerCase(),
    );

  const openVolunteerOffer = () => {
    setOfferForm({
      type: volunteerProfile?.assistanceTypes?.[0] ?? '',
      description: '',
      resources: '',
    });
    setOfferError('');
    setOfferSuccess('');
    setIsOfferDialogOpen(true);
  };

  const handleVolunteerOfferSubmit = async (event) => {
    event.preventDefault();
    if (!incident || !canOfferAssistance || hasActiveOfferForIncident) return;
    setOfferError('');
    setIsSubmittingOffer(true);
    try {
      await submitOffer({
        incidentId: incident.id,
        ...offerForm,
      });
      setIsOfferDialogOpen(false);
      setOfferSuccess(t('volunteers:offerSent'));
    } catch (submitError) {
      const errorKeys = {
        'Assistance offer details are required': 'detailsRequired',
        'Assistance can only be offered for an open incident': 'incidentClosed',
        'Assistance type is required': 'typeRequired',
        'Description is required': 'descriptionRequired',
        'Select an assistance type listed in your volunteer profile':
          'typeNotInProfile',
        'You already have an active offer for this incident': 'alreadySubmitted',
      };
      const errorMessage = errorKeys[submitError.message]
        ? t(`volunteers:offerErrors.${errorKeys[submitError.message]}`)
        : t('volunteers:offerErrors.requestFailed');
      setOfferError(errorMessage);
    } finally {
      setIsSubmittingOffer(false);
    }
  };
  const responseCounts = {
    pendingOffers: relatedOffers.filter((offer) => offer.status === 'pending').length,
    acceptedOffers: relatedOffers.filter((offer) => offer.status === 'accepted').length,
    activeAssignments: relatedAssignments.filter((assignment) =>
      ACTIVE_ASSIGNMENT_STATUSES.includes(assignment.status),
    ).length,
    completedTasks: relatedAssignments.filter(
      (assignment) => assignment.status === 'completed',
    ).length,
  };
  const volunteerName = (volunteerId) => {
    const volunteer = users.find(
      (item) => Number(item.id) === Number(volunteerId),
    );
    if (volunteer) return volunteer.name;
    if (Number(user?.id) === Number(volunteerId)) return user.name ?? t('common:state.you');
    return t('volunteers:title');
  };
  const transition = shouldReduceMotion
    ? {}
    : {
        initial: { opacity: 0, y: 8 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.24, ease: 'easeOut' },
      };

  if (isLoading) {
    return (
      <div className="space-y-5">
        <Button type="button" variant="secondary" onClick={navigateBack}>
          <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
          {t('common:actions.back')}
        </Button>
        <Card className="glass-surface flex h-[420px] items-center justify-center border border-rain-mist/30">
          <Spinner size="lg" label={t('reports:loadingDetails')} />
        </Card>
      </div>
    );
  }

  if (error || !incident) {
    return (
      <div className="space-y-5">
        <Button type="button" variant="secondary" onClick={navigateBack}>
          <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
          {t('common:actions.back')}
        </Button>
        <Card className="glass-surface border border-rain-mist/30 p-6">
          <Alert
            type={error ? 'error' : 'warning'}
            title={error ? t('reports:loadError') : t('reports:notFound')}
          >
            {error || t('reports:notFoundDescription', { id: id ?? 'unknown' })}
            {error && (
              <Button className="mt-4" variant="secondary" onClick={handleRetry}>
                {t('common:actions.retry')}
              </Button>
            )}
          </Alert>
        </Card>
      </div>
    );
  }

  return (
    <motion.div {...transition} className="space-y-5 pb-8">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button type="button" variant="secondary" onClick={navigateBack}>
          <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
          {t('common:actions.back')}
        </Button>
        {canEdit && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() =>
                navigate(`/reports/${incident.id}/edit`, {
                  state: location.state,
                })
              }
            >
              <Pencil className="mr-2 h-4 w-4" aria-hidden="true" />
              {t('admin:editIncident')}
            </Button>
          </div>
        )}
      </header>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(280px,0.8fr)]">
        <Card className="glass-surface space-y-5 border border-rain-mist/30 p-5 sm:p-7">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center rounded-full border px-3 py-1 text-sm font-medium ${STATUS_STYLES[statusLabel] ?? STATUS_STYLES.Pending}`}
            >
              {t(`common:status.${statusLabel.toLowerCase()}`, { defaultValue: statusLabel })}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-medium ${SEVERITY_STYLES[severityValue] ?? 'border-rain-mist/30 bg-storm-navy/40 text-cloud-grey'}`}
            >
              <SeverityIcon className="h-4 w-4" aria-hidden="true" />
              {t('reports:severityLabel', { severity: severityLabel })}
            </span>
            <span className="rounded-full border border-rain-mist/20 bg-storm-navy/35 px-3 py-1 text-sm text-cloud-grey">
              {formatIncidentType(incident.type)}
            </span>
          </div>

          <div className="space-y-3">
            <p className="text-sm font-medium text-rain-mist">{t('reports:overview')}</p>
            <h1 className="break-words text-2xl font-semibold text-fog-silver sm:text-3xl">
              {incident.title || t('reports:untitledIncident')}
            </h1>
            <p className="whitespace-pre-line leading-relaxed text-cloud-grey">
              {incident.description || t('reports:descriptionEmpty')}
            </p>
          </div>

          {(incident.impact || incident.additionalInformation || incident.additionalInfo) && (
            <div className="grid gap-4 border-t border-rain-mist/20 pt-4 sm:grid-cols-2">
              {incident.impact && (
                <div>
                  <h2 className="text-sm font-semibold text-fog-silver">{t('reports:impact')}</h2>
                  <p className="mt-1 whitespace-pre-line text-sm text-cloud-grey">
                    {incident.impact}
                  </p>
                </div>
              )}
              {(incident.additionalInformation || incident.additionalInfo) && (
                <div>
                  <h2 className="text-sm font-semibold text-fog-silver">
                    {t('reports:additionalInformation')}
                  </h2>
                  <p className="mt-1 whitespace-pre-line text-sm text-cloud-grey">
                    {incident.additionalInformation || incident.additionalInfo}
                  </p>
                </div>
              )}
            </div>
          )}

          {String(statusLabel).toLowerCase() === 'rejected' && (
            <Alert type="warning" title={t('reports:rejected')}>
              {incident.rejectionReason || t('reports:rejectionReason')}
            </Alert>
          )}

          <div className="grid gap-3 border-t border-rain-mist/20 pt-4 sm:grid-cols-2">
            <div className="flex items-start gap-3">
              <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-rain-mist" aria-hidden="true" />
              <div>
                <p className="text-xs text-cloud-grey">{t('reports:reported')}</p>
                <p className="text-sm text-fog-silver">{formatDateTime(incident.createdAt)}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-rain-mist" aria-hidden="true" />
              <div>
                <p className="text-xs text-cloud-grey">{t('reports:lastUpdated')}</p>
                <p className="text-sm text-fog-silver">
                  {formatDateTime(incident.updatedAt ?? incident.createdAt)}
                </p>
              </div>
            </div>
          </div>
        </Card>

        <Card className="glass-surface space-y-5 border border-rain-mist/30 p-5">
          <div className="flex items-center gap-3 border-b border-rain-mist/20 pb-4">
            {reporter?.avatarUrl ? (
              <img
                src={reporter.avatarUrl}
                alt=""
                className="h-12 w-12 rounded-full border border-rain-mist/30 object-cover"
              />
            ) : (
              <span className="flex h-12 w-12 items-center justify-center rounded-full border border-rain-mist/25 bg-rain-blue/20 text-sm font-semibold text-fog-silver">
                {getInitials(reporterName)}
              </span>
            )}
            <div className="min-w-0">
              <p className="text-xs text-cloud-grey">{t('reports:reporter')}</p>
              <h2 className="truncate font-medium text-fog-silver">
                {reporterName}
              </h2>
              <p className="text-xs text-cloud-grey">
                {t('reports:submittedAt', { date: formatDateTime(incident.createdAt) })}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-fog-silver">{t('reports:location')}</h2>
            <div className="flex items-start gap-2 text-sm text-cloud-grey">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-rain-mist" aria-hidden="true" />
              <p className="break-words">              {incident.location || t('reports:locationMissing')}</p>
            </div>
            {coordinatesAvailable ? (
              <div className="space-y-3">
                <p className="font-mono text-xs text-cloud-grey">
                  {Number(incident.latitude).toFixed(6)}, {Number(incident.longitude).toFixed(6)}
                </p>
                <div className="overflow-hidden rounded-xl border border-rain-mist/25 bg-storm-navy/40">
                  <iframe
                    title={t('reports:mapTitle', { title: incident.title || t('reports:untitledIncident') })}
                    src={mapUrls.embed}
                    className="h-56 w-full border-0"
                    loading="lazy"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  <a
                    href={mapUrls.external}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-sm text-rain-mist hover:text-fog-silver focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rain-mist"
                  >
                    {t('reports:openMap')}
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                  <Link
                    to={`/map?incidentId=${encodeURIComponent(String(incident.id))}`}
                    state={{
                      incidentId: incident.id,
                      latitude: Number(incident.latitude),
                      longitude: Number(incident.longitude),
                    }}
                    className="inline-flex items-center gap-2 rounded-lg border border-rain-mist/45 bg-rain-mist/15 px-3 py-2 text-sm font-medium text-fog-silver hover:bg-rain-mist/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rain-mist"
                  >
                    <MapPinned className="h-4 w-4 text-rain-mist" aria-hidden="true" />
                    {t('reports:viewOnMap')}
                  </Link>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-rain-mist/25 bg-storm-navy/25 p-4 text-sm text-cloud-grey">
                {t('reports:mapUnavailable')}
              </div>
            )}
          </div>

          {!canManageIncidents && (
            <div className="border-t border-rain-mist/20 pt-4">
              {isApprovedVolunteer ? (
                <div className="space-y-3">
                  {offerSuccess && (
                    <Alert type="success" title={t('common:actions.success')}>
                      {offerSuccess}
                    </Alert>
                  )}
                  {hasActiveOfferForIncident ? (
                    <p className="text-sm text-cloud-grey">
                      {t('volunteers:offerAlreadyActive')}
                    </p>
                  ) : (
                    <Button
                      type="button"
                      className="w-full"
                      disabled={!canOfferAssistance}
                      onClick={openVolunteerOffer}
                    >
                      <HeartHandshake className="me-2 h-4 w-4" aria-hidden="true" />
                      {t('volunteers:offerAssistance')}
                    </Button>
                  )}
                  {!volunteerProfile?.assistanceTypes?.length && (
                    <Link
                      to="/volunteers"
                      className="text-sm text-rain-mist underline-offset-4 hover:underline"
                    >
                      {t('volunteers:updateCapabilities')}
                    </Link>
                  )}
                </div>
              ) : user?.volunteerStatus === 'pending' ? (
                <div className="space-y-2">
                  <p className="text-sm font-medium text-amber-100">
                    {t('volunteers:applicationPending')}
                  </p>
                  <p className="text-xs text-cloud-grey">
                    {t('volunteers:applicationPendingDescription')}
                  </p>
                  <Link className="text-sm text-rain-mist hover:underline" to="/volunteers">
                    {t('volunteers:applicationStatus')}
                  </Link>
                </div>
              ) : user?.volunteerStatus === 'rejected' ? (
                <div className="space-y-2">
                  <p className="text-sm text-cloud-grey">
                    {t('volunteers:applicationRejected')}
                  </p>
                  <Link className="text-sm text-rain-mist hover:underline" to="/volunteers">
                    {t('volunteers:resubmission')}
                  </Link>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-sm text-cloud-grey">
                    {t('volunteers:approvalDescription')}
                  </p>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={openVolunteerApplication}
                  >
                    <Users className="h-4 w-4" aria-hidden="true" />
                    {t('volunteers:becomeVolunteer')}
                  </Button>
                </div>
              )}
            </div>
          )}
        </Card>
      </div>

      <Card className="glass-surface space-y-4 border border-rain-mist/30 p-5">
        <div className="flex items-center gap-2">
          <ImageIcon className="h-5 w-5 text-rain-mist" aria-hidden="true" />
          <h2 className="text-lg font-semibold text-fog-silver">
            {t('reports:photos')}
            {' '}
            <span className="ms-2 text-sm font-normal text-cloud-grey">
              ({formatNumber(Array.isArray(incident.images) ? incident.images.length : 0)})
            </span>
          </h2>
        </div>
        <p className="text-sm text-cloud-grey">
          {t('reports:publicPhotos')}
        </p>
        {isLoadingImages ? (
          <div className="flex min-h-32 items-center justify-center">
            <Spinner size="md" label={t('reports:loadingPhotos')} />
          </div>
        ) : images.length ? (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {images.map((image, index) => (
                <button
                  key={image.id}
                  type="button"
                  onClick={() =>
                    setSelectedImage({
                      url: image.url,
                      alt: t('reports:photoAlt', { title: incident.title || t('reports:untitledIncident'), index: index + 1 }),
                    })
                  }
                  className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-rain-mist/25 bg-storm-navy/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rain-mist"
                  aria-label={t('reports:viewPhoto', { index: index + 1 })}
                >
                  <img
                    src={image.url}
                    alt={t('reports:photoAlt', { title: incident.title || t('reports:untitledIncident'), index: index + 1 })}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    loading="lazy"
                  />
                </button>
              ))}
            </div>
            {imageError && (
              <Alert type="warning" title={t('reports:photoUnavailable')}>
                <p>{imageError}</p>
                <Button className="mt-3" variant="secondary" onClick={handleRetry}>
                  {t('reports:retryPhotos')}
                </Button>
              </Alert>
            )}
          </>
        ) : (
          <div className="rounded-xl border border-dashed border-rain-mist/25 bg-storm-navy/25 p-6 text-center text-sm text-cloud-grey">
            <p>{imageError || t('reports:noPhotos')}</p>
            {imageError && (
              <Button className="mt-3" variant="secondary" onClick={handleRetry}>
                {t('reports:retryPhotos')}
              </Button>
            )}
          </div>
        )}
      </Card>

      <Card className="glass-surface space-y-5 border border-rain-mist/30 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold text-fog-silver">
              <HeartHandshake className="h-5 w-5 text-rain-mist" aria-hidden="true" />
              {t('reports:response')}
            </h2>
            <p className="mt-1 text-sm text-cloud-grey">
              {t('reports:responseSubtitle')}
            </p>
          </div>
          {canViewVolunteerResponse && (
            <Link
              to={`/assistance?incidentId=${encodeURIComponent(String(incident.id))}`}
              className="inline-flex items-center gap-1 text-sm text-rain-mist hover:underline"
            >
              {t('reports:openAssistance')}
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>
        {isVolunteerDataLoading ? (
          <div className="flex min-h-24 items-center justify-center">
            <Spinner size="sm" label={t('volunteers:loadingAssistance')} />
          </div>
        ) : !canViewVolunteerResponse ? (
          <p className="rounded-xl border border-rain-mist/20 bg-storm-navy/25 p-4 text-sm text-cloud-grey">
            {t('reports:responseRestricted')}
          </p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              {[
                [t('reports:totalOffers'), relatedOffers.length],
                [t('reports:pendingOffers'), responseCounts.pendingOffers],
                [t('reports:acceptedOffers'), responseCounts.acceptedOffers],
                [t('reports:activeAssignments'), responseCounts.activeAssignments],
                [t('reports:completedTasks'), responseCounts.completedTasks],
              ].map(([label, count]) => (
                <div key={label} className="rounded-xl border border-rain-mist/20 bg-storm-navy/30 p-3">
                  <p className="text-2xl font-semibold tabular-nums text-fog-silver">
                    <AnimatedNumber value={count} locale={i18n.language} />
                  </p>
                  <p className="mt-1 text-xs text-cloud-grey">{label}</p>
                </div>
              ))}
            </div>

            {relatedOffers.length === 0 &&
            relatedAssignments.length === 0 &&
            relatedCompletions.length === 0 ? (
              <p className="rounded-xl border border-dashed border-rain-mist/25 p-4 text-sm text-cloud-grey">
                {t('reports:responseEmpty')}
              </p>
            ) : (
              <div className="grid gap-3 lg:grid-cols-2">
                {relatedOffers.map((offer) => (
                  <Link
                    key={offer.id}
                    to={`/assistance?offerId=${encodeURIComponent(String(offer.id))}`}
                    className="rounded-xl border border-rain-mist/20 bg-storm-navy/30 p-4 transition-colors hover:border-rain-mist/40 hover:bg-storm-navy/45"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-medium text-fog-silver">{t('reports:offerTitle', { type: formatIncidentType(offer.type) })}</p>
                      <Badge variant={offer.status}>{t(`common:status.${String(offer.status).toLowerCase()}`, { defaultValue: String(offer.status).replaceAll('_', ' ') })}</Badge>
                    </div>
                    <p className="mt-2 text-sm text-cloud-grey">
                      {volunteerName(offer.volunteerId)} · {formatDateTime(offer.createdAt)}
                    </p>
                    <span className="mt-3 inline-flex items-center gap-1 text-xs text-rain-mist">
                      {t('reports:viewOffer')} <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </span>
                  </Link>
                ))}
                {relatedAssignments.map((assignment) => (
                  <Link
                    key={assignment.id}
                    to={`/assistance?assignmentId=${encodeURIComponent(String(assignment.id))}`}
                    className="rounded-xl border border-rain-mist/20 bg-storm-navy/30 p-4 transition-colors hover:border-rain-mist/40 hover:bg-storm-navy/45"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-medium text-fog-silver">{assignment.task}</p>
                      <Badge variant={assignment.status}>{t(`common:status.${String(assignment.status).toLowerCase()}`, { defaultValue: String(assignment.status).replaceAll('_', ' ') })}</Badge>
                    </div>
                    <p className="mt-2 text-sm text-cloud-grey">
                      {volunteerName(assignment.volunteerId)} · {formatDateTime(assignment.createdAt)}
                    </p>
                    <span className="mt-3 inline-flex items-center gap-1 text-xs text-rain-mist">
                      {t('reports:viewAssignment')} <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </span>
                  </Link>
                ))}
                {relatedCompletions.map((completion) => (
                  <Link
                    key={completion.id}
                    to={`/assistance?completionId=${encodeURIComponent(String(completion.id))}`}
                    className="rounded-xl border border-rain-mist/20 bg-storm-navy/30 p-4 transition-colors hover:border-rain-mist/40 hover:bg-storm-navy/45"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-medium text-fog-silver">{t('reports:taskCompletion')}</p>
                      <Badge variant={completion.reviewStatus}>
                        {t(`common:status.${String(completion.reviewStatus).toLowerCase()}`, { defaultValue: String(completion.reviewStatus).replaceAll('_', ' ') })}
                      </Badge>
                    </div>
                    <p className="mt-2 text-sm text-cloud-grey">
                      {volunteerName(completion.volunteerId)} · {formatDateTime(completion.completedAt)}
                    </p>
                    <span className="mt-3 inline-flex items-center gap-1 text-xs text-rain-mist">
                      {t('reports:viewCompletion')} <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </>
        )}
      </Card>

      <Card className="glass-surface space-y-4 border border-rain-mist/30 p-5">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-fog-silver">
            <Activity className="h-5 w-5 text-rain-mist" aria-hidden="true" />
            {t('reports:timeline')}
          </h2>
          <p className="mt-1 text-sm text-cloud-grey">
            {t('reports:timelineDescription')}
          </p>
        </div>
        {timeline.length === 0 ? (
          <p className="rounded-xl border border-dashed border-rain-mist/25 p-4 text-sm text-cloud-grey">
            {t('reports:timelineEmpty')}
          </p>
        ) : (
          <ol className="space-y-0">
            {timeline.map((event) => (
              <li key={event.id} className="relative flex gap-3 pb-5 last:pb-0">
                <span className="relative mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-rain-mist/25 bg-rain-blue/15 text-rain-mist">
                  {event.type?.includes('offer') ? (
                    <HeartHandshake className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : event.type?.includes('task') || event.type?.includes('assignment') ? (
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : event.type === 'report_status_changed' ? (
                    <Activity className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span className="absolute left-1/2 top-7 h-full w-px -translate-x-1/2 bg-rain-mist/20 last:hidden" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1 border-b border-rain-mist/15 pb-4 last:border-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <h3 className="font-medium text-fog-silver">
                      {event.type
                        ? t(`reports:timelineEvents.${event.type}`, {
                            defaultValue: event.title || t('reports:incidentActivity'),
                          })
                        : event.title || t('reports:incidentActivity')}
                    </h3>
                    <time className="text-xs text-cloud-grey">{formatDateTime(event.createdAt)}</time>
                  </div>
                  {event.description && (
                    <p className="mt-1 whitespace-pre-line text-sm text-cloud-grey">{event.description}</p>
                  )}
                  {event.actorName && (
                    <p className="mt-2 text-xs text-cloud-grey">{t('reports:byActor', { name: event.actorName })}</p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
      </Card>

      {canManageIncidents && (
        <Card className="glass-surface space-y-5 border border-amber-200/20 p-5">
          <div>
            <h2 className="text-lg font-semibold text-fog-silver">{t('admin:actions')}</h2>
            <p className="mt-1 text-sm text-cloud-grey">{t('admin:actionsDescription')}</p>
          </div>
          {adminActionError && <Alert type="error" title={t('common:actions.error')}>{adminActionError}</Alert>}
          {adminActionMessage && <Alert type="success">{adminActionMessage}</Alert>}
          <div className="grid gap-5 lg:grid-cols-2">
            <section className="space-y-3 rounded-xl border border-rain-mist/20 bg-storm-navy/25 p-4">
              <h3 className="font-medium text-fog-silver">{t('admin:status')}</h3>
              <label className="block text-sm text-cloud-grey" htmlFor="incident-status">
                {t('common:actions.status')}
              </label>
              <select
                id="incident-status"
                className="input w-full"
                value={statusDraft}
                onChange={(event) => setStatusDraft(event.target.value)}
              >
                {INCIDENT_STATUSES.map((status) => (
                  <option key={status} value={status}>{t(`common:status.${status.toLowerCase()}`, { defaultValue: status })}</option>
                ))}
              </select>
              {statusDraft === 'Rejected' && (
                <Textarea
                  label={t('admin:rejectionReason')}
                  name="incident-rejection-reason"
                  value={statusReason}
                  onChange={(event) => setStatusReason(event.target.value)}
                  rows={3}
                  maxLength={1000}
                  placeholder={t('admin:rejectionPlaceholder')}
                />
              )}
              <Button
                type="button"
                variant="secondary"
                onClick={handleAdminStatusSave}
                disabled={
                  isSavingAdminAction ||
                  statusDraft === incident.status ||
                  (statusDraft === 'Rejected' && !statusReason.trim())
                }
              >
                {t('admin:saveStatus')}
              </Button>
            </section>

            <section className="space-y-3 rounded-xl border border-rain-mist/20 bg-storm-navy/25 p-4">
              <h3 className="font-medium text-fog-silver">{t('admin:severity')}</h3>
              <label className="block text-sm text-cloud-grey" htmlFor="incident-severity">
                {t('common:actions.severity')}
              </label>
              <select
                id="incident-severity"
                className="input w-full"
                value={severityDraft}
                onChange={(event) => setSeverityDraft(event.target.value)}
              >
                <option value="">{t('common:severity.unclassified')}</option>
                {INCIDENT_SEVERITIES.map((severity) => (
                  <option key={severity} value={severity}>{t(`common:severity.${severity.toLowerCase()}`)}</option>
                ))}
              </select>
              <Button
                type="button"
                variant="secondary"
                onClick={handleAdminSeveritySave}
                disabled={isSavingAdminAction || !severityDraft || severityDraft === incident.severity}
              >
                {t('admin:saveSeverity')}
              </Button>
            </section>
          </div>

          <section className="space-y-3 border-t border-rain-mist/20 pt-5">
            <h3 className="font-medium text-fog-silver">{t('admin:notes')}</h3>
            <p className="text-xs text-cloud-grey">{t('admin:notesDescription')}</p>
            {notesIncidentId === String(incident.id) && notesError && (
              <Alert type="error" title={t('admin:notesUnavailable')}>{notesError}</Alert>
            )}
            <form onSubmit={handleAddNote} className="space-y-3">
              <Textarea
                label={t('admin:addNote')}
                name="incident-admin-note"
                value={noteDraft}
                onChange={(event) => setNoteDraft(event.target.value)}
                rows={3}
                maxLength={2000}
                placeholder={t('admin:notePlaceholder')}
              />
              <Button type="submit" disabled={isSavingNote || !noteDraft.trim()}>
                {t('admin:addNote')}
              </Button>
            </form>
            {notesIncidentId === String(incident.id) && adminNotes.length > 0 ? (
              <ul className="space-y-3">
                {adminNotes.map((note) => (
                  <li key={note.id} className="rounded-xl border border-amber-200/15 bg-amber-100/5 p-3">
                    <p className="whitespace-pre-line text-sm text-fog-silver">{note.content}</p>
                    <p className="mt-2 text-xs text-cloud-grey">
                      {note.authorName} · {formatDateTime(note.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            ) : notesIncidentId === String(incident.id) ? (
              <p className="text-sm text-cloud-grey">{t('admin:noNotes')}</p>
            ) : (
              <p className="text-sm text-cloud-grey">{t('admin:loadingNotes')}</p>
            )}
          </section>

          <div className="flex flex-col gap-3 border-t border-red-300/15 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-cloud-grey">{t('admin:deleteWarning')}</p>
            <Button
              type="button"
              variant="danger"
              onClick={() => setIsDeleteOpen(true)}
              disabled={!INCIDENT_SEVERITIES.includes(incident.severity)}
              title={
                INCIDENT_SEVERITIES.includes(incident.severity)
                  ? t('admin:deleteReport')
                  : t('admin:classifyBeforeDelete')
              }
            >
              <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />
              {t('admin:deleteReport')}
            </Button>
          </div>
          {!INCIDENT_SEVERITIES.includes(incident.severity) && (
            <p className="text-xs text-amber-100">
              {t('admin:classifyBeforeDelete')}
            </p>
          )}
        </Card>
      )}

      {selectedImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-storm-navy/90 p-4 sm:p-8"
          onClick={() => setSelectedImage(null)}
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('reports:photoPreview')}
            className="relative flex h-full w-full items-center justify-center"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelectedImage(null)}
              className="absolute right-2 top-2 z-10 rounded-full border border-rain-mist/40 bg-storm-navy/80 p-3 text-fog-silver focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rain-mist"
              aria-label={t('common:actions.close')}
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
            <img
              src={selectedImage.url}
              alt={selectedImage.alt}
              className="max-h-full max-w-full rounded-xl object-contain shadow-2xl"
            />
          </div>
        </div>
      )}

      <Modal
        isOpen={isOfferDialogOpen}
        onClose={() => setIsOfferDialogOpen(false)}
        title={t('volunteers:offerAssistance')}
        className="max-w-xl"
      >
        <form onSubmit={handleVolunteerOfferSubmit} className="space-y-4">
          <div className="rounded-xl border border-rain-mist/15 bg-storm-navy/30 p-4">
            <h3 className="font-semibold text-fog-silver">{incident.title}</h3>
            <p className="mt-1 text-sm text-cloud-grey">
              {incident.location || t('reports:locationMissing')}
            </p>
          </div>
          {offerError && (
            <Alert type="error" title={t('volunteers:actionFailed')}>
              {offerError}
            </Alert>
          )}
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-fog-silver">
              {t('volunteers:offerForm.assistanceType')}
            </span>
            <select
              value={offerForm.type}
              onChange={(event) =>
                setOfferForm((current) => ({ ...current, type: event.target.value }))
              }
              required
              disabled={isSubmittingOffer}
              className="w-full rounded-xl border border-rain-mist/25 bg-storm-navy/50 px-3 py-3 text-sm text-fog-silver focus:border-rain-mist/60 focus:outline-none"
            >
              <option value="">{t('volunteers:chooseSupportType')}</option>
              {(volunteerProfile?.assistanceTypes ?? []).map((type) => (
                <option key={type} value={type}>
                  {t(`volunteers:assistanceOptions.${type.toLowerCase().replaceAll(' ', '_')}`, {
                    defaultValue: type,
                  })}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-fog-silver">
              {t('volunteers:offerForm.description')}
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
              placeholder={t('volunteers:offerForm.descriptionPlaceholder')}
              required
              disabled={isSubmittingOffer}
              className="w-full rounded-xl border border-rain-mist/25 bg-storm-navy/40 px-4 py-3 text-sm text-fog-silver placeholder:text-cloud-grey/60 focus:border-rain-mist/60 focus:outline-none"
            />
          </label>
          <Input
            label={t('volunteers:offerForm.resources')}
            value={offerForm.resources}
            onChange={(event) =>
              setOfferForm((current) => ({
                ...current,
                resources: event.target.value,
              }))
            }
            maxLength={1000}
            disabled={isSubmittingOffer}
          />
          <div className="flex justify-end gap-2 border-t border-rain-mist/15 pt-4">
            <Button
              type="button"
              variant="ghost"
              disabled={isSubmittingOffer}
              onClick={() => setIsOfferDialogOpen(false)}
            >
              {t('common:actions.cancel')}
            </Button>
            <Button
              type="submit"
              disabled={isSubmittingOffer || !offerForm.type}
            >
              {isSubmittingOffer
                ? t('volunteers:offerForm.sending')
                : t('volunteers:offerForm.send')}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={handleDelete}
        title={t('admin:deleteTitle')}
        message={t('admin:deleteDescription', { title: incident.title || t('reports:untitledIncident') })}
        confirmText={t('admin:deleteReport')}
        isLoading={isDeleting}
      />
    </motion.div>
  );
};

export default IncidentDetails;
