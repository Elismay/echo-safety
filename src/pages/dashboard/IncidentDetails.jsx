
import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useIncidents } from '../../context/incidentsContext';
import Spinner from '../../components/common/Spinner';
import Alert from '../../components/common/Alert';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import { useAuth } from '../../hooks/useAuth';

const typeColors = {
  flood: 'bg-blue-500',
  snowfall: 'bg-indigo-500',
  landslide: 'bg-amber-500',
  wildfire: 'bg-red-500',
  'blocked-road': 'bg-orange-500',
  'heavy-rain': 'bg-sky-500',
  infrastructure: 'bg-purple-500',
};

function ArrowLeftIcon({ className }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
    </svg>
  );
}

function LocationIcon({ className }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
      />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
  );
}

function CalendarIcon({ className }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
      />
    </svg>
  );
}

function UserIcon({ className }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
      />
    </svg>
  );
}

function CloseIcon({ className }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}

function formatTypeLabel(type) {
  if (!type || typeof type !== 'string') return 'Unknown';
  return type.charAt(0).toUpperCase() + type.slice(1).replace('-', ' ');
}

function formatDateTime(value) {
  if (!value) return 'Unknown date & time';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return String(value);

  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getReporterName(incident) {
  if (!incident || typeof incident !== 'object') return 'Anonymous';

  return (
    incident.reporterName ??
    incident.reportedBy ??
    incident.reporter?.name ??
    incident.reporter ??
    'Anonymous'
  );
}

function resolveLookupId(rawId) {
  const numericId = Number(rawId);

  return Number.isInteger(numericId) && String(numericId) === rawId
    ? numericId
    : rawId;
}

const IncidentDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { getById, getImageURLs } = useIncidents();
  const { user } = useAuth();
  const [incident, setIncident] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const [imageUrlsById, setImageUrlsById] = useState({});
  const [isLoadingImages, setIsLoadingImages] = useState(false);
  const [imageError, setImageError] = useState(null);

  const [retryToken, setRetryToken] = useState(0);
  const [selectedImage, setSelectedImage] = useState(null);

  useEffect(() => {
    let active = true;
    let createdUrls = [];

    const loadIncident = async () => {
      setIsLoading(true);
      setError(null);
      setIncident(null);

      setImageUrlsById({});
      setIsLoadingImages(false);
      setImageError(null);
      setSelectedImage(null);

      try {
        if (!id) {
          throw new Error('Invalid incident ID.');
        }

        const result = await getById(resolveLookupId(id));

        if (!active) return;

        if (!result) {
          setIncident(null);
          return;
        }

        setIncident(result);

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
            setImageError('Some incident photos could not be loaded.');
          }
        } catch (imageErr) {
          if (!active) return;

          setImageError(
            imageErr instanceof Error
              ? imageErr.message
              : 'Failed to load incident photos.'
          );
        } finally {
          if (active) {
            setIsLoadingImages(false);
          }
        }
      } catch (err) {
        if (!active) return;

        setIncident(null);
        setError(
          err instanceof Error && err.message
            ? err.message
            : 'Failed to load incident details.'
        );
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };

    loadIncident();

    return () => {
      active = false;

      createdUrls.forEach((url) => {
        URL.revokeObjectURL(url);
      });
    };
  }, [id, getById, getImageURLs, retryToken]);

  useEffect(() => {
    if (!selectedImage) return;

    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setSelectedImage(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedImage]);

  const handleRetry = useCallback(() => {
    setRetryToken((prev) => prev + 1);
  }, []);

  const handleBack = () => {
    navigate('/reports');
  };

  const handleCloseLightbox = () => {
    setSelectedImage(null);
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <header className="flex items-center justify-between gap-4">
          <Button type="button" variant="secondary" onClick={handleBack} className="inline-flex items-center gap-2">
            <ArrowLeftIcon className="w-4 h-4" />
            Back to Reports
          </Button>
        </header>

        <Card className="glass-surface border border-rain-mist/30 h-[420px] flex items-center justify-center">
          <Spinner size="lg" label="Loading incident details..." />
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <header className="flex items-center justify-between gap-4">
          <Button type="button" variant="secondary" onClick={handleBack} className="inline-flex items-center gap-2">
            <ArrowLeftIcon className="w-4 h-4" />
            Back to Reports
          </Button>
        </header>

        <Card className="glass-surface border border-rain-mist/30 p-6">
          <Alert type="error" title="Unable to load incident">
            <p>{error}</p>

            <div className="mt-4 flex flex-wrap gap-3">
              <Button type="button" variant="secondary" onClick={handleRetry}>
                Try Again
              </Button>

              <Button type="button" variant="primary" onClick={handleBack}>
                Return to Reports
              </Button>
            </div>
          </Alert>
        </Card>
      </div>
    );
  }

  if (!incident) {
    return (
      <div className="space-y-6">
        <header className="flex items-center justify-between gap-4">
          <Button type="button" variant="secondary" onClick={handleBack} className="inline-flex items-center gap-2">
            <ArrowLeftIcon className="w-4 h-4" />
            Back to Reports
          </Button>
        </header>

        <Card className="glass-surface border border-rain-mist/30 p-6">
          <Alert type="warning" title="Incident Not Found">
            <p>No incident report matches ID #{id ?? 'unknown'}. It may have been removed or never existed.</p>

            <div className="mt-4">
              <Button type="button" variant="primary" onClick={handleBack}>
                Back to Reports
              </Button>
            </div>
          </Alert>
        </Card>
      </div>
    );
  }

 const images = Array.isArray(incident.images)
  ? incident.images.filter(Boolean)
  : [];

