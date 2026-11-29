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
import Spinner from '../../components/common/Spinner';
import Textarea from '../../components/common/Textarea';
import { useIncidents } from '../../context/incidentsContext';
import { useVolunteers } from '../../context/volunteersContext';
import { useAuth } from '../../hooks/useAuth';
import { buildIncidentTimeline } from '../../utils/incidentTimeline';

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

const formatDateTime = (value) => {
  if (!value) return 'Not available';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Not available'
    : date.toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
};

const formatIncidentType = (value) =>
  typeof value === 'string' && value.trim()
    ? value.replaceAll('-', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
    : 'Unspecified';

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
    offers,
    assignments,
    completions,
    users,
    isLoading: isVolunteerDataLoading,
  } = useVolunteers();
  const { user, isAdmin, isAuthenticated } = useAuth();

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

    const notesRequest = isAdmin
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
    isAdmin,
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
    isAdmin || (user?.role === 'user' && user?.volunteerStatus === 'approved');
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
    navigate(isAdmin ? '/admin/reports' : '/reports');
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
      setAdminActionMessage('Incident status updated.');
    } catch (actionError) {
      setAdminActionError(actionError.message ?? 'Status could not be updated.');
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
      setAdminActionMessage('Incident severity updated.');
    } catch (actionError) {
      setAdminActionError(actionError.message ?? 'Severity could not be updated.');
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
      setNotesError(noteError.message ?? 'Internal note could not be saved.');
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

  const openVolunteerAction = () => {
    const target = `/assistance?incidentId=${encodeURIComponent(String(incident.id))}&action=offer`;
    if (!isAuthenticated) {
      navigate('/login', {
        state: {
          from: {
            pathname: '/assistance',
            search: `?incidentId=${encodeURIComponent(String(incident.id))}&action=offer`,
          },
        },
      });
      return;
    }
    navigate(target);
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
  const severityLabel = INCIDENT_SEVERITIES.includes(incident?.severity)
    ? incident.severity
    : 'Not classified';
  const SeverityIcon = SEVERITY_ICONS[severityLabel] ?? Info;
  const reporter =
    reporterState.incidentId === String(incident?.id)
      ? reporterState.profile
      : null;
  const reporterName =
    reporter?.name ??
    (typeof incident?.reporterName === 'string' ? incident.reporterName : null) ??
    'Anonymous';
  const coordinatesAvailable = hasCoordinates(incident);
  const mapUrls = coordinatesAvailable ? getMapUrls(incident) : null;
  const isApprovedVolunteer =
    user?.role === 'user' && user?.volunteerStatus === 'approved';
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
    if (Number(user?.id) === Number(volunteerId)) return user.name ?? 'You';
    return 'Volunteer';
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
          Back
        </Button>
        <Card className="glass-surface flex h-[420px] items-center justify-center border border-rain-mist/30">
          <Spinner size="lg" label="Loading incident details..." />
        </Card>
      </div>
    );
  }

  if (error || !incident) {
    return (
      <div className="space-y-5">
        <Button type="button" variant="secondary" onClick={navigateBack}>
          <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
          Back
        </Button>
        <Card className="glass-surface border border-rain-mist/30 p-6">
          <Alert
            type={error ? 'error' : 'warning'}
            title={error ? 'Unable to load incident' : 'Incident not found'}
          >
            {error || `No incident report matches ID #${id ?? 'unknown'}.`}
            {error && (
              <Button className="mt-4" variant="secondary" onClick={handleRetry}>
                Try again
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
          Back
        </Button>
        <div className="flex flex-wrap items-center gap-2 text-sm text-cloud-grey">
          <span>Incident #{incident.id}</span>
          {isAdmin && (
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
              Edit incident
            </Button>
          )}
        </div>
      </header>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(280px,0.8fr)]">
        <Card className="glass-surface space-y-5 border border-rain-mist/30 p-5 sm:p-7">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center rounded-full border px-3 py-1 text-sm font-medium ${STATUS_STYLES[statusLabel] ?? STATUS_STYLES.Pending}`}
            >
              {statusLabel}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-medium ${SEVERITY_STYLES[severityLabel] ?? 'border-rain-mist/30 bg-storm-navy/40 text-cloud-grey'}`}
            >
              <SeverityIcon className="h-4 w-4" aria-hidden="true" />
              Severity: {severityLabel}
            </span>
            <span className="rounded-full border border-rain-mist/20 bg-storm-navy/35 px-3 py-1 text-sm text-cloud-grey">
              {formatIncidentType(incident.type)}
            </span>
          </div>

          <div className="space-y-3">
            <p className="text-sm font-medium text-rain-mist">Incident overview</p>
            <h1 className="break-words text-2xl font-semibold text-fog-silver sm:text-3xl">
              {incident.title || 'Untitled incident'}
            </h1>
            <p className="whitespace-pre-line leading-relaxed text-cloud-grey">
              {incident.description || 'No description was provided.'}
            </p>
          </div>

          {(incident.impact || incident.additionalInformation || incident.additionalInfo) && (
            <div className="grid gap-4 border-t border-rain-mist/20 pt-4 sm:grid-cols-2">
              {incident.impact && (
                <div>
                  <h2 className="text-sm font-semibold text-fog-silver">Impact</h2>
                  <p className="mt-1 whitespace-pre-line text-sm text-cloud-grey">
                    {incident.impact}
                  </p>
                </div>
              )}
              {(incident.additionalInformation || incident.additionalInfo) && (
                <div>
                  <h2 className="text-sm font-semibold text-fog-silver">
                    Additional information
                  </h2>
                  <p className="mt-1 whitespace-pre-line text-sm text-cloud-grey">
                    {incident.additionalInformation || incident.additionalInfo}
                  </p>
                </div>
              )}
            </div>
          )}

          {String(statusLabel).toLowerCase() === 'rejected' && (
            <Alert type="warning" title="Report rejected">
              {incident.rejectionReason || 'No rejection reason was recorded.'}
            </Alert>
          )}

          <div className="grid gap-3 border-t border-rain-mist/20 pt-4 sm:grid-cols-2">
            <div className="flex items-start gap-3">
              <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-rain-mist" aria-hidden="true" />
              <div>
                <p className="text-xs text-cloud-grey">Reported</p>
                <p className="text-sm text-fog-silver">{formatDateTime(incident.createdAt)}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-rain-mist" aria-hidden="true" />
              <div>
                <p className="text-xs text-cloud-grey">Last updated</p>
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
              <p className="text-xs text-cloud-grey">Reported by</p>
              <h2 className="truncate font-medium text-fog-silver">
                {reporterName}
              </h2>
              <p className="text-xs text-cloud-grey">
                Submitted {formatDateTime(incident.createdAt)}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-fog-silver">Location</h2>
            <div className="flex items-start gap-2 text-sm text-cloud-grey">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-rain-mist" aria-hidden="true" />
              <p className="break-words">{incident.location || 'Location not provided'}</p>
            </div>
            {coordinatesAvailable ? (
              <div className="space-y-3">
                <p className="font-mono text-xs text-cloud-grey">
                  {Number(incident.latitude).toFixed(6)}, {Number(incident.longitude).toFixed(6)}
                </p>
                <div className="overflow-hidden rounded-xl border border-rain-mist/25 bg-storm-navy/40">
                  <iframe
                    title={`Map showing ${incident.title || 'incident'} location`}
                    src={mapUrls.embed}
                    className="h-56 w-full border-0"
                    loading="lazy"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <a
                  href={mapUrls.external}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-sm text-rain-mist hover:text-fog-silver focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rain-mist"
                >
                  Open map
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-rain-mist/25 bg-storm-navy/25 p-4 text-sm text-cloud-grey">
                Map coordinates were not provided for this report.
              </div>
            )}
          </div>

          {!isAdmin && (
            <div className="border-t border-rain-mist/20 pt-4">
              {isApprovedVolunteer ? (
                <Button type="button" className="w-full" onClick={openVolunteerAction}>
                  <HeartHandshake className="mr-2 h-4 w-4" aria-hidden="true" />
                  Offer assistance
                </Button>
              ) : user?.volunteerStatus === 'pending' ? (
                <div className="space-y-2">
                  <p className="text-sm font-medium text-amber-100">
                    Volunteer application pending
                  </p>
                  <p className="text-xs text-cloud-grey">
                    You can offer assistance after your application is approved.
                  </p>
                  <Link className="text-sm text-rain-mist hover:underline" to="/volunteers">
                    View application status
                  </Link>
                </div>
              ) : user?.volunteerStatus === 'rejected' ? (
                <div className="space-y-2">
                  <p className="text-sm text-cloud-grey">
                    Your volunteer application was not approved.
                  </p>
                  <Link className="text-sm text-rain-mist hover:underline" to="/volunteers">
                    View resubmission options
                  </Link>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-sm text-cloud-grey">
                    Help coordinate a response to this incident.
                  </p>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={openVolunteerApplication}
                  >
                    <Users className="h-4 w-4" aria-hidden="true" />
                    Become a volunteer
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
            Photos &amp; evidence
            {' '}
            <span className="ml-2 text-sm font-normal text-cloud-grey">
              ({Array.isArray(incident.images) ? incident.images.length : 0})
            </span>
          </h2>
        </div>
        <p className="text-sm text-cloud-grey">
          Public photos submitted with this incident. Volunteer verification and completion evidence remain private.
        </p>
        {isLoadingImages ? (
          <div className="flex min-h-32 items-center justify-center">
            <Spinner size="md" label="Loading incident photos..." />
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
                      alt: `${incident.title || 'Incident'} photo ${index + 1}`,
                    })
                  }
                  className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-rain-mist/25 bg-storm-navy/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rain-mist"
                  aria-label={`View incident photo ${index + 1}`}
                >
                  <img
                    src={image.url}
                    alt={`${incident.title || 'Incident'} photo ${index + 1}`}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    loading="lazy"
                  />
                </button>
              ))}
            </div>
            {imageError && (
              <Alert type="warning" title="Some photos are unavailable">
                <p>{imageError}</p>
                <Button className="mt-3" variant="secondary" onClick={handleRetry}>
                  Retry loading photos
                </Button>
              </Alert>
            )}
          </>
        ) : (
          <div className="rounded-xl border border-dashed border-rain-mist/25 bg-storm-navy/25 p-6 text-center text-sm text-cloud-grey">
            <p>{imageError || 'No public incident photos are available.'}</p>
            {imageError && (
              <Button className="mt-3" variant="secondary" onClick={handleRetry}>
                Retry loading photos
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
              Response &amp; assistance
            </h2>
            <p className="mt-1 text-sm text-cloud-grey">
              Offers and assignments visible to your account.
            </p>
          </div>
          {canViewVolunteerResponse && (
            <Link
              to={`/assistance?incidentId=${encodeURIComponent(String(incident.id))}`}
              className="inline-flex items-center gap-1 text-sm text-rain-mist hover:underline"
            >
              Open assistance
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>
        {isVolunteerDataLoading ? (
          <div className="flex min-h-24 items-center justify-center">
            <Spinner size="sm" label="Loading response information..." />
          </div>
        ) : !canViewVolunteerResponse ? (
          <p className="rounded-xl border border-rain-mist/20 bg-storm-navy/25 p-4 text-sm text-cloud-grey">
            Response coordination details are available to Admin and approved volunteers.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              {[
                ['Total offers', relatedOffers.length],
                ['Pending offers', responseCounts.pendingOffers],
                ['Accepted offers', responseCounts.acceptedOffers],
                ['Active assignments', responseCounts.activeAssignments],
                ['Completed tasks', responseCounts.completedTasks],
              ].map(([label, count]) => (
                <div key={label} className="rounded-xl border border-rain-mist/20 bg-storm-navy/30 p-3">
                  <p className="text-2xl font-semibold tabular-nums text-fog-silver">{count}</p>
                  <p className="mt-1 text-xs text-cloud-grey">{label}</p>
                </div>
              ))}
            </div>

            {relatedOffers.length === 0 &&
            relatedAssignments.length === 0 &&
            relatedCompletions.length === 0 ? (
              <p className="rounded-xl border border-dashed border-rain-mist/25 p-4 text-sm text-cloud-grey">
                No response activity is available to your account yet.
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
                      <p className="font-medium text-fog-silver">{formatIncidentType(offer.type)} offer</p>
                      <Badge variant={offer.status}>{String(offer.status).replaceAll('_', ' ')}</Badge>
                    </div>
                    <p className="mt-2 text-sm text-cloud-grey">
                      {volunteerName(offer.volunteerId)} · {formatDateTime(offer.createdAt)}
                    </p>
                    <span className="mt-3 inline-flex items-center gap-1 text-xs text-rain-mist">
                      View offer <ExternalLink className="h-3 w-3" aria-hidden="true" />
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
                      <Badge variant={assignment.status}>{String(assignment.status).replaceAll('_', ' ')}</Badge>
                    </div>
                    <p className="mt-2 text-sm text-cloud-grey">
                      {volunteerName(assignment.volunteerId)} · {formatDateTime(assignment.createdAt)}
                    </p>
                    <span className="mt-3 inline-flex items-center gap-1 text-xs text-rain-mist">
                      View assignment <ExternalLink className="h-3 w-3" aria-hidden="true" />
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
                      <p className="font-medium text-fog-silver">Task completion</p>
                      <Badge variant={completion.reviewStatus}>
                        {String(completion.reviewStatus).replaceAll('_', ' ')}
                      </Badge>
                    </div>
                    <p className="mt-2 text-sm text-cloud-grey">
                      {volunteerName(completion.volunteerId)} · {formatDateTime(completion.completedAt)}
                    </p>
                    <span className="mt-3 inline-flex items-center gap-1 text-xs text-rain-mist">
                      View completion <ExternalLink className="h-3 w-3" aria-hidden="true" />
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
            Activity timeline
          </h2>
          <p className="mt-1 text-sm text-cloud-grey">
            Recorded incident and response events, in chronological order.
          </p>
        </div>
        {timeline.length === 0 ? (
          <p className="rounded-xl border border-dashed border-rain-mist/25 p-4 text-sm text-cloud-grey">
            No timestamped activity has been recorded.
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
                    <h3 className="font-medium text-fog-silver">{event.title || 'Incident activity'}</h3>
                    <time className="text-xs text-cloud-grey">{formatDateTime(event.createdAt)}</time>
                  </div>
                  {event.description && (
                    <p className="mt-1 whitespace-pre-line text-sm text-cloud-grey">{event.description}</p>
                  )}
                  {event.actorName && (
                    <p className="mt-2 text-xs text-cloud-grey">By {event.actorName}</p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
      </Card>

      {isAdmin && (
        <Card className="glass-surface space-y-5 border border-amber-200/20 p-5">
          <div>
            <h2 className="text-lg font-semibold text-fog-silver">Admin actions</h2>
            <p className="mt-1 text-sm text-cloud-grey">
              These controls and internal notes are only available to Admin.
            </p>
          </div>
          {adminActionError && <Alert type="error" title="Action failed">{adminActionError}</Alert>}
          {adminActionMessage && <Alert type="success">{adminActionMessage}</Alert>}
          <div className="grid gap-5 lg:grid-cols-2">
            <section className="space-y-3 rounded-xl border border-rain-mist/20 bg-storm-navy/25 p-4">
              <h3 className="font-medium text-fog-silver">Report status</h3>
              <label className="block text-sm text-cloud-grey" htmlFor="incident-status">
                Status
              </label>
              <select
                id="incident-status"
                className="input w-full"
                value={statusDraft}
                onChange={(event) => setStatusDraft(event.target.value)}
              >
                {INCIDENT_STATUSES.map((status) => (
                  <option key={status} value={status}>{status}</option>
                ))}
              </select>
              {statusDraft === 'Rejected' && (
                <Textarea
                  label="Rejection reason"
                  name="incident-rejection-reason"
                  value={statusReason}
                  onChange={(event) => setStatusReason(event.target.value)}
                  rows={3}
                  maxLength={1000}
                  placeholder="Explain why this report is rejected"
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
                Save status
              </Button>
            </section>

            <section className="space-y-3 rounded-xl border border-rain-mist/20 bg-storm-navy/25 p-4">
              <h3 className="font-medium text-fog-silver">Report severity</h3>
              <label className="block text-sm text-cloud-grey" htmlFor="incident-severity">
                Severity
              </label>
              <select
                id="incident-severity"
                className="input w-full"
                value={severityDraft}
                onChange={(event) => setSeverityDraft(event.target.value)}
              >
                <option value="">Not classified</option>
                {INCIDENT_SEVERITIES.map((severity) => (
                  <option key={severity} value={severity}>{severity}</option>
                ))}
              </select>
              <Button
                type="button"
                variant="secondary"
                onClick={handleAdminSeveritySave}
                disabled={isSavingAdminAction || !severityDraft || severityDraft === incident.severity}
              >
                Save severity
              </Button>
            </section>
          </div>

          <section className="space-y-3 border-t border-rain-mist/20 pt-5">
            <h3 className="font-medium text-fog-silver">Internal Admin notes</h3>
            <p className="text-xs text-cloud-grey">
              Internal notes are not shown to reporters or volunteers.
            </p>
            {notesIncidentId === String(incident.id) && notesError && (
              <Alert type="error" title="Notes unavailable">{notesError}</Alert>
            )}
            <form onSubmit={handleAddNote} className="space-y-3">
              <Textarea
                label="Add a private note"
                name="incident-admin-note"
                value={noteDraft}
                onChange={(event) => setNoteDraft(event.target.value)}
                rows={3}
                maxLength={2000}
                placeholder="Record internal context for other administrators"
              />
              <Button type="submit" disabled={isSavingNote || !noteDraft.trim()}>
                Add note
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
              <p className="text-sm text-cloud-grey">No internal notes have been added.</p>
            ) : (
              <p className="text-sm text-cloud-grey">Loading internal notes...</p>
            )}
          </section>

          <div className="flex flex-col gap-3 border-t border-red-300/15 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-cloud-grey">
              Permanently deleting this report cannot be undone. Required incident details are saved to recipient notifications first.
            </p>
            <Button
              type="button"
              variant="danger"
              onClick={() => setIsDeleteOpen(true)}
              disabled={!INCIDENT_SEVERITIES.includes(incident.severity)}
              title={
                INCIDENT_SEVERITIES.includes(incident.severity)
                  ? 'Permanently delete report'
                  : 'Classify severity before deleting'
              }
            >
              <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />
              Delete report
            </Button>
          </div>
          {!INCIDENT_SEVERITIES.includes(incident.severity) && (
            <p className="text-xs text-amber-100">
              Classify this report before deleting it.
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
            aria-label="Incident photo preview"
            className="relative flex h-full w-full items-center justify-center"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelectedImage(null)}
              className="absolute right-2 top-2 z-10 rounded-full border border-rain-mist/40 bg-storm-navy/80 p-3 text-fog-silver focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rain-mist"
              aria-label="Close image preview"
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

      <ConfirmDialog
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Permanently delete this report?"
        message={`"${incident.title || 'Untitled incident'}" will be removed. Active recipients will receive a saved summary before deletion.`}
        confirmText="Delete report"
        isLoading={isDeleting}
      />
    </motion.div>
  );
};

export default IncidentDetails;
