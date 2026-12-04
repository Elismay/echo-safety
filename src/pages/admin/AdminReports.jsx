import { useMemo, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Search,
  Eye,
  Trash2,
  ShieldCheck,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  X,
} from "lucide-react";

import { useIncidents } from "../../context/incidentsContext";
import { useAuth } from "../../hooks/useAuth";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import Pagination from "../../components/common/Pagination";
import AnimatedNumber from "../../components/common/AnimatedNumber";
import { useTranslation } from "react-i18next";
import { formatLocalizedDateTime, formatLocalizedNumber } from "../../utils/localeFormat";

const ITEMS_PER_PAGE = 8;

const STATUSES = ["Pending", "Verified", "Processing", "Resolved", "Rejected"];
const SEVERITIES = ["Low", "Moderate", "High", "Critical"];

const STATUS_STYLES = {
  Pending: "bg-amber-400/10 text-amber-200 border-amber-300/35 shadow-[0_0_10px_rgba(245,158,11,0.12)]",
  Verified: "bg-sky-400/10 text-sky-200 border-sky-300/35 shadow-[0_0_10px_rgba(56,189,248,0.14)]",
  Processing: "bg-indigo-400/10 text-indigo-200 border-indigo-300/35 shadow-[0_0_10px_rgba(99,102,241,0.14)]",
  Resolved: "bg-emerald-400/10 text-emerald-200 border-emerald-300/35 shadow-[0_0_10px_rgba(34,197,94,0.12)]",
  Rejected: "bg-red-400/10 text-red-200 border-red-300/35 shadow-[0_0_10px_rgba(239,68,68,0.12)]",
};

