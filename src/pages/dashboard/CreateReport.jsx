import { useState, useCallback, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useIncidents } from "../../context/incidentsContext";
import { useAuth } from "../../hooks/useAuth";
import FileUpload from "../../components/common/FileUpload";
import Input from "../../components/common/Input";
import Textarea from "../../components/common/Textarea";
import Select from "../../components/common/Select";
import Button from "../../components/common/Button";
import Alert from "../../components/common/Alert";
import Card from "../../components/common/Card";
import Modal from "../../components/common/Modal";
import Spinner from "../../components/common/Spinner";
import { useTranslation } from "react-i18next";
import { LocateFixed } from "lucide-react";

const INCIDENT_TYPES = [
  { value: "flood", label: "Floods / Heavy Rain" },
  { value: "snowfall", label: "Snowfall / Snowstorms" },
  { value: "landslide", label: "Landslides" },
  { value: "wildfire", label: "Wildfires" },
  { value: "blocked-road", label: "Blocked Roads" },
  { value: "infrastructure", label: "Dangerous Holes / Infrastructure Damage" },
  { value: "other", label: "Other Emergencies" },
];

const INCIDENT_SEVERITIES = [
  { value: "Low", description: "A localized hazard with no immediate danger." },
  { value: "Moderate", description: "Notable disruption or a limited safety hazard." },
  { value: "High", description: "A serious threat or disruption requiring urgent response." },
  { value: "Critical", description: "An imminent threat to life or a widespread emergency." },
];

