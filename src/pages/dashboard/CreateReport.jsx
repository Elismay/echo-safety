import { useState, useCallback, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useIncidents } from "../../context/incidentsContext";
import { useAuth } from "../../hooks/useAuth";
import FileUpload from "../../components/common/FileUpload";
import Input from "../../components/common/Input";
import Textarea from "../../components/common/Textarea";
import Select from "../../components/common/Select";
import Button from "../../components/common/Button";
import Alert from "../../components/common/Alert";
import Card from "../../components/common/Card";
import Spinner from "../../components/common/Spinner";
import { useTranslation } from "react-i18next";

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

const CreateReport = () => {
  const { t } = useTranslation(["reports", "common", "dashboard"]);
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
  const [submitError, setSubmitError] = useState(null);
  const [validationErrors, setValidationErrors] = useState({});

  // Only regular users may open the report creation form.
  useEffect(() => {
    if (!isLoading && user?.role !== 'user') {
      navigate(user ? '/dashboard' : '/login', { replace: true });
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

    setIsSubmitting(true);
    setSubmitError(null);

    try {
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
        reporterName: user.name ?? 'Anonymous',
};

      const newIncident = await createWithImages(incidentData, imageBlobs);
      navigate(`/reports/${newIncident.id}`);
    } catch (err) {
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
            <Input
              id="location"
              type="text"
              placeholder={t("reports:locationPlaceholder")}
              value={formData.location}
              onChange={(e) => handleInputChange("location", e.target.value)}
              error={validationErrors.location}
              disabled={isSubmitting}
              maxLength={200}
              aria-required="true"
            />
            {validationErrors.location && (
              <p className="mt-1 text-sm text-red-400" role="alert">
                {validationErrors.location}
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
    </div>
  );
};

export default CreateReport;
