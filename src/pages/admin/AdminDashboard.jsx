
import { useEffect, useMemo, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  motion,
  animate,
  useMotionValue,
  useTransform,
  useReducedMotion,
} from "framer-motion";

import {
  Users,
  UserRoundCheck,
  UserPlus,
  FileText,
  Clock3,
  BadgeCheck,
  LoaderCircle,
  CheckCircle2,
  XCircle,
  ArrowUpRight,
  MapPinned,
  Settings,
  CalendarDays,
  MapPin,
  RefreshCw,
  AlertTriangle,
  ShieldCheck,
} from "lucide-react";

import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";

import { useIncidents } from "../../context/incidentsContext";
import { useAuth } from "../../hooks/useAuth";

// --------------------------------------------------
// Configuration
// --------------------------------------------------

const INCIDENT_STATUSES = [
  {
    key: "pending",
    label: "Pending",
    color: "#F59E0B",
    icon: Clock3,
    iconStyle: "bg-amber-500/15 text-amber-300",
  },
  {
    key: "verified",
    label: "Verified",
    color: "#38BDF8",
    icon: BadgeCheck,
    iconStyle: "bg-sky-500/15 text-sky-300",
  },
  {
    key: "processing",
    label: "Processing",
    color: "#2563EB",
    icon: LoaderCircle,
    iconStyle: "bg-blue-500/15 text-blue-300",
  },
  {
    key: "resolved",
    label: "Resolved",
    color: "#14B8A6",
    icon: CheckCircle2,
    iconStyle: "bg-teal-500/15 text-teal-300",
  },
  {
    key: "rejected",
    label: "Rejected",
    color: "#EF4444",
    icon: XCircle,
    iconStyle: "bg-red-500/15 text-red-300",
  },
];

const INCIDENT_TYPES = [
  "flood",
  "snowfall",
  "landslide",
  "wildfire",
  "blocked-road",
  "infrastructure",
  "other",
];

const CARD_VARIANTS = {
  hidden: {
    opacity: 0,
    y: 18,
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.4,
      ease: "easeOut",
    },
  },
};

const GRID_VARIANTS = {
  hidden: {
    opacity: 0,
  },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.07,
    },
  },
};

// --------------------------------------------------
// Helpers
// --------------------------------------------------

const normalizeStatus = (status) =>
  String(status ?? "Pending")
    .trim()
    .toLowerCase();

