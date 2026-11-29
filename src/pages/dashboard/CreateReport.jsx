import { useState, useCallback, useEffect } from "react";
import { useNavigate } from "react-router-dom";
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
  const navigate = useNavigate();
  const { createWithImages, error: contextError } = useIncidents();
  const { user, isAuthenticated, isLoading } = useAuth();

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    type: "",
    severity: "",
    location: "",
  });
  const [images, setImages] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [validationErrors, setValidationErrors] = useState({});

  // Auth guard - redirect to login if not authenticated
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      navigate('/login', { replace: true });
    }
  }, [isAuthenticated, isLoading, navigate]);

  const validateForm = useCallback(() => {
    const errors = {};
    if (!formData.title.trim()) errors.title = "Title is required";
    if (!formData.description.trim())
      errors.description = "Description is required";
    if (!formData.type) errors.type = "Incident type is required";
    if (!formData.severity) errors.severity = "Incident severity is required";
    if (!formData.location.trim()) errors.location = "Location is required";
    if (images.length === 0) errors.images = "At least one image is required";
    if (images.length > 5) errors.images = "Maximum 5 images allowed";
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  }, [formData, images]);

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
          <Spinner size="lg" label="Checking authentication..." />
        </div>
      </div>
    );
  }

  // Don't render anything if not authenticated (redirect happens in useEffect)
  if (!isAuthenticated) {
    return null;
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-fog-silver">
            Create New Report
          </h1>
          <p className="mt-1 text-cloud-grey">
            Submit an incident report with photos and details.
          </p>
        </div>
        <Button variant="secondary" onClick={handleCancel}>
          Cancel
        </Button>
      </header>

      {(contextError || submitError) && (
        <Alert type="error" title="Error">
          {contextError || submitError}
        </Alert>
      )}

      <Card className="glass-surface border border-rain-mist/30 p-6 space-y-6">
        <form onSubmit={handleSubmit} className="space-y-6" noValidate>
          <div>
            <label htmlFor="title" className="label">
              Title *
            </label>
            <Input
              id="title"
              type="text"
              placeholder="Brief, descriptive title (e.g., Flash Flood - Downtown)"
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
              Description *
            </label>
            <Textarea
              id="description"
              placeholder="Describe what happened, what you observed, and any immediate dangers..."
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

          <div>
            <label htmlFor="type" className="label">
              Incident Type *
            </label>

            <Select
              id="type"
              name="type"
              value={formData.type}
              onChange={(e) => handleInputChange("type", e.target.value)}
              options={INCIDENT_TYPES}
              placeholder="Select incident type"
              error={validationErrors.type}
              disabled={isSubmitting}
              aria-required="true"
            />

          
          </div>

          <div>
            <label htmlFor="severity" className="label">
              Severity *
            </label>
            <Select
              id="severity"
              name="severity"
              value={formData.severity}
              onChange={(e) => handleInputChange("severity", e.target.value)}
              options={INCIDENT_SEVERITIES.map(({ value }) => value)}
              placeholder="Select incident severity"
              error={validationErrors.severity}
              disabled={isSubmitting}
              aria-required="true"
              required
            />
            <p className="mt-1 text-sm text-cloud-grey" aria-live="polite">
              {INCIDENT_SEVERITIES.find(
                ({ value }) => value === formData.severity,
              )?.description ??
                "Choose the level that best reflects the immediate danger and impact."}
            </p>
          </div>

          <div>
            <label htmlFor="location" className="label">
              Location *
            </label>
            <Input
              id="location"
              type="text"
              placeholder="Street, neighborhood, city (e.g., Boulevard Abdelmoumen, Sidi Maarouf, Casablanca)"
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
          </div>

          <div>
            <label className="label">
              Photos * (1-5 images, max 5MB each, JPG/PNG/WebP)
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

          <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-rain-mist/20">
            <Button
              type="button"
              variant="secondary"
              onClick={handleCancel}
              disabled={isSubmitting}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={isSubmitting}
              className="flex-1"
            >
              {isSubmitting ? "Submitting..." : "Submit Report"}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};

export default CreateReport;
