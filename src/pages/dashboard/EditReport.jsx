
import { useState, useEffect } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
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
  {
    value: "infrastructure",
    label: "Dangerous Holes / Infrastructure Damage",
  },
  { value: "other", label: "Other Emergencies" },
];

const resolveLookupId = (rawId) => {
  const numericId = Number(rawId);

  return Number.isInteger(numericId) && String(numericId) === rawId
    ? numericId
    : rawId;
};

const canAdminEditIncident = (incident, user) =>
  Boolean(incident && user?.role === 'admin' && user.id != null);

const EditReport = () => {
  const { t } = useTranslation(["reports", "common", "admin"]);
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const { getById, getImageURLs, update, error: contextError } =
    useIncidents();

  const { user } = useAuth();

  const [incident, setIncident] = useState(null);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    type: "",
    location: "",
  });

  const [retainedImageIds, setRetainedImageIds] = useState([]);
  const [imageUrlsById, setImageUrlsById] = useState({});
  const [newImages, setNewImages] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [imageError, setImageError] = useState(null);
  const [submitError, setSubmitError] = useState(null);
  const [accessDenied, setAccessDenied] = useState(false);
  const [validationErrors, setValidationErrors] = useState({});

  // Load the incident and its existing image previews.
  useEffect(() => {
    let active = true;
    let createdUrls = [];

    const loadIncident = async () => {
      setIsLoading(true);
      setLoadError(null);
      setImageError(null);
      setAccessDenied(false);
      setImageUrlsById({});

      try {
        if (!id) {
          throw new Error("Invalid incident ID.");
        }

        const result = await getById(resolveLookupId(id));

        if (!active) return;

        if (!result) {
          throw new Error("Incident not found.");
        }

        setIncident(result);

        if (!canAdminEditIncident(result, user)) {
          setAccessDenied(true);
          return;
        }

        setFormData({
          title: result.title ?? "",
          description: result.description ?? "",
          type: result.type ?? "",
          location: result.location ?? "",
        });

        const imageIds = Array.isArray(result.images)
          ? result.images.filter(
              (imageId) =>
                typeof imageId === "string" && imageId.trim() !== ""
            )
          : [];

        setRetainedImageIds(imageIds);

        if (imageIds.length === 0) return;

        try {
          const imageResults = await getImageURLs(imageIds);

          if (!active) {
            imageResults.forEach(({ url }) => {
              if (url?.startsWith("blob:")) {
                URL.revokeObjectURL(url);
              }
            });
            return;
          }

          const urlMap = {};

          imageResults.forEach(({ id: imageId, url }) => {
            if (typeof url === "string" && url.startsWith("blob:")) {
              urlMap[imageId] = url;
              createdUrls.push(url);
            }
          });

          setImageUrlsById(urlMap);

          if (Object.keys(urlMap).length < imageIds.length) {
            setImageError(
              t("reports:editPhotosUnavailable")
            );
          }
        } catch {
          if (active) {
            setImageError(
              t("reports:editPhotosPreviewUnavailable")
            );
          }
        }
      } catch (err) {
        if (active) {
          setLoadError(err.message ?? "Failed to load incident.");
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };

    loadIncident();

    return () => {
      active = false;

      createdUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [id, getById, getImageURLs, user, t]);

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));

    if (validationErrors[field]) {
      setValidationErrors((prev) => ({
        ...prev,
        [field]: null,
      }));
    }
  };

    const handleRemoveExistingImage = (imageId) => {
    setRetainedImageIds((prev) =>
        prev.filter((id) => id !== imageId)
    );

    setValidationErrors((prev) => ({
        ...prev,
        images: null,
    }));
    };
    const handleNewImagesChange = (files) => {
  setNewImages(files);

  setValidationErrors((prev) => ({
    ...prev,
    images: null,
  }));
};

  const validateForm = () => {
    const errors = {};

    if (!formData.title.trim()) {
      errors.title = t("reports:titleRequired");
    }

    if (!formData.description.trim()) {
      errors.description = t("reports:descriptionRequired");
    }

    if (!formData.type) {
      errors.type = t("reports:typeRequired");
    }

    if (!formData.location.trim()) {
      errors.location = t("reports:locationRequired");
    }

    const totalImages = retainedImageIds.length + newImages.length;

    if (totalImages > 5) {
      errors.images = t("reports:maxImages");
    }

    setValidationErrors(errors);

    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!incident || !canAdminEditIncident(incident, user)) {
      setSubmitError(
        t("admin:editPermissionLost")
      );
      return;
    }

    if (!validateForm()) return;

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const updatedIncident = await update(
        incident.id,
        {
          title: formData.title.trim(),
          description: formData.description.trim(),
          type: formData.type,
          location: formData.location.trim(),
          images: retainedImageIds,
          newImages: newImages.map((item) => item.file),
        },
        user
      );

      if (!updatedIncident) {
        throw new Error(t("reports:updateFailed"));
      }

      navigate(`/reports/${updatedIncident.id}`, {
        state: location.state,
      });
    } catch (err) {
      setSubmitError(
        err.message ?? t("reports:updateFailed")
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = () => {
    navigate(incident ? `/reports/${incident.id}` : '/reports', {
      state: location.state,
    });
};

  if (isLoading) {
    return (
      <div className="max-w-3xl mx-auto">
        <Card className="glass-surface border border-rain-mist/30 h-[400px] flex items-center justify-center">
          <Spinner size="lg" label={t("reports:loadingDetails")} />
        </Card>
      </div>
    );
  }

  if (loadError || accessDenied || !incident) {
    return (
      <div className="max-w-3xl mx-auto">
        <Card className="glass-surface border border-rain-mist/30 p-6">
          <Alert
            type={accessDenied ? "warning" : "error"}
            title={
              accessDenied
                ? t("admin:editingUnavailable")
                : t("reports:loadError")
            }
          >
            {loadError ??
              t("admin:editOnlyAdmin")}
          </Alert>

          <div className="mt-4">
            <Button variant="secondary" onClick={handleCancel}>
              {t("reports:backToReport")}
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-fog-silver">
            {t("reports:editTitle")}
          </h1>
          <p className="mt-1 text-cloud-grey">
            {t("reports:editSubtitle")}
          </p>
        </div>

        <Button
          type="button"
          variant="secondary"
          onClick={handleCancel}
          disabled={isSubmitting}
        >
          {t("common:actions.cancel")}
        </Button>
      </header>

      {(contextError || submitError) && (
        <Alert type="error" title={t("reports:updateError")}>
          {submitError || contextError}
        </Alert>
      )}

      <Card className="glass-surface border border-rain-mist/30 p-6 space-y-6">
        <form onSubmit={handleSubmit} className="space-y-6" noValidate>
          <div>
            <label htmlFor="title" className="label">
              {t("reports:titleField")} *
            </label>
            <Input
              id="title"
              type="text"
              value={formData.title}
              onChange={(e) =>
                handleInputChange("title", e.target.value)
              }
              error={validationErrors.title}
              disabled={isSubmitting}
              maxLength={100}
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
              value={formData.description}
              onChange={(e) =>
                handleInputChange("description", e.target.value)
              }
              error={validationErrors.description}
              disabled={isSubmitting}
              rows={4}
              maxLength={2000}
            />
            {validationErrors.description && (
              <p className="mt-1 text-sm text-red-400" role="alert">
                {validationErrors.description}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="type" className="label">
              {t("reports:typeField")} *
            </label>
            <Select
              id="type"
              name="type"
              value={formData.type}
              onChange={(e) =>
                handleInputChange("type", e.target.value)
              }
              options={INCIDENT_TYPES.map(({ value }) => ({
                value,
                label: t(`reports:types.${value}`, { defaultValue: value }),
              }))}
              placeholder={t("reports:selectType")}
              error={validationErrors.type}
              disabled={isSubmitting}
            />
            {validationErrors.type && (
              <p className="mt-1 text-sm text-red-400" role="alert">
                {validationErrors.type}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="location" className="label">
              {t("reports:locationField")} *
            </label>
            <Input
              id="location"
              type="text"
              value={formData.location}
              onChange={(e) =>
                handleInputChange("location", e.target.value)
              }
              error={validationErrors.location}
              disabled={isSubmitting}
              maxLength={200}
            />
            {validationErrors.location && (
              <p className="mt-1 text-sm text-red-400" role="alert">
                {validationErrors.location}
              </p>
            )}
          </div>

          <div className="space-y-3">
            <label className="label">{t("reports:existingPhotos")}</label>

            {retainedImageIds.length === 0 ? (
              <p className="text-sm text-cloud-grey">
                {t("reports:noExistingPhotos")}
              </p>
            ) : (
              <div className="flex flex-wrap gap-3">
                {retainedImageIds.map((imageId, index) => (
                  <div
                    key={imageId}
                    className="relative w-24 flex flex-col gap-1"
                  >
                    <div className="relative w-24 h-24 rounded-lg overflow-hidden border border-rain-mist/30 bg-storm-navy/50">
                      {imageUrlsById[imageId] ? (
                        <img
                          src={imageUrlsById[imageId]}
                          alt={t("reports:existingPhotoAlt", { index: index + 1 })}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-cloud-grey text-center p-2">
                          {t("common:state.notAvailable")}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          handleRemoveExistingImage(imageId)
                        }
                        disabled={isSubmitting}
                        className="absolute top-1 right-1 rounded-full bg-storm-navy/85 text-white p-1 hover:bg-red-500 transition-colors"
                        aria-label={t("reports:removeExistingPhoto", { index: index + 1 })}
                      >
                        <span aria-hidden="true">×</span>
                      </button>
                    </div>

                    <span className="text-xs text-cloud-grey text-center">
                      {t("reports:existingPhotoLabel", { index: index + 1 })}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {imageError && (
              <Alert type="warning" title={t("reports:photoPreviewWarning")}>
                {imageError}
              </Alert>
            )}
          </div>

          <div>
            <label className="label">
              {t("reports:addNewPhotos")}
            </label>

            <FileUpload
              files={newImages}
              onChange={handleNewImagesChange}
              maxFiles={Math.max(0, 5 - retainedImageIds.length)}
              disabled={isSubmitting}
            />

            <p className="mt-2 text-xs text-cloud-grey">
              {t("reports:totalPhotos", {
                count: retainedImageIds.length + newImages.length,
                max: 5,
              })}
            </p>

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
              {t("common:actions.cancel")}
            </Button>

            <Button
              type="submit"
              variant="primary"
              disabled={isSubmitting}
              className="flex-1"
            >
              {isSubmitting ? t("common:actions.loading") : t("common:actions.save")}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};

export default EditReport;
