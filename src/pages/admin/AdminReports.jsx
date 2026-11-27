import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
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
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";

import { useIncidents } from "../../context/incidentsContext";
import { useAuth } from "../../hooks/useAuth";

const ITEMS_PER_PAGE = 8;

const STATUSES = ["Pending", "Verified", "Processing", "Resolved", "Rejected"];

const STATUS_STYLES = {
  Pending: "bg-sky-400/10 text-sky-300 border-sky-400/20",
  Verified: "bg-blue-400/10 text-blue-300 border-blue-400/20",
  Processing: "bg-indigo-400/10 text-indigo-300 border-indigo-400/20",
  Resolved: "bg-emerald-400/10 text-emerald-300 border-emerald-400/20",
  Rejected: "bg-slate-400/10 text-slate-300 border-slate-400/20",
};

const formatDate = (date) => {
  if (!date) return "—";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return "—";

  return parsedDate.toLocaleDateString();
};

function AdminReports() {
  const { incidents = [], updateStatus, remove } = useIncidents();
  const { user } = useAuth();
  const shouldReduceMotion = useReducedMotion();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [typeFilter, setTypeFilter] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);

  const [rejectionTarget, setRejectionTarget] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");

  const types = useMemo(
    () => [
      ...new Set(incidents.map((incident) => incident.type).filter(Boolean)),
    ],
    [incidents],
  );

  const filteredIncidents = useMemo(() => {
    const query = search.trim().toLowerCase();

    return incidents.filter((incident) => {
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
  }, [incidents, search, statusFilter, typeFilter]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredIncidents.length / ITEMS_PER_PAGE),
  );

  const safePage = Math.min(currentPage, totalPages);

  const paginatedIncidents = filteredIncidents.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE,
  );

  const handleStatusChange = async (incident, nextStatus) => {
    if (nextStatus === incident.status) return;

    setError("");

    if (nextStatus === "Rejected") {
      setRejectionTarget(incident);
      setRejectionReason("");
      return;
    }

    try {
      setBusyId(incident.id);

      await updateStatus(incident.id, nextStatus, user);
    } catch (err) {
      setError(err.message || "Unable to update report status.");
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

      setRejectionTarget(null);
      setRejectionReason("");
    } catch (err) {
      setError(err.message || "Unable to reject this report.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || busyId !== null) return;

    setBusyId(deleteTarget.id);
    setError("");

    try {
      const deleted = await remove(deleteTarget.id, user);

      if (!deleted) {
        setError("Report could not be deleted. Please try again.");
        return;
      }

      setDeleteTarget(null);
    } catch {
      setError("An error occurred while deleting the report.");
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
      <div>
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rain-blue/20">
            <ShieldCheck className="h-6 w-6 text-rain-mist" />
          </div>

          <div>
            <h1 className="text-2xl font-bold text-fog-silver">
              Manage Reports
            </h1>
            <p className="text-sm text-cloud-grey">
              Review and manage all submitted incident reports.
            </p>
          </div>
        </div>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          {
            label: "Total Reports",
            value: incidents.length,
            icon: AlertCircle,
          },
          {
            label: "Pending",
            value: incidents.filter((item) => item.status === "Pending").length,
            icon: Clock,
          },
          {
            label: "Resolved",
            value: incidents.filter((item) => item.status === "Resolved")
              .length,
            icon: CheckCircle2,
          },
          {
            label: "Rejected",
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
              className="rounded-xl border border-rain-mist/15 bg-storm-navy/60 p-4"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm text-cloud-grey">{stat.label}</p>
                <Icon className="h-5 w-5 text-rain-mist" />
              </div>

              <p className="mt-2 text-2xl font-bold text-fog-silver">
                {stat.value}
              </p>
            </motion.div>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-rain-mist/15 bg-storm-navy/60 p-4 lg:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cloud-grey" />

          <input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search by title, location or reporter..."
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
          <option value="All">All statuses</option>
          {STATUSES.map((status) => (
            <option key={status} value={status}>
              {status}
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
          <option value="All">All types</option>
          {types.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
      </div>

      {/* Error */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0, y: -8 }}
            className="flex items-center justify-between rounded-lg border border-red-400/20 bg-red-400/10 p-3 text-sm text-red-300"
          >
            <span>{error}</span>
            <button onClick={() => setError("")} aria-label="Dismiss error">
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-rain-mist/15 bg-storm-navy/60">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left">
            <thead className="border-b border-rain-mist/15 bg-rain-blue/10">
              <tr className="text-xs uppercase tracking-wider text-cloud-grey">
                <th className="px-5 py-4">Report</th>
                <th className="px-5 py-4">Reporter</th>
                <th className="px-5 py-4">Type</th>
                <th className="px-5 py-4">Date</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4 text-right">Actions</th>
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
                    className="border-b border-rain-mist/10 transition-colors duration-200 hover:bg-rain-blue/10"
                  >
                    <td className="px-5 py-4">
                      <p className="max-w-[220px] truncate text-sm font-medium text-fog-silver">
                        {incident.title || "Untitled report"}
                      </p>
                      <p className="mt-1 max-w-[220px] truncate text-xs text-cloud-grey">
                        {incident.location || "Location not provided"}
                      </p>
                    </td>

                    <td className="px-5 py-4 text-sm text-cloud-grey">
                      {incident.reporterName || "Unknown"}
                    </td>

                    <td className="px-5 py-4 text-sm capitalize text-cloud-grey">
                      {incident.type || "—"}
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
                            {status}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          to={`/reports/${incident.id}`}
                          title="View details"
                          className="rounded-lg border border-rain-mist/20 p-2 text-rain-mist transition-colors hover:bg-rain-blue/20"
                        >
                          <Eye className="h-4 w-4" />
                        </Link>

                        <motion.button
                          type="button"
                          onClick={() => setDeleteTarget(incident)}
                          disabled={busyId === incident.id}
                          whileHover={
                            shouldReduceMotion ? undefined : { scale: 1.08 }
                          }
                          whileTap={
                            shouldReduceMotion ? undefined : { scale: 0.94 }
                          }
                          title="Delete report"
                          className="rounded-lg border border-red-400/20 p-2 text-red-300 transition-colors hover:bg-red-400/10 disabled:opacity-50"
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
            <p className="mt-3 font-medium text-fog-silver">No reports found</p>
            <p className="mt-1 text-sm text-cloud-grey">
              Try changing your search or filters.
            </p>
          </div>
        )}
        {/* Pagination */}
        {filteredIncidents.length > 0 && (
          <div className="flex items-center justify-between border-t border-rain-mist/15 px-5 py-4">
            <p className="text-xs text-cloud-grey">
              Showing {(safePage - 1) * ITEMS_PER_PAGE + 1}
              {" - "}
              {Math.min(safePage * ITEMS_PER_PAGE, filteredIncidents.length)}
              {" of "}
              {filteredIncidents.length}
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage === 1}
                onClick={() => setCurrentPage(safePage - 1)}
                className="rounded-lg border border-rain-mist/20 p-2 text-fog-silver transition hover:bg-rain-blue/20 disabled:cursor-not-allowed disabled:opacity-30"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <span className="text-sm text-fog-silver">
                {safePage} / {totalPages}
              </span>

              <button
                type="button"
                disabled={safePage === totalPages}
                onClick={() => setCurrentPage(safePage + 1)}
                className="rounded-lg border border-rain-mist/20 p-2 text-fog-silver transition hover:bg-rain-blue/20 disabled:cursor-not-allowed disabled:opacity-30"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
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
                  Reject report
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
                Provide a reason for rejecting "{rejectionTarget.title}".
              </p>

              <textarea
                value={rejectionReason}
                onChange={(event) => setRejectionReason(event.target.value)}
                required
                rows={4}
                placeholder="Write the rejection reason..."
                className="mt-4 w-full resize-none rounded-lg border border-rain-mist/20 bg-[#20364D] p-3 text-sm text-fog-silver outline-none transition focus:border-rain-mist"
              />

              <div className="mt-5 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setRejectionTarget(null)}
                  className="rounded-lg border border-rain-mist/20 px-4 py-2 text-sm text-cloud-grey transition hover:bg-rain-blue/10"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={
                    !rejectionReason.trim() || busyId === rejectionTarget.id
                  }
                  className="rounded-lg bg-red-500/90 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busyId === rejectionTarget.id
                    ? "Rejecting..."
                    : "Confirm rejection"}
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Delete confirmation */}
      <AnimatePresence>
        {deleteTarget && (
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={
                shouldReduceMotion ? false : { opacity: 0, y: 20, scale: 0.97 }
              }
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={
                shouldReduceMotion
                  ? undefined
                  : { opacity: 0, y: 12, scale: 0.98 }
              }
              className="w-full max-w-md rounded-2xl border border-rain-mist/20 bg-storm-navy p-6 shadow-2xl"
            >
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-red-400/10 p-3">
                  <Trash2 className="h-5 w-5 text-red-300" />
                </div>

                <h2 className="text-lg font-semibold text-fog-silver">
                  Delete report?
                </h2>
              </div>

              <p className="mt-4 text-sm leading-6 text-cloud-grey">
                Are you sure you want to permanently delete{" "}
                <span className="font-medium text-fog-silver">
                  "{deleteTarget.title}"
                </span>
                ? This action cannot be undone.
              </p>

              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="rounded-lg border border-rain-mist/20 px-4 py-2 text-sm text-cloud-grey transition hover:bg-rain-blue/10"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={busyId === deleteTarget.id}
                  className="rounded-lg bg-red-500/90 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busyId === deleteTarget.id
                    ? "Deleting..."
                    : "Delete permanently"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export default AdminReports;
