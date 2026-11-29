
import { useState, useMemo, useEffect } from "react";
import { useIncidents } from "../../context/incidentsContext";
import Spinner from "../../components/common/Spinner";
import Alert from "../../components/common/Alert";
import Card from "../../components/common/Card";
import Badge from "../../components/common/Badge";
import Pagination from "../../components/common/Pagination";
import EmptyState from "../../components/common/EmptyState";
import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { formatLocalizedDateTime } from "../../utils/localeFormat";

const typeColors = {
  flood: { bg: "bg-blue-500" },
  snowfall: { bg: "bg-indigo-500" },
  landslide: { bg: "bg-amber-500" },
  wildfire: { bg: "bg-red-500" },
  "blocked-road": { bg: "bg-orange-500" },
  infrastructure: { bg: "bg-purple-500" },
  other: { bg: "bg-slate-500" },
};

const statusConfig = {
  Pending: { ring: "ring-amber-400", bg: "bg-amber-500/20", label: "Pending" },
  Verified: { ring: "ring-sky-400", bg: "bg-sky-500/20", label: "Verified" },
  Processing: {
    ring: "ring-blue-400",
    bg: "bg-blue-500/20",
    label: "Processing",
  },
  Resolved: { ring: "ring-cyan-400", bg: "bg-cyan-500/20", label: "Resolved" },
  Rejected: { ring: "ring-red-400", bg: "bg-red-500/20", label: "Rejected" },
};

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

function CalendarIcon({ className }) {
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
        d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2-2v12a2 2 0 002 2z"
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

      <div className="glass-surface rounded-xl border border-rain-mist/30 p-4">
        <div className="flex flex-col sm:flex-row gap-4 mb-6">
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

          <div className="flex gap-2 sm:flex-row flex-col">
            <div className="flex-1">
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

            <div className="flex-1">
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
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {paginatedIncidents.map((incident) => (
                <Card
                  key={incident.id}
                  className="flex flex-col h-full !bg-[#182B40]/95 !border-[#A9C5D8]/30 backdrop-blur-2xl"
                >
                  {incident.images &&
                  incident.images.length > 0 &&
                  imageUrls[incident.images[0]] ? (
                    <div className="relative h-40 mb-3 rounded-t-xl overflow-hidden">
                      <img
                        src={imageUrls[incident.images[0]]}
                        alt={incident.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="relative h-40 mb-3 rounded-t-xl flex items-center justify-center bg-rain-blue/20">
                      <div className="w-12 h-12 rounded-full bg-rain-blue/30 flex items-center justify-center">
                        <span className="text-2xl">📷</span>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-col flex-1 p-4">
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <Badge
                        variant={incident.status?.toLowerCase() ?? "pending"}
                        className="shrink-0"
                      >
                        {t(`common:status.${String(incident.status ?? "pending").toLowerCase()}`, {
                          defaultValue: incident.status,
                        })}
                      </Badge>

                      <span className="text-xs text-cloud-grey font-mono">
                        #{incident.id}
                      </span>
                    </div>

                    <h3 className="text-lg font-semibold text-fog-silver mb-2 line-clamp-2">
                      {incident.title ?? t("reports:untitledIncident")}
                    </h3>

                    <div className="flex items-center gap-2 mb-2">
                      <span
                        className={`w-3 h-3 rounded-full ${
                          typeColors[incident.type]?.bg ?? "bg-gray-500"
                        }`}
                        aria-label={`${t("reports:type")}: ${t(`reports:types.${incident.type}`, {
                          defaultValue: incident.type,
                        })}`}
                      />

                      <span className="text-sm text-cloud-grey capitalize">
                        {incident.type
                          ? t(`reports:types.${incident.type}`, {
                              defaultValue: incident.type,
                            })
                          : t("common:state.unknown")}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 mb-2">
                      <span
                        className={`w-2 h-2 rounded-full ring-2 ring-offset-1 ring-offset-storm-navy ${
                          statusConfig[incident.status]?.ring ?? "ring-gray-400"
                        } ${
                          statusConfig[incident.status]?.bg ?? "bg-gray-500/20"
                        }`}
                        aria-hidden="true"
                      />

                      <span className="text-sm text-cloud-grey">
                        {t(`common:status.${String(incident.status ?? "pending").toLowerCase()}`, {
                          defaultValue: incident.status,
                        })}
                      </span>
                    </div>

                    <div className="mb-2">
                      <span className="inline-flex items-center rounded-full border border-rain-mist/25 bg-rain-blue/10 px-2.5 py-1 text-xs font-medium text-fog-silver">
                        {t("reports:severityLabel", {
                          severity: getSeverityLabel(incident.severity, t),
                        })}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-sm text-cloud-grey mb-2">
                      <LocationIcon className="w-4 h-4 flex-shrink-0" />
                      <span className="truncate">
                        {incident.location ?? t("reports:locationMissing")}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-sm text-cloud-grey mt-auto pt-2 border-t border-rain-mist/30">
                      <CalendarIcon className="w-4 h-4 flex-shrink-0" />
                      <span className="font-mono text-fog-silver">
                        {formatLocalizedDateTime(
                          incident.createdAt,
                          i18n.language,
                          { dateStyle: "medium" },
                        ) ?? t("common:actions.unknownDate")}
                      </span>
                    </div>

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
                      className="btn btn-secondary w-full mt-3 text-center"
                    >
                      {t("common:actions.viewDetails")}
                    </Link>
                  </div>
                </Card>
              ))}
            </div>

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