function AdminReports() {
  const { t, i18n } = useTranslation(["admin", "reports", "common"]);
  const formatDate = (date) =>
    formatLocalizedDateTime(date, i18n.language, { dateStyle: "medium" }) ?? "—";
  const formatNumber = (value) => formatLocalizedNumber(value, i18n.language);
  const { incidents = [], isLoading, updateStatus, classifySeverity, remove } =
    useIncidents();
  const { user } = useAuth();
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();
  const [searchParams] = useSearchParams();
  const targetIncidentId = searchParams.get("incidentId");

  const [search, setSearch] = useState(
    () => location.state?.reportListState?.search ?? "",
  );
  const [statusFilter, setStatusFilter] = useState(
    () => location.state?.reportListState?.statusFilter ?? "All",
  );
  const [typeFilter, setTypeFilter] = useState(
    () => location.state?.reportListState?.typeFilter ?? "All",
  );
  const [currentPage, setCurrentPage] = useState(
    () => location.state?.reportListState?.currentPage ?? 1,
  );

  const [rejectionTarget, setRejectionTarget] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const targetIncidentMissing =
    targetIncidentId &&
    !isLoading &&
    !incidents.some((incident) => String(incident.id) === targetIncidentId);
  const displayedError =
    error ||
    (targetIncidentMissing ? t("admin:reportUnavailable") : "");

  const types = useMemo(
    () => [
      ...new Set(incidents.map((incident) => incident.type).filter(Boolean)),
    ],
    [incidents],
  );

  const filteredIncidents = useMemo(() => {
    const query = search.trim().toLowerCase();

    return incidents.filter((incident) => {
      if (targetIncidentId) {
        return String(incident.id) === targetIncidentId;
      }

      const matchesSearch =
        !query ||
        incident.title?.toLowerCase().includes(query) ||
        incident.location?.toLowerCase().includes(query) ||
        incident.reporterName?.toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === "All" || incident.status === statusFilter;

      const matchesType = typeFilter === "All" || incident.type === typeFilter;

      return matchesSearch && matchesStatus && matchesType;
    });
  }, [incidents, search, statusFilter, targetIncidentId, typeFilter]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredIncidents.length / ITEMS_PER_PAGE),
  );

  const safePage = targetIncidentId ? 1 : Math.min(currentPage, totalPages);

  const paginatedIncidents = filteredIncidents.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE,
  );

  const handleStatusChange = async (incident, nextStatus) => {
    if (nextStatus === incident.status) return;

    setError("");
    setSuccess("");

    if (nextStatus === "Rejected") {
      setRejectionTarget(incident);
      setRejectionReason("");
      return;
    }

    try {
      setBusyId(incident.id);

      await updateStatus(incident.id, nextStatus, user);
      setSuccess(t("admin:reportStatusChanged", {
        id: incident.id,
        status: t(`common:status.${nextStatus.toLowerCase()}`, { defaultValue: nextStatus }),
      }));
    } catch (err) {
      setError(err.message || t("admin:statusUpdateFailed"));
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (event) => {
    event.preventDefault();

    if (!rejectionReason.trim()) return;

    try {
      setBusyId(rejectionTarget.id);
      setError("");

      await updateStatus(
        rejectionTarget.id,
        "Rejected",
        user,
        rejectionReason.trim(),
      );

      setSuccess(t("admin:reportRejected", { id: rejectionTarget.id }));
      setRejectionTarget(null);
      setRejectionReason("");
    } catch (err) {
      setError(err.message || t("admin:rejectFailed"));
    } finally {
      setBusyId(null);
    }
  };

  const handleSeverityChange = async (incident, severity) => {
    if (severity === incident.severity) return;

    setBusyId(incident.id);
    setError("");
    setSuccess("");

    try {
      await classifySeverity(incident.id, severity, user);
      setSuccess(t("admin:reportSeverityChanged", {
        id: incident.id,
        severity: t(`common:severity.${severity.toLowerCase()}`),
      }));
    } catch (err) {
      setError(err.message || t("admin:severityUpdateFailed"));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || busyId !== null) return;

    if (!SEVERITIES.includes(deleteTarget.severity)) {
      setError(t("admin:classifyBeforeDelete"));
      return;
    }

    setBusyId(deleteTarget.id);
    setError("");

    try {
      const deleted = await remove(deleteTarget.id, user);

      if (!deleted) {
        setError(t("admin:deleteFailed"));
        return;
      }

      setDeleteTarget(null);
      setSuccess(t("admin:reportDeleted", { id: formatNumber(deleteTarget.id) }));
    } catch (err) {
      setError(err.message || t("admin:deleteFailed"));
    } finally {
      setBusyId(null);
    }
  };

  const animation = shouldReduceMotion
    ? {}
    : {
        initial: { opacity: 0, y: 12 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.3, ease: "easeOut" },
      };

  return (
    <motion.div {...animation} className="space-y-6 p-4 md:p-6">
      {/* Header */}
      <div className="relative overflow-hidden rounded-[24px] border border-rain-mist/20 bg-[#18344C]/78 p-5 backdrop-blur-2xl shadow-[0_18px_50px_rgba(6,20,35,0.18)] sm:p-6">
        <div className="absolute inset-y-0 left-0 w-1 bg-rain-mist/70" />
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-rain-mist/20 bg-rain-blue/20">
            <ShieldCheck className="h-6 w-6 text-rain-mist dashboard-icon-glow" />
          </div>

          <div>
            <p className="text-xs font-medium text-rain-mist">{t("admin:reportOperations")}</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-fog-silver">
              {t("admin:manageReports")}
            </h1>
            <p className="text-sm text-cloud-grey">
              {t("admin:reportsDescription")}
            </p>
          </div>
        </div>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          {
            label: t("admin:totalReports"),
            value: incidents.length,
            icon: AlertCircle,
          },
          {
            label: t("common:status.pending"),
            value: incidents.filter((item) => item.status === "Pending").length,
            icon: Clock,
          },
          {
            label: t("common:status.resolved"),
            value: incidents.filter((item) => item.status === "Resolved")
              .length,
            icon: CheckCircle2,
          },
          {
            label: t("common:status.rejected"),
            value: incidents.filter((item) => item.status === "Rejected")
              .length,
            icon: XCircle,
          },
        ].map((stat) => {
          const Icon = stat.icon;

          return (
            <motion.div
              key={stat.label}
              whileHover={shouldReduceMotion ? undefined : { y: -3 }}
              transition={{ duration: 0.2 }}
              className="min-h-[112px] rounded-[20px] border border-rain-mist/15 bg-[#1A3349]/78 p-4 backdrop-blur-2xl shadow-[0_14px_36px_rgba(6,20,35,0.14)]"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm text-cloud-grey">{stat.label}</p>
                <Icon className="h-5 w-5 text-rain-mist dashboard-icon-glow" />
              </div>

              <p className="mt-2 text-2xl font-bold text-fog-silver">
                <AnimatedNumber value={stat.value} locale={i18n.language} />
              </p>
            </motion.div>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-[20px] border border-rain-mist/15 bg-[#163047]/78 p-4 backdrop-blur-2xl lg:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cloud-grey" />

          <input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setCurrentPage(1);
            }}
            placeholder={t("admin:searchReports")}
            className="w-full rounded-lg border border-rain-mist/20 bg-storm-navy py-2.5 pl-10 pr-4 text-sm text-fog-silver outline-none transition focus:border-rain-mist"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(event) => {
            setStatusFilter(event.target.value);
            setCurrentPage(1);
          }}
          className="rounded-lg border border-rain-mist/20 bg-storm-navy px-3 py-2.5 text-sm text-fog-silver outline-none transition focus:border-rain-mist"
        >
          <option value="All">{t("reports:allStatuses")}</option>
          {STATUSES.map((status) => (
            <option key={status} value={status}>
              {t(`common:status.${status.toLowerCase()}`, { defaultValue: status })}
            </option>
          ))}
        </select>

        <select
          value={typeFilter}
          onChange={(event) => {
            setTypeFilter(event.target.value);
            setCurrentPage(1);
          }}
          className="rounded-lg border border-rain-mist/20 bg-storm-navy px-3 py-2.5 text-sm text-fog-silver outline-none transition focus:border-rain-mist"
        >
          <option value="All">{t("reports:allTypes")}</option>
          {types.map((type) => (
            <option key={type} value={type}>
              {t(`reports:types.${type}`, { defaultValue: type })}
            </option>
          ))}
        </select>
      </div>

      {/* Error */}
      <AnimatePresence>
        {displayedError && (
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0, y: -8 }}
            className="flex items-center justify-between rounded-lg border border-red-400/20 bg-red-400/10 p-3 text-sm text-red-300"
          >
            <span>            {displayedError}</span>
            <button type="button" onClick={() => setError("")} aria-label={t("common:alerts.close")}>
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {success && (
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0, y: -8 }}
            className="flex items-center justify-between rounded-lg border border-rain-mist/25 bg-rain-blue/15 p-3 text-sm text-fog-silver"
            role="status"
          >
            <span>{success}</span>
            <button type="button" onClick={() => setSuccess("")} aria-label={t("common:alerts.close")}>
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Table */}
      <div className="overflow-hidden rounded-[22px] border border-rain-mist/15 bg-[#163047]/78 backdrop-blur-2xl shadow-[0_18px_50px_rgba(6,20,35,0.14)]">
        <div className="scroll-area overflow-x-auto">
          <table className="w-full min-w-[1040px] text-left">
            <thead className="border-b border-rain-mist/15 bg-rain-blue/10">
              <tr className="text-xs uppercase tracking-wider text-cloud-grey">
                <th className="px-5 py-4">{t("reports:publicReport")}</th>
                <th className="px-5 py-4">{t("reports:reporter")}</th>
                <th className="px-5 py-4">{t("reports:type")}</th>
                <th className="px-5 py-4">{t("common:actions.severity")}</th>
                <th className="px-5 py-4">{t("admin:date")}</th>
                <th className="px-5 py-4">{t("common:actions.status")}</th>
                <th className="px-5 py-4 text-right">{t("admin:actions")}</th>
              </tr>
            </thead>

            <tbody>
              <AnimatePresence mode="popLayout">
                {paginatedIncidents.map((incident) => (
                  <motion.tr
                    key={incident.id}
                    layout={!shouldReduceMotion}
                    initial={
                      shouldReduceMotion ? false : { opacity: 0, x: -10 }
                    }
                    animate={{ opacity: 1, x: 0 }}
                    exit={
                      shouldReduceMotion ? undefined : { opacity: 0, x: 30 }
                    }
                    transition={{ duration: 0.22 }}
                    className={`border-b border-rain-mist/10 transition-colors duration-200 hover:bg-rain-blue/10 ${
                      String(incident.id) === targetIncidentId
                        ? "bg-rain-mist/10 ring-1 ring-inset ring-rain-mist/40"
                        : ""
                    }`}
                  >
                    <td className="px-5 py-4">
                      <p className="max-w-[220px] truncate text-sm font-medium text-fog-silver">
                        {incident.title || t("reports:untitledIncident")}
                      </p>
                      <p className="mt-1 max-w-[220px] truncate text-xs text-cloud-grey">
                        {incident.location || t("reports:locationMissing")}
                      </p>
                    </td>

                    <td className="px-5 py-4 text-sm text-cloud-grey">
                      {incident.reporterName || t("common:state.unknown")}
                    </td>

                    <td className="px-5 py-4 text-sm capitalize text-cloud-grey">
                      {incident.type
                        ? t(`reports:types.${incident.type}`, { defaultValue: incident.type })
                        : "—"}
                    </td>

                    <td className="px-5 py-4">
                      <select
                        aria-label={t("admin:setSeverityFor", {
                          title: incident.title || t("admin:reportNumber", { id: incident.id }),
                        })}
                        value={
                          SEVERITIES.includes(incident.severity)
                            ? incident.severity
                            : ""
                        }
                        disabled={busyId === incident.id}
                        onChange={(event) =>
                          handleSeverityChange(incident, event.target.value)
                        }
                        className="rounded-lg border border-rain-mist/20 bg-storm-navy px-2.5 py-1.5 text-xs text-fog-silver outline-none transition focus:border-rain-mist disabled:cursor-wait disabled:opacity-50"
                      >
                        <option value="" disabled>
                          {t("common:severity.unclassified")}
                        </option>
                        {SEVERITIES.map((severity) => (
                          <option
                            key={severity}
                            value={severity}
                            className="bg-storm-navy text-fog-silver"
                          >
                            {t(`common:severity.${severity.toLowerCase()}`)}
                          </option>
                        ))}
                      </select>
                      {!SEVERITIES.includes(incident.severity) && (
                        <p className="mt-1 text-[11px] text-amber-200">
                          {t("admin:classifyBeforeDelete")}
                        </p>
                      )}
                    </td>

                    <td className="px-5 py-4 text-sm text-cloud-grey">
                      {formatDate(incident.createdAt)}
                    </td>

                    <td className="px-5 py-4">
                      <select
                        value={incident.status}
                        disabled={busyId === incident.id}
                        onChange={(event) =>
                          handleStatusChange(incident, event.target.value)
                        }
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium outline-none transition duration-200 disabled:cursor-wait disabled:opacity-50 ${
                          STATUS_STYLES[incident.status] ||
                          STATUS_STYLES.Pending
                        }`}
                      >
                        {STATUSES.map((status) => (
                          <option
                            key={status}
                            value={status}
                            className="bg-storm-navy text-fog-silver"
                          >
                            {t(`common:status.${status.toLowerCase()}`, { defaultValue: status })}
                          </option>
                        ))}
                      </select>
                      {String(incident.status).toLowerCase() === "rejected" && (
                        <p className="mt-2 max-w-[240px] whitespace-normal break-words text-xs text-red-200">
                          {t("admin:rejectionReason")}:{" "}
                          {incident.rejectionReason || t("admin:noReasonRecorded")}
                        </p>
                      )}
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          to={`/reports/${incident.id}`}
                          state={{
                            from: {
                              pathname: location.pathname,
                              search: location.search,
                              hash: location.hash,
                            },
                            reportListState: {
                              search,
                              statusFilter,
                              typeFilter,
                              currentPage,
                            },
                          }}
                          title={t("common:actions.viewDetails")}
                          className="rounded-lg border border-rain-mist/20 p-2 text-rain-mist transition-colors hover:bg-rain-blue/20"
                        >
                          <Eye className="h-4 w-4" />
                        </Link>

                        <motion.button
                          type="button"
                          onClick={() => setDeleteTarget(incident)}
                          disabled={
                            busyId === incident.id ||
                            !SEVERITIES.includes(incident.severity)
                          }
                          whileHover={
                            shouldReduceMotion ? undefined : { scale: 1.08 }
                          }
                          whileTap={
                            shouldReduceMotion ? undefined : { scale: 0.94 }
                          }
                          title={
                            SEVERITIES.includes(incident.severity)
                              ? t("admin:deleteReport")
                              : t("admin:classifyBeforeDelete")
                          }
                          aria-label={
                            SEVERITIES.includes(incident.severity)
                              ? t("admin:deleteReportNumber", { id: incident.id })
                              : t("admin:classifyReportNumber", { id: incident.id })
                          }
                          className="rounded-lg border border-red-400/20 p-2 text-red-300 transition-colors hover:bg-red-400/10 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </motion.button>
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </AnimatePresence>
            </tbody>
          </table>
        </div>
        {/* Empty state */}
        {paginatedIncidents.length === 0 && (
          <div className="px-5 py-14 text-center">
            <AlertCircle className="mx-auto h-8 w-8 text-cloud-grey" />
            <p className="mt-3 font-medium text-fog-silver">{t("admin:noReports")}</p>
            <p className="mt-1 text-sm text-cloud-grey">
              {t("admin:changeSearchFilters")}
            </p>
          </div>
        )}
        {/* Pagination */}
        {filteredIncidents.length > 0 && (
          <div className="flex items-center justify-between border-t border-rain-mist/15 px-5 py-4">
            <p className="text-xs text-cloud-grey">
              {t("admin:showingResults", {
                start: formatNumber((safePage - 1) * ITEMS_PER_PAGE + 1),
                end: formatNumber(Math.min(safePage * ITEMS_PER_PAGE, filteredIncidents.length)),
                total: formatNumber(filteredIncidents.length),
              })}
            </p>
            <Pagination
              currentPage={safePage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
              aria-label={t("common:actions.pagination")}
            />
          </div>
        )}
      </div>

      {/* Reject modal */}
      <AnimatePresence>
        {rejectionTarget && (
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                setRejectionTarget(null);
              }
            }}
          >
            <motion.form
              onSubmit={handleReject}
              initial={
                shouldReduceMotion ? false : { opacity: 0, y: 20, scale: 0.97 }
              }
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={
                shouldReduceMotion
                  ? undefined
                  : { opacity: 0, y: 12, scale: 0.98 }
              }
              transition={{ duration: 0.2 }}
              className="w-full max-w-md rounded-2xl border border-rain-mist/20 bg-storm-navy p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-fog-silver">
                  {t("admin:rejectReport")}
                </h2>

                <button
                  type="button"
                  onClick={() => setRejectionTarget(null)}
                  className="text-cloud-grey transition hover:text-fog-silver"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <p className="mt-2 text-sm text-cloud-grey">
                {t("admin:rejectPrompt", { title: rejectionTarget.title })}
              </p>

              <textarea
                value={rejectionReason}
                onChange={(event) => setRejectionReason(event.target.value)}
                required
                rows={4}
                placeholder={t("admin:rejectionPlaceholder")}
                className="mt-4 w-full resize-none rounded-lg border border-rain-mist/20 bg-[#20364D] p-3 text-sm text-fog-silver outline-none transition focus:border-rain-mist"
              />

              <div className="mt-5 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setRejectionTarget(null)}
                  className="rounded-lg border border-rain-mist/20 px-4 py-2 text-sm text-cloud-grey transition hover:bg-rain-blue/10"
                >
                  {t("common:actions.cancel")}
                </button>

                <button
                  type="submit"
                  disabled={
                    !rejectionReason.trim() || busyId === rejectionTarget.id
                  }
                  className="rounded-lg bg-red-500/90 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busyId === rejectionTarget.id
                    ? t("admin:rejecting")
                    : t("admin:confirmRejection")}
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title={t("admin:deleteTitle")}
        message={
          deleteTarget
            ? t("admin:confirmDeleteDescription", { title: deleteTarget.title })
            : ""
        }
        confirmText={t("admin:deletePermanently")}
        cancelText={t("common:actions.cancel")}
        variant="danger"
        isLoading={Boolean(deleteTarget && busyId === deleteTarget.id)}
      />
    </motion.div>
  );
}

export default AdminReports;
