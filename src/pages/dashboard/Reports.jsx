
import { useState, useMemo, useEffect } from "react";
import { useIncidents } from "../../context/incidentsContext";
import Spinner from "../../components/common/Spinner";
import Alert from "../../components/common/Alert";
import Badge from "../../components/common/Badge";
import {
  DEFAULT_INCIDENT_ICON,
  INCIDENT_TYPE_ICONS,
  SEVERITY_COLORS,
} from "../../components/map/mapConstants";
import Pagination from "../../components/common/Pagination";
import EmptyState from "../../components/common/EmptyState";
import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { formatLocalizedDateTime } from "../../utils/localeFormat";

const ITEMS_PER_PAGE = 8;
const SEVERITY_LEVELS = ["Low", "Moderate", "High", "Critical"];

const getSeverityLabel = (severity, t) =>
  SEVERITY_LEVELS.includes(severity)
    ? t(`common:severity.${severity.toLowerCase()}`)
    : t("common:severity.unclassified");

function LocationIcon({ className }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
      />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
      />
    </svg>
  );
}

const Reports = () => {
  const location = useLocation();
  const { t, i18n } = useTranslation(["reports", "common"]);
  const { incidents, isLoading, error, refresh, getImageURLs } = useIncidents();

  const [searchQuery, setSearchQuery] = useState(
    () => location.state?.reportListState?.searchQuery ?? "",
  );
  const [typeFilter, setTypeFilter] = useState(
    () => location.state?.reportListState?.typeFilter ?? "all",
  );
  const [statusFilter, setStatusFilter] = useState(
    () => location.state?.reportListState?.statusFilter ?? "all",
  );
  const [currentPage, setCurrentPage] = useState(
    () => location.state?.reportListState?.currentPage ?? 1,
  );

  const [imageUrlState, setImageUrlState] = useState({
    batchKey: "",
    urls: {},
  });

  const uniqueImageIds = useMemo(() => {
    return Array.from(
      new Set(
        incidents.flatMap((incident) =>
          Array.isArray(incident.images) ? incident.images : []
        )
      )
    );
  }, [incidents]);

  const imageBatchKey = JSON.stringify(uniqueImageIds);

  useEffect(() => {
    let cancelled = false;
    let newlyCreatedUrls = [];

    if (uniqueImageIds.length === 0) {
      return () => {
        cancelled = true;
      };
    }

    const loadImages = async () => {
      try {
        const urls = await getImageURLs(uniqueImageIds);

        const createdUrls = urls
          .map(({ url }) => url)
          .filter((url) => typeof url === "string" && url.length > 0);

        if (cancelled) {
          createdUrls.forEach((url) => URL.revokeObjectURL(url));
          return;
        }

        newlyCreatedUrls = createdUrls;

        const urlMap = {};

        urls.forEach(({ id, url }) => {
          if (url) {
            urlMap[id] = url;
          }
        });

        setImageUrlState({
          batchKey: imageBatchKey,
          urls: urlMap,
        });
      } catch (err) {
        if (!cancelled) {
          setImageUrlState({
            batchKey: imageBatchKey,
            urls: {},
          });

          console.warn("Failed to load some images:", err);
        }
      }
    };

    loadImages();

    return () => {
      cancelled = true;
      newlyCreatedUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [imageBatchKey, getImageURLs,uniqueImageIds]);

  const imageUrls =
    imageUrlState.batchKey === imageBatchKey
      ? imageUrlState.urls
      : {};

  const uniqueTypes = useMemo(() => {
    const types = new Set();

    incidents.forEach((incident) => {
      if (incident.type) types.add(incident.type);
    });

    return Array.from(types).sort();
  }, [incidents]);

  const uniqueStatuses = useMemo(() => {
    const statuses = new Set();

    incidents.forEach((incident) => {
      if (incident.status) statuses.add(incident.status);
    });

    return Array.from(statuses).sort();
  }, [incidents]);

const filteredIncidents = useMemo(() => {
  return incidents.filter((incident) => {
    if (incident.status === "Rejected") return false;

    const searchMatch =
      searchQuery === "" ||
      incident.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      incident.location?.toLowerCase().includes(searchQuery.toLowerCase());

    const typeMatch =
      typeFilter === "all" || incident.type === typeFilter;

    const statusMatch =
      statusFilter === "all" || incident.status === statusFilter;

    return searchMatch && typeMatch && statusMatch;
  });
}, [incidents, searchQuery, typeFilter, statusFilter]);

  const totalPages = Math.ceil(filteredIncidents.length / ITEMS_PER_PAGE);

  const paginatedIncidents = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredIncidents.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredIncidents, currentPage]);

  const handlePageChange = (page) => {
    setCurrentPage(page);
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-fog-silver">
              {t("reports:title")}
            </h1>
            <p className="mt-1 text-cloud-grey">
              {t("reports:subtitle")}
            </p>
          </div>
        </header>

        <div className="glass-surface rounded-xl border border-rain-mist/30 h-[600px] flex items-center justify-center">
          <Spinner size="lg" label={t("common:actions.loading")} />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-fog-silver">
              {t("reports:title")}
            </h1>
            <p className="mt-1 text-cloud-grey">
              {t("reports:subtitle")}
            </p>
          </div>
        </header>

        <div className="glass-surface rounded-xl border border-rain-mist/30 h-[600px] flex items-center justify-center p-4">
          <Alert type="error" title={t("common:actions.error")}>
            {error}
            <button
              type="button"
              onClick={refresh}
              className="mt-4 text-sm text-rain-mist hover:underline"
            >
              {t("common:actions.retry")}
            </button>
          </Alert>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-fog-silver">
            {t("reports:title")}
          </h1>
          <p className="mt-1 text-cloud-grey">
            {t("reports:subtitle")}
          </p>
        </div>
      </header>

      <div className="reports-panel glass-surface rounded-xl border border-rain-mist/30 p-3 sm:p-4">
        <div className="reports-filters mb-4 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:gap-4">
          <div className="flex-1">
            <label htmlFor="search" className="label">
              {t("common:actions.search")}
            </label>

            <input
              id="search"
              type="text"
              placeholder={t("reports:searchPlaceholder")}
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="input mt-1"
            />
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:gap-2">
            <div className="min-w-0 flex-1">
              <label htmlFor="typeFilter" className="label">
                {t("reports:type")}
              </label>

              <select
                id="typeFilter"
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="input mt-1"
              >
                <option value="all">{t("reports:allTypes")}</option>

                {uniqueTypes.map((type) => (
                  <option key={type} value={type}>
                    {t(`reports:types.${type}`, { defaultValue: type })}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-0 flex-1">
              <label htmlFor="statusFilter" className="label">
                {t("reports:status")}
              </label>

              <select
                id="statusFilter"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="input mt-1"
              >
                <option value="all">{t("reports:allStatuses")}</option>

                {uniqueStatuses.map((status) => (
                  <option key={status} value={status}>
                    {t(`common:status.${status.toLowerCase()}`, { defaultValue: status })}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {filteredIncidents.length > 0 ? (
          <>
            <ul className="report-list">
              {paginatedIncidents.map((incident) => {
                const severityColor =
                  SEVERITY_COLORS[incident.severity] ??
                  SEVERITY_COLORS["Not Classified"];
                const statusKey = String(incident.status ?? "pending").toLowerCase();
                const typeLabel = incident.type
                  ? t(`reports:types.${incident.type}`, { defaultValue: incident.type })
                  : t("common:state.unknown");
                const TypeIcon =
                  INCIDENT_TYPE_ICONS[incident.type] ?? DEFAULT_INCIDENT_ICON;
                const imageUrl = incident.images?.length
                  ? imageUrls[incident.images[0]]
                  : null;

                return (
                  <li key={incident.id}>
                    <Link
                      to={`/reports/${incident.id}`}
                      state={{
                        from: {
                          pathname: location.pathname,
                          search: location.search,
                          hash: location.hash,
                        },
                        reportListState: {
                          searchQuery,
                          typeFilter,
                          statusFilter,
                          currentPage,
                        },
                      }}
                      className="report-row"
                      style={{ "--severity": severityColor }}
                    >
                      <div className="report-row-body">
                        <h3 className="report-row-title">
                          {incident.title ?? t("reports:untitledIncident")}
                        </h3>
                        <p className="report-row-place">
                          <LocationIcon className="h-4 w-4 shrink-0" />
                          <span className="truncate">
                            {incident.location ?? t("reports:locationMissing")}
                          </span>
                        </p>
                        <p className="report-row-meta">
                          <span className="report-row-severity">
                            {getSeverityLabel(incident.severity, t)}
                          </span>
                          <span>{typeLabel}</span>
                          <Badge variant={statusKey}>
                            {t(`common:status.${statusKey}`, {
                              defaultValue: incident.status,
                            })}
                          </Badge>
                          <span>
                            {formatLocalizedDateTime(
                              incident.createdAt,
                              i18n.language,
                              { dateStyle: "medium" },
                            ) ?? t("common:actions.unknownDate")}
                          </span>
                        </p>
                      </div>

                      <div className="report-row-thumb">
                        {imageUrl ? (
                          <img src={imageUrl} alt="" loading="lazy" />
                        ) : (
                          <TypeIcon size={26} aria-hidden="true" />
                        )}
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>

            {totalPages > 1 && (
              <div className="mt-6 flex justify-center">
                <Pagination
                  currentPage={currentPage}
                  totalPages={totalPages}
                  onPageChange={handlePageChange}
                  aria-label={t("common:actions.pagination")}
                />
              </div>
            )}
          </>
        ) : (
          <EmptyState
            message={
              searchQuery || typeFilter !== "all" || statusFilter !== "all"
                ? t("reports:noFilteredIncidents")
                : t("reports:noIncidents")
            }
          />
        )}
      </div>
    </div>
  );
};

export default Reports;