const formatReportDate = (value, locale, fallback) => {
  if (!value) return fallback;
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? fallback
    : date.toLocaleDateString(locale, {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
};

const CreateReport = () => {
  const { t, i18n } = useTranslation(["reports", "common", "dashboard"]);
  const navigate = useNavigate();
  const routeLocation = useLocation();
  const { createWithImages, error: contextError } = useIncidents();
  const { user, isLoading } = useAuth();

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    type: "",
    severity: "",
    location:
      Number.isFinite(Number(routeLocation.state?.latitude)) &&
      Number.isFinite(Number(routeLocation.state?.longitude))
        ? `${Number(routeLocation.state.latitude).toFixed(6)}, ${Number(routeLocation.state.longitude).toFixed(6)}`
        : "",
    latitude: Number.isFinite(Number(routeLocation.state?.latitude))
      ? Number(routeLocation.state.latitude)
      : null,
    longitude: Number.isFinite(Number(routeLocation.state?.longitude))
      ? Number(routeLocation.state.longitude)
      : null,
  });
  const [images, setImages] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [submitError, setSubmitError] = useState(null);
  const [validationErrors, setValidationErrors] = useState({});
  const [duplicateWarning, setDuplicateWarning] = useState(null);

  // Only regular users may open the report creation form.
  useEffect(() => {
    if (!isLoading && user?.role !== 'user') {
      navigate(user ? '/home' : '/login', { replace: true });
    }
  }, [isLoading, navigate, user]);


  const validateForm = useCallback(() => {
    const errors = {};
    if (!formData.title.trim()) errors.title = t("reports:titleRequired");
    if (!formData.description.trim())
      errors.description = t("reports:descriptionRequired");
    if (!formData.type) errors.type = t("reports:typeRequired");
    if (!formData.severity) errors.severity = t("reports:severityRequired");
    if (!formData.location.trim()) errors.location = t("reports:locationRequired");
    if (images.length === 0) errors.images = t("reports:oneImageRequired");
    if (images.length > 5) errors.images = t("reports:maxImages");
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  }, [formData, images, t]);

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (validationErrors[field]) {
      setValidationErrors((prev) => ({ ...prev, [field]: null }));
    }
  };

  const handleLocationChange = (value) => {
    setFormData((prev) => ({
      ...prev,
      location: value,
      latitude: null,
      longitude: null,
    }));
    setLocationError("");
    if (validationErrors.location) {
      setValidationErrors((prev) => ({ ...prev, location: null }));
    }
  };

  const handleGetCurrentLocation = () => {
    setLocationError("");

    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocationError(t("dashboard:map.locationUnavailable"));
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const latitude = coords.latitude;
        const longitude = coords.longitude;

        setFormData((prev) => ({
          ...prev,
          location: `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`,
          latitude,
          longitude,
        }));
        setValidationErrors((prev) => ({ ...prev, location: null }));
        setIsLocating(false);
      },
      (error) => {
        setLocationError(
          t(
            error.code === error.PERMISSION_DENIED
              ? "dashboard:map.locationDenied"
              : "dashboard:map.locationUnavailable",
          ),
        );
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  };

  const handleImagesChange = (newImages) => {
    setImages(newImages);
    if (validationErrors.images) {
      setValidationErrors((prev) => ({ ...prev, images: null }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (user?.role !== 'user' || user.id == null) {
      setSubmitError(t('reports:creationRestricted'));
      return;
    }

    if (!validateForm()) return;

    const imageBlobs = images.map((item) => item.file);
    const incidentData = {
      title: formData.title.trim(),
      description: formData.description.trim(),
      type: formData.type,
      severity: formData.severity,
      location: formData.location.trim(),
      latitude: formData.latitude,
      longitude: formData.longitude,
      reporterId: user.id,
      reporterName: user.name ?? "Anonymous",
    };

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const newIncident = await createWithImages(incidentData, imageBlobs);
      navigate(`/reports/${newIncident.id}`);
    } catch (err) {
      if (err.code === "POTENTIAL_DUPLICATE_INCIDENT") {
        setDuplicateWarning({
          incidentData,
          imageBlobs,
          matches: err.duplicates,
        });
      } else {
        setSubmitError(
          err.message ?? "Failed to submit report. Please try again.",
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitAnyway = async () => {
    if (!duplicateWarning || isSubmitting) return;

    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const newIncident = await createWithImages(
        duplicateWarning.incidentData,
        duplicateWarning.imageBlobs,
        { allowDuplicate: true },
      );
      setDuplicateWarning(null);
      navigate(`/reports/${newIncident.id}`);
    } catch (err) {
      setDuplicateWarning(null);
      setSubmitError(
        err.message ?? "Failed to submit report. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = () => {
    navigate("/reports");
  };

  // Show loading spinner while auth check is in progress
  if (isLoading) {
    return (
      <div className="space-y-6 max-w-3xl mx-auto">
        <div className="glass-surface rounded-xl border border-rain-mist/30 h-[400px] flex items-center justify-center">
          <Spinner size="lg" label={t("common:actions.loading")} />
        </div>
      </div>
    );
  }

  // Don't render anything if not authenticated (redirect happens in useEffect)
  if (user?.role !== 'user') {
    return null;
  }

  return (
    <div className="space-y-4 sm:space-y-6 max-w-3xl mx-auto">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-fog-silver">
            {t("reports:createTitle")}
          </h1>
          <p className="mt-1 text-cloud-grey">
            {t("reports:createSubtitle")}
          </p>
        </div>
        <Button variant="secondary" onClick={handleCancel} className="hidden sm:inline-flex">
          {t("common:actions.cancel")}
        </Button>
      </header>

      {(contextError || submitError) && (
        <Alert type="error" title={t("common:actions.error")}>
          {contextError || submitError}
        </Alert>
      )}

      <Card className="glass-surface border border-rain-mist/30 !p-4 sm:!p-6">
        <form onSubmit={handleSubmit} className="space-y-5 sm:space-y-6" noValidate>
          <div>
            <label htmlFor="title" className="label">
              {t("reports:titleField")} *
            </label>
            <Input
              id="title"
              type="text"
              placeholder={t("reports:titlePlaceholder")}
              value={formData.title}
              onChange={(e) => handleInputChange("title", e.target.value)}
              error={validationErrors.title}
              disabled={isSubmitting}
              maxLength={100}
              aria-required="true"
            />
            {validationErrors.title && (
              <p className="mt-1 text-sm text-red-400" role="alert">
                {validationErrors.title}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="description" className="label">
              {t("reports:descriptionField")} *
            </label>
            <Textarea
              id="description"
              placeholder={t("reports:descriptionPlaceholder")}
              value={formData.description}
              onChange={(e) => handleInputChange("description", e.target.value)}
              error={validationErrors.description}
              disabled={isSubmitting}
              rows={4}
              maxLength={2000}
              aria-required="true"
            />
            {validationErrors.description && (
              <p className="mt-1 text-sm text-red-400" role="alert">
                {validationErrors.description}
              </p>
            )}
          </div>

          <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
            <div>
              <label htmlFor="type" className="label">
                {t("reports:typeField")} *
              </label>

              <Select
                id="type"
                name="type"
                value={formData.type}
                onChange={(e) => handleInputChange("type", e.target.value)}
                options={INCIDENT_TYPES.map(({ value }) => ({
                  value,
                  label: t(`reports:types.${value}`, { defaultValue: value }),
                }))}
                placeholder={t("reports:selectType")}
                error={validationErrors.type}
                disabled={isSubmitting}
                aria-required="true"
              />

          
            </div>

            <div>
              <label htmlFor="severity" className="label">
                {t("reports:severityField")} *
              </label>
              <Select
                id="severity"
                name="severity"
                value={formData.severity}
                onChange={(e) => handleInputChange("severity", e.target.value)}
                options={INCIDENT_SEVERITIES.map(({ value }) => ({
                  value,
                  label: t(`common:severity.${value.toLowerCase()}`),
                }))}
                placeholder={t("reports:selectSeverity")}
                error={validationErrors.severity}
                disabled={isSubmitting}
                aria-required="true"
                required
              />
              <p className="mt-1 text-sm text-cloud-grey" aria-live="polite">
                {formData.severity
                  ? t(`reports:impact${formData.severity}`, {
                      defaultValue: INCIDENT_SEVERITIES.find(({ value }) => value === formData.severity)?.description,
                    })
                  :
                  t("reports:severityGuide")}
              </p>
            </div>

          </div>

          <div>
            <label htmlFor="location" className="label">
              {t("reports:locationField")} *
            </label>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
              <Input
                id="location"
                type="text"
                placeholder={t("reports:locationPlaceholder")}
                value={formData.location}
                onChange={(e) => handleLocationChange(e.target.value)}
                error={validationErrors.location}
                disabled={isSubmitting}
                maxLength={200}
                aria-required="true"
                className="min-w-0 flex-1"
              />
              <Button
                type="button"
                variant="secondary"
                onClick={handleGetCurrentLocation}
                disabled={isSubmitting || isLocating}
                aria-label={t("dashboard:map.locateMe")}
                aria-busy={isLocating}
                className="w-full shrink-0 whitespace-nowrap sm:mt-0 sm:w-auto"
              >
                <LocateFixed
                  className={`mr-2 h-4 w-4 ${isLocating ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                {isLocating
                  ? t("common:actions.loading")
                  : t("dashboard:map.locateMe")}
              </Button>
            </div>
            {locationError && (
              <p className="mt-2 text-sm text-red-300" role="alert">
                {locationError}
              </p>
            )}
            {formData.latitude != null && formData.longitude != null && (
              <p className="mt-2 rounded-lg border border-rain-mist/20 bg-white/[0.03] px-3 py-2 text-xs text-cloud-grey">
                {t("dashboard:map.selectedCoordinates", { defaultValue: "Selected coordinates" })}:{" "}
                <span className="font-mono text-fog-silver">
                  {Number(formData.latitude).toFixed(6)}, {Number(formData.longitude).toFixed(6)}
                </span>
              </p>
            )}
          </div>

          <div>
            <label className="label">
              {t("reports:photosField")} * ({t("reports:photoRequirements")})
            </label>
            <FileUpload
              files={images}
              onChange={handleImagesChange}
              disabled={isSubmitting}
            />
            {validationErrors.images && (
              <p className="mt-1 text-sm text-red-400" role="alert">
                {validationErrors.images}
              </p>
            )}
          </div>

          <div className="flex flex-col-reverse sm:flex-row gap-3 pt-4 border-t border-rain-mist/20">
            <Button
              type="button"
              variant="secondary"
              onClick={handleCancel}
              disabled={isSubmitting}
              className="flex-1"
            >
              {t("common:actions.cancel")}
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={isSubmitting}
              className="flex-1"
            >
              {isSubmitting ? t("common:actions.loading") : t("common:actions.submit")}
            </Button>
          </div>
        </form>
      </Card>
      <Modal
        isOpen={Boolean(duplicateWarning)}
        onClose={isSubmitting ? undefined : () => setDuplicateWarning(null)}
        showCloseButton={!isSubmitting}
        title={t("reports:duplicateDialogTitle")}
        className="max-w-2xl"
      >
        {duplicateWarning && (
          <div className="space-y-4">
            <p className="text-sm leading-6 text-cloud-grey">
              {t("reports:duplicateDialogMessage")}
            </p>
            <ul className="max-h-64 space-y-3 overflow-y-auto">
              {duplicateWarning.matches.map(({ incident, distanceMeters }) => {
                const status = String(incident.status ?? "").trim();
                return (
                  <li
                    key={incident.id}
                    className="rounded-xl border border-rain-mist/20 bg-storm-navy/35 p-3"
                  >
                    <p className="mb-2 text-sm font-semibold text-fog-silver">
                      {incident.title || t("reports:duplicateExistingReport")}
                    </p>
                    <dl className="grid gap-x-4 gap-y-2 text-xs sm:grid-cols-2">
                      <div>
                        <dt className="text-cloud-grey">
                          {t("reports:duplicateTypeLabel")}
                        </dt>
                        <dd className="mt-0.5 text-fog-silver">
                          {t(`reports:types.${incident.type}`, {
                            defaultValue: incident.type,
                          })}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-cloud-grey">
                          {t("reports:duplicateDistanceLabel")}
                        </dt>
                        <dd className="mt-0.5 text-fog-silver">
                          {t("reports:duplicateDistance", {
                            distance: Math.max(1, Math.round(distanceMeters)),
                          })}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-cloud-grey">
                          {t("reports:duplicateStatusLabel")}
                        </dt>
                        <dd className="mt-0.5 text-fog-silver">
                          {t(`common:status.${status.toLowerCase()}`, {
                            defaultValue: status || t("common:state.unknown"),
                          })}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-cloud-grey">
                          {t("reports:duplicateDateLabel")}
                        </dt>
                        <dd className="mt-0.5 text-fog-silver">
                          {formatReportDate(
                            incident.createdAt,
                            i18n.resolvedLanguage,
                            t("reports:duplicateUnknownDate"),
                          )}
                        </dd>
                      </div>
                    </dl>
                    {incident.id != null && (
                      <Link
                        to={`/reports/${encodeURIComponent(incident.id)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-secondary mt-3 w-full justify-center text-sm sm:w-auto"
                      >
                        {t("reports:duplicateViewReport")}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
            <p className="rounded-lg border border-amber-300/25 bg-amber-400/10 px-3 py-2 text-sm text-amber-100">
              {t("reports:duplicateSubmitWarning")}
            </p>
            <div className="flex flex-col-reverse justify-end gap-3 sm:flex-row">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setDuplicateWarning(null)}
                disabled={isSubmitting}
              >
                {t("common:actions.cancel")}
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={handleSubmitAnyway}
                disabled={isSubmitting}
              >
                {isSubmitting
                  ? t("common:actions.loading")
                  : t("reports:duplicateSubmitAnyway")}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default CreateReport;