const formatLabel = (value) => {
  if (!value) return "Unknown";

  return String(value)
    .replace(/[-_]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const formatDate = (value) => {
  if (!value) return "Unknown date";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unknown date";
  }

  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

const getTimestamp = (value) => {
  const timestamp = new Date(value ?? 0).getTime();

  return Number.isNaN(timestamp) ? 0 : timestamp;
};

const getStatusStyle = (status) => {
  const normalized = normalizeStatus(status);

  const styles = {
    pending: "bg-amber-500/15 text-amber-200 border-amber-400/40 shadow-[0_0_12px_rgba(245,158,11,0.12)]",
    verified: "bg-sky-500/15 text-sky-200 border-sky-300/40 shadow-[0_0_12px_rgba(56,189,248,0.14)]",
    processing: "bg-blue-500/15 text-blue-200 border-blue-300/40 shadow-[0_0_12px_rgba(59,130,246,0.14)]",
    resolved: "bg-teal-500/15 text-teal-200 border-teal-300/40 shadow-[0_0_12px_rgba(20,184,166,0.12)]",
    rejected: "bg-red-500/15 text-red-200 border-red-300/40 shadow-[0_0_12px_rgba(239,68,68,0.12)]",
  };

  return (
    styles[normalized] ?? "bg-slate-500/15 text-slate-300 border-slate-500/25"
  );
};

// --------------------------------------------------
// Animated Counter
// --------------------------------------------------

const AnimatedCounter = ({ value }) => {
  const shouldReduceMotion = useReducedMotion();

  const count = useMotionValue(shouldReduceMotion ? value : 0);

  const roundedCount = useTransform(count, (latest) =>
    Math.round(latest).toLocaleString(),
  );

  useEffect(() => {
    if (shouldReduceMotion) {
      count.set(value);
      return;
    }

    const controls = animate(count, value, {
      duration: 0.9,
      ease: "easeOut",
    });

    return () => controls.stop();
  }, [count, value, shouldReduceMotion]);

  return <motion.span>{roundedCount}</motion.span>;
};

// --------------------------------------------------
// Statistics Card
// --------------------------------------------------

const StatCard = ({ title, value, description, icon: Icon, iconStyle }) => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.div
      variants={CARD_VARIANTS}
      whileHover={
        shouldReduceMotion
          ? undefined
          : {
              y: -4,
              transition: { duration: 0.2 },
            }
      }
      className="relative min-h-[150px] overflow-hidden rounded-[20px] border border-rain-mist/20 bg-[#1B334A]/80 backdrop-blur-2xl p-5 shadow-[0_18px_45px_rgba(6,20,35,0.18)]"
    >
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-rain-mist/70 via-rain-mist/10 to-transparent" />
      <div className="flex h-full items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-medium tracking-wide text-cloud-grey">{title}</p>

          <h2 className="mt-4 text-[38px] font-semibold leading-none tracking-[-0.04em] text-fog-silver tabular-nums drop-shadow-[0_0_14px_rgba(169,197,216,0.22)]">
            <AnimatedCounter value={value} />
          </h2>

          <p className="mt-3 text-xs leading-5 text-cloud-grey/90">{description}</p>
        </div>

        <div className={`shrink-0 rounded-2xl border border-rain-mist/20 p-3 shadow-[inset_0_0_18px_rgba(169,197,216,0.06)] ${iconStyle}`}>
          <Icon className="dashboard-icon-glow" size={22} strokeWidth={1.7} />
        </div>
      </div>

      <div className="absolute -bottom-10 -right-10 w-28 h-28 rounded-full bg-rain-blue/10 blur-2xl pointer-events-none" />
    </motion.div>
  );
};

// --------------------------------------------------
// Chart Card
// --------------------------------------------------

const ChartCard = ({ title, subtitle, children }) => (
  <motion.section
    variants={CARD_VARIANTS}
    className="relative overflow-hidden rounded-[22px] border border-rain-mist/20 bg-[#163047]/82 backdrop-blur-2xl p-5 shadow-[0_18px_50px_rgba(6,20,35,0.16)] min-w-0"
  >
    <div className="absolute inset-x-0 top-0 h-px bg-rain-mist/35" />
    <div className="mb-4 flex items-end justify-between gap-4">
      <div>
        <h2 className="text-[15px] font-semibold text-fog-silver">{title}</h2>

        <p className="mt-1 text-xs text-cloud-grey">{subtitle}</p>
      </div>
    </div>

    {children}
  </motion.section>
);

// --------------------------------------------------
// Empty Chart State
// --------------------------------------------------

const EmptyChart = ({ message }) => (
  <div className="h-[280px] flex flex-col items-center justify-center gap-3 text-center">
    <div className="rounded-full bg-rain-blue/15 p-4">
      <FileText className="w-7 h-7 text-rain-mist dashboard-icon-glow" />
    </div>

    <p className="text-sm text-cloud-grey">{message}</p>
  </div>
);

// --------------------------------------------------
// Recent Reports
// --------------------------------------------------