const typeColorClass = typeColors[incident.type] ?? 'bg-gray-500';

const statusLabel = incident.status ?? 'Pending';

const canEdit =
  user?.role === 'user' &&
  user?.id != null &&
  incident?.reporterId != null &&
  String(user.id) === String(incident.reporterId) &&
  String(statusLabel).trim().toLowerCase() === 'pending' &&
  !incident.reviewedAt;

const statusVariant =
  typeof incident.status === 'string' && incident.status.trim()
    ? incident.status.toLowerCase()
    : 'pending';

  const availableImages = images
    .map((imageId) => ({
      id: imageId,
      url: imageUrlsById[imageId],
    }))
    .filter((image) => image.url);

  const hasMissingImages = availableImages.length < images.length;

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <Button type="button" variant="secondary" onClick={handleBack} className="inline-flex items-center gap-2 self-start">
          <ArrowLeftIcon className="w-4 h-4" />
          Back to Reports
        </Button>

        <div className="flex items-center gap-3 flex-wrap">
          <span className="text-sm font-mono text-cloud-grey">
            Incident ID: <strong className="text-fog-silver">#{incident.id ?? id}</strong>
          </span>

          {canEdit && (
            <Button
              type="button"
              variant="primary"
              onClick={() => navigate(`/reports/${incident.id ?? id}/edit`)}
            >
              Edit Report
            </Button>
          )}
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="glass-surface border border-rain-mist/30 lg:col-span-2 p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rain-mist/20 pb-4">
            <div className="flex flex-wrap items-center gap-3">
              <Badge variant={statusVariant}>{statusLabel}</Badge>

              <span className="inline-flex items-center gap-2 text-sm text-fog-silver bg-storm-navy/40 border border-rain-mist/20 px-3 py-1 rounded-full">
                <span className={`w-2.5 h-2.5 rounded-full ${typeColorClass}`} aria-hidden="true" />
                {formatTypeLabel(incident.type)}
              </span>
            </div>

            <span className="text-xs font-mono text-cloud-grey">ID #{incident.id ?? id}</span>
          </div>

          <div className="space-y-3">
            <h1 className="text-2xl sm:text-3xl font-semibold text-fog-silver break-words">
              {incident.title ?? 'Untitled Incident'}
            </h1>

            <p className="text-cloud-grey leading-relaxed whitespace-pre-line">
              {incident.description ?? 'No description provided for this incident.'}
            </p>
          </div>

          <div className="space-y-3 pt-2">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-cloud-grey">
              Incident Photos ({images.length})
            </h2>

            {isLoadingImages ? (
              <div className="rounded-xl border border-rain-mist/25 bg-storm-navy/30 p-6 flex items-center justify-center">
                <Spinner size="md" label="Loading incident photos..." />
              </div>
            ) : images.length === 0 ? (
              <div className="rounded-xl border border-dashed border-rain-mist/25 bg-storm-navy/30 p-6 text-center text-sm text-cloud-grey">
                No images attached to this incident report.
              </div>
            ) : availableImages.length > 0 ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {availableImages.map((image, index) => (
                    <button
                      key={image.id}
                      type="button"
                      onClick={() => setSelectedImage({
                        url: image.url,
                        alt: `${incident.title ?? 'Incident'} photo ${index + 1}`,
                      })}
                      className="group relative aspect-video rounded-xl overflow-hidden border border-rain-mist/25 bg-storm-navy/50 cursor-zoom-in focus:outline-none focus:ring-2 focus:ring-rain-blue"
                      aria-label={`View incident photo ${index + 1} in full size`}
                    >
                      <img
                        src={image.url}
                        alt={`${incident.title ?? 'Incident'} photo ${index + 1}`}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        loading="lazy"
                      />

                      <span className="absolute inset-0 flex items-center justify-center bg-storm-navy/0 group-hover:bg-storm-navy/30 transition-colors duration-300">
                        <span className="rounded-full bg-storm-navy/70 border border-rain-mist/40 p-3 text-white opacity-0 group-hover:opacity-100 transition-opacity">
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 3h6v6m-11 4L21 3M9 21H3V15m8-4L3 21" />
                          </svg>
                        </span>
                      </span>
                    </button>
                  ))}
                </div>

                {hasMissingImages && (
                  <Alert type="warning" title="Some photos are unavailable">
                    Some incident photos could not be loaded.
                  </Alert>
                )}
              </>
            ) : (
              <div className="space-y-3">
                <Alert type="warning" title="Photos unavailable">
                  {imageError ?? 'The incident photos could not be retrieved.'}
                </Alert>

                <Button type="button" variant="secondary" onClick={handleRetry}>
                  Retry Loading Photos
                </Button>
              </div>
            )}

            {imageError && availableImages.length > 0 && (
              <Alert type="warning" title="Photo loading warning">
                {imageError}
              </Alert>
            )}
          </div>
        </Card>

        <Card className="glass-surface border border-rain-mist/30 p-6 space-y-5 self-start">
          <h2 className="text-base font-semibold text-fog-silver border-b border-rain-mist/20 pb-3">
            Report Metadata
          </h2>

          <div className="space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <span className="text-cloud-grey font-mono pt-0.5">#</span>
              <div>
                <p className="text-xs text-cloud-grey">Incident ID</p>
                <p className="font-mono font-medium text-fog-silver">#{incident.id ?? id}</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <LocationIcon className="w-4 h-4 text-rain-mist mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-cloud-grey">Location</p>
                <p className="font-medium text-fog-silver break-words">
                  {incident.location ?? 'Unknown location'}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <CalendarIcon className="w-4 h-4 text-rain-mist mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-cloud-grey">Reported Date &amp; Time</p>
                <p className="font-mono text-fog-silver">
                  {formatDateTime(incident.createdAt)}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <UserIcon className="w-4 h-4 text-rain-mist mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-cloud-grey">Reporter</p>
                <p className="font-medium text-fog-silver break-words">
                  {getReporterName(incident)}
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-rain-mist/20 flex items-center justify-between">
              <span className="text-xs text-cloud-grey">Official Status</span>
              <Badge variant={statusVariant}>{statusLabel}</Badge>
            </div>
          </div>
        </Card>
      </div>

      {selectedImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-storm-navy/90 backdrop-blur-xl p-4 sm:p-8"
          onClick={handleCloseLightbox}
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Incident photo preview"
            className="relative flex items-center justify-center w-full h-full"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={handleCloseLightbox}
              className="absolute top-2 right-2 sm:top-4 sm:right-4 z-10 rounded-full border border-rain-mist/40 bg-storm-navy/70 p-3 text-fog-silver hover:bg-rain-blue/70 hover:text-white transition-colors focus:outline-none focus:ring-2 focus:ring-rain-mist"
              aria-label="Close image preview"
            >
              <CloseIcon className="w-5 h-5" />
            </button>

            <img
              src={selectedImage.url}
              alt={selectedImage.alt}
              className="max-w-full max-h-full object-contain rounded-xl shadow-2xl"
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default IncidentDetails;