const RecentReports = ({ reports, users }) => {
  const usersById = useMemo(
    () => new Map(users.map((user) => [String(user.id), user])),
    [users],
  );

  const getReporterName = (incident) => {
    if (incident.reporterName && incident.reporterName !== "Anonymous") {
      return incident.reporterName;
    }

    const reporter = usersById.get(String(incident.reporterId));

    return reporter?.name ?? incident.reporterName ?? "Anonymous";
  };

  return (
    <motion.section
      variants={CARD_VARIANTS}
      className="relative overflow-hidden rounded-[22px] border border-rain-mist/20 bg-[#163047]/82 backdrop-blur-2xl p-5 shadow-[0_18px_50px_rgba(6,20,35,0.16)] min-w-0"
    >
      <div className="absolute inset-x-0 top-0 h-px bg-rain-mist/35" />
      <div className="flex items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="text-base font-semibold text-fog-silver">
            Recent Reports
          </h2>

          <p className="mt-1 text-xs text-cloud-grey">
            Latest five reported incidents
          </p>
        </div>

        <FileText className="w-5 h-5 text-rain-mist dashboard-icon-glow" />
      </div>

      {reports.length === 0 ? (
        <EmptyChart message="No incident reports available yet." />
      ) : (
        <div className="space-y-3">
          {reports.map((incident) => (
            <Link
              key={incident.id}
              to={`/reports/${incident.id}`}
              state={{ from: { pathname: "/admin" } }}
              className="group flex items-center justify-between gap-3 rounded-2xl border border-rain-mist/15 bg-[#0F2A40]/55 p-3.5 hover:bg-rain-blue/25 hover:border-rain-mist/40 transition-colors"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-medium text-fog-silver truncate group-hover:text-rain-mist transition-colors">
                    {incident.title ?? "Untitled Incident"}
                  </h3>

                  <span className="text-[10px] text-cloud-grey font-mono">
                    #{incident.id}
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-cloud-grey">
                  <span className="flex items-center gap-1">
                    <FileText size={12} />
                    {formatLabel(incident.type)}
                  </span>

                  <span className="flex items-center gap-1">
                    <Users size={12} />
                    {getReporterName(incident)}
                  </span>

                  <span className="flex items-center gap-1">
                    <MapPin size={12} />
                    <span className="truncate max-w-[150px]">
                      {incident.location ?? "Unknown location"}
                    </span>
                  </span>

                  <span className="flex items-center gap-1">
                    <CalendarDays size={12} />
                    {formatDate(incident.createdAt)}
                  </span>
                </div>
              </div>

              <div className="flex flex-col items-end gap-2 shrink-0">
                <span
                  className={`px-2 py-1 rounded-full border text-[10px] font-semibold ${getStatusStyle(
                    incident.status,
                  )}`}
                >
                  {formatLabel(incident.status ?? "Pending")}
                </span>

                <ArrowUpRight
                  size={16}
                  className="text-cloud-grey group-hover:text-rain-mist transition-colors"
                />
              </div>
            </Link>
          ))}
        </div>
      )}
    </motion.section>
  );
};

// --------------------------------------------------
// Quick Access
// --------------------------------------------------

const QuickAccess = () => {
  const quickLinks = [
    {
      title: "Manage Reports",
      description: "Review incidents and manage their status.",
      path: "/admin/reports",
      icon: FileText,
    },
    {
      title: "Public Reports",
      description: "Browse all publicly visible incident reports.",
      path: "/reports",
      icon: Users,
    },
    {
      title: "Map Overview",
      description: "Explore incidents on the platform map.",
      path: "/map",
      icon: MapPinned,
    },
    {
      title: "Settings",
      description: "Access application settings.",
      path: "/settings",
      icon: Settings,
    },
  ];

  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.section
      variants={CARD_VARIANTS}
      className="relative overflow-hidden rounded-[22px] border border-rain-mist/20 bg-[#163047]/82 backdrop-blur-2xl p-5 shadow-[0_18px_50px_rgba(6,20,35,0.16)]"
    >
      <div className="absolute inset-x-0 top-0 h-px bg-rain-mist/35" />
      <div className="mb-5">
        <h2 className="text-base font-semibold text-fog-silver">
          Quick Access
        </h2>

        <p className="mt-1 text-xs text-cloud-grey">
          Navigate to important platform sections
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {quickLinks.map((item) => {
          const Icon = item.icon;

          return (
            <motion.div
              key={item.path}
              whileHover={shouldReduceMotion ? undefined : { y: -3 }}
            >
              <Link
                to={item.path}
                className="flex min-h-[92px] items-center gap-3 rounded-2xl border border-rain-mist/15 bg-[#0F2A40]/55 p-4 hover:bg-rain-blue/25 hover:border-rain-mist/40 transition-colors h-full"
              >
                <div className="rounded-xl bg-rain-blue/20 p-3 text-rain-mist">
                  <Icon size={21} />
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold text-fog-silver">
                    {item.title}
                  </h3>

                  <p className="mt-1 text-xs text-cloud-grey leading-relaxed">
                    {item.description}
                  </p>
                </div>

                <ArrowUpRight size={16} className="shrink-0 text-cloud-grey" />
              </Link>
            </motion.div>
          );
        })}
      </div>
    </motion.section>
  );
};

// --------------------------------------------------
// Admin Dashboard
// --------------------------------------------------

const AdminDashboard = () => {
  const {
    incidents,
    isLoading: incidentsLoading,
    error: incidentsError,
    refresh,
  } = useIncidents();

  const {
    user,
    users,
    isUsersLoading,
    refreshUsers,
  } = useAuth();

  const safeIncidents = useMemo(
    () => (Array.isArray(incidents) ? incidents : []),
    [incidents],
  );

  const safeUsers = useMemo(
    () => (Array.isArray(users) ? users : []),
    [users],
  );

  // Calculate all dashboard statistics.
  const statistics = useMemo(() => {
    const normalUsers = safeUsers.filter((item) => item.role === "user");

    const statusCounts = INCIDENT_STATUSES.reduce((counts, status) => {
      counts[status.key] = 0;
      return counts;
    }, {});

    safeIncidents.forEach((incident) => {
      const status = normalizeStatus(incident.status);

      if (Object.prototype.hasOwnProperty.call(statusCounts, status)) {
        statusCounts[status] += 1;
      }
    });

    return {
      totalUsers: normalUsers.length,

      pendingVolunteers: normalUsers.filter(
        (item) => item.volunteerStatus === "pending",
      ).length,

      approvedVolunteers: normalUsers.filter(
        (item) => item.volunteerStatus === "approved",
      ).length,

      totalIncidents: safeIncidents.length,

      ...statusCounts,
    };
  }, [safeUsers, safeIncidents]);

  // Prepare Pie Chart data.
  const statusChartData = useMemo(
    () =>
      INCIDENT_STATUSES.map((status) => ({
        name: status.label,
        value: statistics[status.key],
        color: status.color,
      })),
    [statistics],
  );

  // Prepare Bar Chart data.
  const typeChartData = useMemo(() => {
    const counts = new Map(INCIDENT_TYPES.map((type) => [type, 0]));

    safeIncidents.forEach((incident) => {
      if (!incident.type) return;

      const type = String(incident.type).trim().toLowerCase();

      counts.set(type, (counts.get(type) ?? 0) + 1);
    });

    return Array.from(counts.entries()).map(([type, count]) => ({
      type: formatLabel(type),
      count,
    }));
  }, [safeIncidents]);

  // Prepare latest five reports.
  const recentReports = useMemo(
    () =>
      [...safeIncidents]
        .sort((a, b) => getTimestamp(b.createdAt) - getTimestamp(a.createdAt))
        .slice(0, 5),
    [safeIncidents],
  );

  const statCards = [
    {
      title: "Total Users",
      value: statistics.totalUsers,
      description: "Regular user accounts",
      icon: Users,
      iconStyle: "bg-sky-500/15 text-sky-300",
    },
    {
      title: "Pending Volunteers",
      value: statistics.pendingVolunteers,
      description: "Applications awaiting review",
      icon: UserPlus,
      iconStyle: "bg-amber-500/15 text-amber-300",
    },
    {
      title: "Approved Volunteers",
      value: statistics.approvedVolunteers,
      description: "Approved volunteer accounts",
      icon: UserRoundCheck,
      iconStyle: "bg-teal-500/15 text-teal-300",
    },
    {
      title: "Total Incidents",
      value: statistics.totalIncidents,
      description: "All submitted reports",
      icon: FileText,
      iconStyle: "bg-rain-blue/20 text-rain-mist",
    },
    {
      title: "Pending",
      value: statistics.pending,
      description: "Awaiting Admin review",
      icon: Clock3,
      iconStyle: "bg-amber-500/15 text-amber-300",
    },
    {
      title: "Verified",
      value: statistics.verified,
      description: "Verified incidents",
      icon: BadgeCheck,
      iconStyle: "bg-sky-500/15 text-sky-300",
    },
    {
      title: "Processing",
      value: statistics.processing,
      description: "Currently being handled",
      icon: LoaderCircle,
      iconStyle: "bg-blue-500/15 text-blue-300",
    },
    {
      title: "Resolved",
      value: statistics.resolved,
      description: "Successfully resolved",
      icon: CheckCircle2,
      iconStyle: "bg-teal-500/15 text-teal-300",
    },
    {
      title: "Rejected",
      value: statistics.rejected,
      description: "Rejected incident reports",
      icon: XCircle,
      iconStyle: "bg-red-500/15 text-red-300",
    },
  ];

  // Refresh shared Context data.
  const handleRetry = useCallback(async () => {
    try {
      await Promise.all([refreshUsers(), refresh()]);
    } catch {
      // Errors are handled by their respective contexts.
    }
  }, [refreshUsers, refresh]);

  const shouldReduceMotion = useReducedMotion();

  const isPageLoading = incidentsLoading || isUsersLoading;
  const pageError = incidentsError;

  if (isPageLoading) {
    return (
      <div className="space-y-6">
        <div className="h-28 rounded-2xl bg-rain-blue/10 animate-pulse" />

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 9 }).map((_, index) => (
            <div
              key={index}
              className="h-36 rounded-2xl bg-rain-blue/10 animate-pulse"
            />
          ))}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <div className="h-80 rounded-2xl bg-rain-blue/10 animate-pulse" />
          <div className="h-80 rounded-2xl bg-rain-blue/10 animate-pulse" />
        </div>
      </div>
    );
  }

  if (pageError) {
    return (
      <div className="rounded-2xl border border-red-400/25 bg-red-500/5 p-8 text-center">
        <AlertTriangle className="w-10 h-10 text-red-300 mx-auto mb-4" />

        <h2 className="text-lg font-semibold text-fog-silver">
          Unable to Load Admin Dashboard
        </h2>

        <p className="mt-2 text-sm text-cloud-grey">{pageError}</p>

        <button
          type="button"
          onClick={handleRetry}
          disabled={isUsersLoading || incidentsLoading}
          className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-rain-blue px-5 py-2.5 text-sm font-medium text-white hover:bg-rain-blue/80 disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={
              isUsersLoading || incidentsLoading ? "animate-spin" : ""
            }
          />
          Try Again
        </button>
      </div>
    );
  }

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: shouldReduceMotion ? 0 : 0.4 }}
      className="space-y-7"
    >
      {/* Dashboard Header */}
      <header className="relative overflow-hidden rounded-[24px] border border-rain-mist/25 bg-[#1A354D]/78 backdrop-blur-2xl p-6 sm:p-8 shadow-[0_24px_60px_rgba(6,20,35,0.22)]">
        <div className="absolute inset-y-0 left-0 w-1 bg-rain-mist/70" />
        <div className="relative z-10">
          <div className="flex items-center gap-2 text-rain-mist text-xs font-semibold">
            <ShieldCheck size={16} />
            Administration center
          </div>

          <h1 className="mt-3 text-2xl sm:text-3xl font-bold text-fog-silver">
            Welcome back, {user?.name ?? "Administrator"}
          </h1>

          <p className="mt-2 max-w-2xl text-sm text-cloud-grey leading-relaxed">
            Monitor emergency reports, volunteer applications, and platform
            activity from one place.
          </p>

          <div className="mt-5 flex items-center gap-2 text-xs text-rain-mist">
            <CalendarDays size={15} />
            {new Date().toLocaleDateString("en-US", {
              weekday: "long",
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </div>
        </div>

        <div className="absolute right-8 top-7 hidden h-20 w-32 border-r border-t border-rain-mist/15 lg:block" />
      </header>

      {/* Statistics */}
      <section>
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-fog-silver">
              Platform Overview
            </h2>

            <p className="mt-1 text-xs text-cloud-grey">
              Current platform statistics
            </p>
          </div>

          <span className="text-xs text-rain-mist">
            <span className="inline-block w-2 h-2 rounded-full bg-rain-mist mr-2 shadow-[0_0_12px_rgba(169,197,216,0.55)]" />
            Current context
          </span>
        </div>

        <motion.div
          variants={GRID_VARIANTS}
          initial={shouldReduceMotion ? false : "hidden"}
          animate="visible"
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4"
        >
          {statCards.map((card) => (
            <StatCard key={card.title} {...card} />
          ))}
        </motion.div>
      </section>

      {/* Charts */}
      <section>
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-fog-silver">
            Incident Analytics
          </h2>

          <p className="mt-1 text-xs text-cloud-grey">
            Distribution of reports across statuses and incident types
          </p>
        </div>

        <motion.div
          variants={GRID_VARIANTS}
          initial={shouldReduceMotion ? false : "hidden"}
          animate="visible"
          className="grid grid-cols-1 xl:grid-cols-[0.85fr_1.15fr] gap-5"
        >
          {/* Pie Chart */}
          <ChartCard
            title="Incident Status Distribution"
            subtitle="Number of incidents grouped by current status"
          >
            {statistics.totalIncidents === 0 ? (
              <EmptyChart message="No incidents available for status analysis." />
            ) : (
              <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusChartData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={65}
                      outerRadius={100}
                      paddingAngle={3}
                      stroke="none"
                    >
                      {statusChartData.map((entry) => (
                        <Cell
                          key={entry.name}
                          fill={entry.color}
                          style={{ filter: `drop-shadow(0 0 6px ${entry.color}55)` }}
                        />
                      ))}
                    </Pie>

                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#182B40",
                        border: "1px solid #405D78",
                        borderRadius: "12px",
                        color: "#EAF4FA",
                      }}
                      itemStyle={{ color: "#EAF4FA" }}
                    />

                    <Legend
                      verticalAlign="bottom"
                      height={38}
                      wrapperStyle={{
                        color: "#C1D0DA",
                        fontSize: "12px",
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </ChartCard>

          {/* Bar Chart */}
          <ChartCard
            title="Incident Types"
            subtitle="Number of reports for each incident category"
          >
            {statistics.totalIncidents === 0 ? (
              <EmptyChart message="No incidents available for type analysis." />
            ) : (
              <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={typeChartData}
                    margin={{
                      top: 10,
                      right: 10,
                      left: -15,
                      bottom: 35,
                    }}
                  >
                    <CartesianGrid
                      stroke="#405D78"
                      strokeDasharray="3 3"
                      vertical={false}
                    />

                    <XAxis
                      dataKey="type"
                      tick={{
                        fill: "#C1D0DA",
                        fontSize: 11,
                      }}
                      angle={-20}
                      textAnchor="end"
                      interval={0}
                      height={65}
                      axisLine={{ stroke: "#405D78" }}
                      tickLine={false}
                    />

                    <YAxis
                      allowDecimals={false}
                      tick={{
                        fill: "#C1D0DA",
                        fontSize: 11,
                      }}
                      axisLine={false}
                      tickLine={false}
                    />

                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#182B40",
                        border: "1px solid #405D78",
                        borderRadius: "12px",
                        color: "#EAF4FA",
                      }}
                      cursor={{ fill: "rgba(169,197,216,0.08)" }}
                    />

                    <Bar
                      dataKey="count"
                      name="Reports"
                      fill="#69B9E8"
                      radius={[7, 7, 0, 0]}
                      maxBarSize={48}
                      style={{ filter: "drop-shadow(0 0 8px rgba(105,185,232,0.28))" }}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </ChartCard>
        </motion.div>
      </section>

      {/* Recent Reports + Quick Access */}
      <section className="grid grid-cols-1 xl:grid-cols-[1.15fr_0.85fr] gap-5">
        <RecentReports reports={recentReports} users={safeUsers} />

        <QuickAccess />
      </section>

      <p className="text-center text-[11px] text-cloud-grey/70">
        Echo Safety Administration · Data reflects the current application
        storage.
      </p>
    </motion.div>
  );
};

export default AdminDashboard;
