import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { useLocation, useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { useAuth } from "../../hooks/useAuth";
import { useIncidents } from "../../context/incidentsContext";
import { useNotifications } from "../../context/notificationsContext";
import { useVolunteers } from "../../context/volunteersContext";
import { resolveVolunteerStatus } from "../../utils/volunteerApplicationViewState";
import Spinner from "../../components/common/Spinner";
import Alert from "../../components/common/Alert";
import AnimatedNumber from "../../components/common/AnimatedNumber";
import Card from "../../components/common/Card";
import ChartViewport from "../../components/common/ChartViewport";
import Badge from "../../components/common/Badge";
import Button from "../../components/common/Button";
import Input from "../../components/common/Input";
import {
  BadgeCheck,
  Bell,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileCheck2,
  FileText,
  HeartHandshake,
  MapPin,
  Mail,
  MoveUpRight,
} from "lucide-react";
import {
  isIncidentReportNotification,
  getNotificationNavigationPath,
  getNotificationPresentation,
  getNotificationSeverity,
  getSeverityStyles,
} from "../../utils/notificationPresentation";
import {
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  FunnelChart,
  Funnel,
  LabelList,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { useTranslation } from "react-i18next";
import {
  DEFAULT_INCIDENT_ICON,
  INCIDENT_TYPE_ICONS,
} from "../../components/map/mapConstants";

const statusConfig = {
  Pending: { label: "Pending", color: "#38bdf8" },
  Verified: { label: "Verified", color: "#0ea5e9" },
  Processing: { label: "Processing", color: "#2563eb" },
  Resolved: { label: "Resolved", color: "#06b6d4" },
  Rejected: { label: "Rejected", color: "#475569" },
};

const typeColors = {
  flood: "bg-sky-500",
  snowfall: "bg-blue-500",
  landslide: "bg-indigo-500",
  wildfire: "bg-cyan-600",
  "blocked-road": "bg-sky-700",
  infrastructure: "bg-indigo-600",
  other: "bg-slate-500",
};

const PROFILE_INCIDENT_TYPES = Object.keys(typeColors);
const PROFILE_PIPELINE_STATUSES = ["Pending", "Processing", "Verified", "Resolved"];
const PROFILE_PIPELINE_COLORS = {
  total: "#326b8b",
  Pending: "#287da2",
  Processing: "#315f9a",
  Verified: "#216f91",
  Resolved: "#1d6675",
};

const SAVE_SUCCESS_TIMEOUT_MS = 3000;

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload || !payload.length) {
    return null;
  }

  return (
    <div className="min-w-36 rounded-xl border border-cyan-100/35 bg-[#081a2b]/95 p-3 text-sm shadow-[0_12px_30px_rgba(0,0,0,0.42),0_0_16px_rgba(34,211,238,0.18)] backdrop-blur-md">
      {label && (
        <p className="font-semibold text-fog-silver">{label}</p>
      )}

      <div className={label ? "mt-2 space-y-1.5" : "space-y-1.5"}>
        {payload.map((entry, index) => (
          <div
            key={`${entry.name}-${index}`}
            className="flex items-center justify-between gap-4"
          >
            <span className="flex min-w-0 items-center gap-2 text-cloud-grey">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-white/15"
                style={{
                  backgroundColor: entry.color ?? "#67e8f9",
                  boxShadow: `0 0 8px ${entry.color ?? "#67e8f9"}`,
                }}
              />
              <span className="truncate">{entry.name}</span>
            </span>
            <strong className="shrink-0 tabular-nums text-fog-silver">
              {entry.value}
            </strong>
          </div>
        ))}
      </div>
    </div>
  );
};

const ProfileOverview = () => {
  const { t, i18n } = useTranslation(["common", "volunteers", "notifications", "reports"]);
  const location = useLocation();
  const navigate = useNavigate();

  const {
    user,
    isAuthenticated,
    isLoading: authLoading,
    updateUser,
  } = useAuth();

  const {
    incidents,
    isLoading: incidentsLoading,
    error: incidentsError,
    getImageURLs,
    getById,
    refresh,
  } = useIncidents();
  const {
    notifications,
    unreadCount,
    isLoading: notificationsLoading,
    markRead,
  } = useNotifications();
  const {
    applications,
    offers,
    assignments,
  } = useVolunteers();

  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(user?.name ?? "");
  const [saveError, setSaveError] = useState(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [notificationActionError, setNotificationActionError] = useState("");
  const saveSuccessTimeoutRef = useRef(null);

  const [imageUrlState, setImageUrlState] = useState({
    batchKey: "",
    urls: {},
  });

  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() => {
    if (
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function"
    ) {
      return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    }

    return false;
  });

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }

    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    const handler = (event) => {
      setPrefersReducedMotion(event.matches);
    };

    mediaQuery.addEventListener("change", handler);

    return () => {
      mediaQuery.removeEventListener("change", handler);
    };
  }, []);

  const clearSaveSuccessTimeout = useCallback(() => {
    if (saveSuccessTimeoutRef.current !== null) {
      clearTimeout(saveSuccessTimeoutRef.current);
      saveSuccessTimeoutRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearSaveSuccessTimeout();
    };
  }, [clearSaveSuccessTimeout]);

  const userIncidents = useMemo(() => {
    if (!user) {
      return [];
    }

    return incidents.filter(
      (incident) => Number(incident.reporterId) === Number(user.id),
    );
  }, [incidents, user]);
  const latestVolunteerApplication = useMemo(
    () =>
      applications
        .filter((application) => Number(application.userId) === Number(user?.id))
        .sort(
          (a, b) =>
            new Date(b.submittedAt ?? 0).getTime() -
            new Date(a.submittedAt ?? 0).getTime(),
        )[0] ?? null,
    [applications, user?.id],
  );
  const volunteerStatus = resolveVolunteerStatus(
    user?.volunteerStatus,
    latestVolunteerApplication?.status,
  );
  const userOffers = useMemo(
    () => offers.filter((offer) => Number(offer.volunteerId) === Number(user?.id)),
    [offers, user?.id],
  );
  const userAssignments = useMemo(
    () =>
      assignments.filter(
        (assignment) => Number(assignment.volunteerId) === Number(user?.id),
      ),
    [assignments, user?.id],
  );
  const volunteerStats = useMemo(
    () => ({
      offers: userOffers.length,
      acceptedOffers: userOffers.filter((offer) => offer.status === "accepted").length,
      assignments: userAssignments.length,
      activeAssignments: userAssignments.filter((assignment) =>
        ["assigned", "accepted", "in_progress", "completion_pending", "needs_review"].includes(
          assignment.status,
        ),
      ).length,
      completedTasks: userAssignments.filter(
        (assignment) => assignment.status === "completed",
      ).length,
    }),
    [userOffers, userAssignments],
  );

  const uniqueImageIds = useMemo(() => {
    return Array.from(
      new Set(
        userIncidents.flatMap((incident) =>
          Array.isArray(incident.images) ? incident.images : []
        )
      )
    );
  }, [userIncidents]);

  const imageBatchKey = useMemo(
    () => JSON.stringify(uniqueImageIds),
    [uniqueImageIds]
  );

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
        const results = await getImageURLs(uniqueImageIds);
        const items = Array.isArray(results) ? results : [];

        const createdUrls = items
          .map((item) => item?.url)
          .filter((url) => typeof url === "string" && url.length > 0);

        if (cancelled) {
          createdUrls.forEach((url) => {
            URL.revokeObjectURL(url);
          });
          return;
        }

        newlyCreatedUrls = createdUrls;

        const urlMap = {};
        items.forEach((item) => {
          if (item?.id && typeof item?.url === "string" && item.url.length > 0) {
            urlMap[item.id] = item.url;
          }
        });

        setImageUrlState({
          batchKey: imageBatchKey,
          urls: urlMap,
        });
      } catch (err) {
        if (!cancelled) {
          console.warn("Failed to load profile images:", err);
          setImageUrlState({
            batchKey: imageBatchKey,
            urls: {},
          });
        }
      }
    };

    loadImages();

    return () => {
      cancelled = true;
      newlyCreatedUrls.forEach((url) => {
        URL.revokeObjectURL(url);
      });
    };
  }, [imageBatchKey, getImageURLs, uniqueImageIds]);

  const imageUrls =
    imageUrlState.batchKey === imageBatchKey ? imageUrlState.urls : {};

  const statusDistribution = useMemo(() => {
    const counts = {};

    userIncidents.forEach((incident) => {
      const status = incident.status ?? "Pending";

      counts[status] = (counts[status] || 0) + 1;
    });

    return Object.entries(counts).map(([status, count]) => ({
      name:
        t(`common:status.${String(status).toLowerCase().replaceAll(" ", "_")}`, {
          defaultValue: statusConfig[status]?.label ?? status,
        }),
      value: count,
      color: statusConfig[status]?.color ?? "#0ea5e9",
      status,
    }));
  }, [t, userIncidents]);

  const incidentTypeDistribution = useMemo(() => {
    const counts = new Map(PROFILE_INCIDENT_TYPES.map((type) => [type, 0]));

    userIncidents.forEach((incident) => {
      const type = String(incident.type ?? "other")
        .trim()
        .toLowerCase()
        .replace(/[\s_]+/g, "-");

      counts.set(type, (counts.get(type) ?? 0) + 1);
    });

    return Array.from(counts.entries()).map(([type, value]) => ({
      category: t(`reports:types.${type}`, { defaultValue: type }),
      value,
    }));
  }, [t, userIncidents]);

  const reportPipeline = useMemo(() => {
    const total = userIncidents.length;
    if (total === 0) {
      return [];
    }

    const counts = new Map(
      statusDistribution.map(({ status, value }) => [status.toLowerCase(), value])
    );
    const stages = [
      {
        name: t("common:profile.totalReports"),
        value: total,
        fill: PROFILE_PIPELINE_COLORS.total,
      },
      ...PROFILE_PIPELINE_STATUSES.filter(
        (status) => (counts.get(status.toLowerCase()) ?? 0) > 0
      ).map((status) => ({
        name: t(`common:status.${status.toLowerCase()}`),
        value: counts.get(status.toLowerCase()),
        fill: PROFILE_PIPELINE_COLORS[status],
      })),
    ];

    return stages.map((stage) => ({
      ...stage,
      percentage: Math.round((stage.value / total) * 100),
    }));
  }, [statusDistribution, t, userIncidents.length]);

  const rejectedCount =
    statusDistribution.find(({ status }) => status.toLowerCase() === "rejected")
      ?.value ?? 0;
  const activeCategoryCount = incidentTypeDistribution.filter(
    ({ value }) => value > 0
  ).length;

  const sortedReports = useMemo(() => {
    return [...userIncidents].sort(
      (a, b) => new Date(b.createdAt ?? 0) - new Date(a.createdAt ?? 0)
    );
  }, [userIncidents]);

  const trimmedUserName = (user?.name ?? "").trim();
  const initial = trimmedUserName
    ? trimmedUserName.charAt(0).toUpperCase()
    : "U";
  const joinedDate = user?.createdAt ? new Date(user.createdAt) : null;
  const formattedJoinedDate =
    joinedDate && !Number.isNaN(joinedDate.getTime())
      ? joinedDate.toLocaleDateString(i18n.resolvedLanguage, {
          month: "long",
          year: "numeric",
        })
      : null;

  const handleSaveProfile = useCallback(
    async (event) => {
      event.preventDefault();

      if (!user?.id) {
        setSaveError(t("common:profile.sessionUnavailable"));
        return;
      }

      setSaveError(null);
      setSaveSuccess(false);
      clearSaveSuccessTimeout();
      setIsSaving(true);

      const trimmedName = editName.trim();

      if (!trimmedName) {
        setSaveError(t("common:profile.nameRequired"));
        setIsSaving(false);
        return;
      }

      try {
        const result = await updateUser(user.id, {
          name: trimmedName,
        });

        if (result?.success) {
          setSaveSuccess(true);
          setIsEditing(false);

          saveSuccessTimeoutRef.current = setTimeout(() => {
            setSaveSuccess(false);
            saveSuccessTimeoutRef.current = null;
          }, SAVE_SUCCESS_TIMEOUT_MS);
        } else {
          setSaveError(result?.error ?? t("common:profile.saveFailed"));
        }
      } catch (err) {
        setSaveError(err?.message ?? t("common:profile.saveFailed"));
      } finally {
        setIsSaving(false);
      }
    },
    [clearSaveSuccessTimeout, editName, t, updateUser, user]
  );

  const handleStartEditing = useCallback(() => {
    setEditName(user?.name ?? "");
    setSaveError(null);
    setSaveSuccess(false);
    clearSaveSuccessTimeout();
    setIsEditing(true);
  }, [clearSaveSuccessTimeout, user?.name]);

  const handleCancelEdit = useCallback(() => {
    setEditName(user?.name ?? "");
    setSaveError(null);
    setIsEditing(false);
  }, [user?.name]);

  const handleOpenNotification = async (notification) => {
    setNotificationActionError("");
    try {
      if (!notification.isRead) {
        await markRead(notification.id);
      }

      if (notification.type === "report_deleted") {
        navigate(`/notifications?notificationId=${encodeURIComponent(notification.id)}`);
        return;
      }

      if (
        isIncidentReportNotification(notification) &&
        notification.incidentId != null
      ) {
        const numericId = Number(notification.incidentId);
        const incidentId = Number.isInteger(numericId)
          ? numericId
          : notification.incidentId;
        const incident = await getById(incidentId);
        if (!incident) {
          navigate(
            `/notifications?notificationId=${encodeURIComponent(notification.id)}`,
          );
          return;
        }
      }

      const notificationPath = getNotificationNavigationPath(notification, user);
      navigate(
        notificationPath ??
          `/notifications?notificationId=${encodeURIComponent(notification.id)}`,
      );
    } catch (err) {
      setNotificationActionError(
        err.message ?? t("common:profile.notificationOpenFailed"),
      );
    }
  };

  const getUserRoleLabel = useCallback(() => {
    if (!user) {
      return "";
    }

    if (user.role === "admin") return t("common:role.admin");

    return volunteerStatus === "approved"
      ? t("common:role.volunteer")
      : t("common:role.user");
  }, [t, user, volunteerStatus]);

  const getVolunteerStatusLabel = useCallback(() => {
    if (!user) {
      return t("volunteers:status.notApplied");
    }

    switch (volunteerStatus) {
      case "approved":
        return t("volunteers:status.approvedVolunteer");

      case "pending":
        return t("volunteers:status.applicationPending");

      case "rejected":
        return t("volunteers:status.applicationRejected");

      default:
        return t("volunteers:status.notApplied");
    }
  }, [t, user, volunteerStatus]);

  const getVolunteerStatusVariant = useCallback(() => {
    if (!user) {
      return "pending";
    }

    switch (volunteerStatus) {
      case "approved":
        return "resolved";

      case "pending":
        return "processing";

      case "rejected":
        return "rejected";

      default:
        return "pending";
    }
  }, [user, volunteerStatus]);

  const reportCount = sortedReports.length;

  const pendingCount = sortedReports.filter(
    (report) => report.status === "Pending"
  ).length;

  const resolvedCount = sortedReports.filter(
    (report) => report.status === "Resolved"
  ).length;

  if (authLoading || incidentsLoading) {
    return (
      <div className="space-y-6 max-w-4xl mx-auto">
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="animate-pulse space-y-2">
            <div className="h-8 w-48 bg-white/10 rounded" />
            <div className="h-4 w-64 bg-white/5 rounded" />
          </div>
        </header>

        <div className="glass-surface rounded-xl border border-rain-mist/30 h-[500px] flex items-center justify-center">
          <Spinner size="lg" label={t("common:profile.loadingProfile")} />
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <div className="space-y-6 max-w-4xl mx-auto">
        <header>
          <h1 className="text-2xl font-semibold text-fog-silver">{t("common:profile.title")}</h1>

          <p className="mt-1 text-cloud-grey">
            {t("common:profile.signInPrompt")}
          </p>
        </header>

        <Card className="glass-surface border border-rain-mist/30 p-8 text-center">
          <div className="w-20 h-20 rounded-full bg-rain-blue/20 flex items-center justify-center mx-auto mb-4">
            <svg
              className="w-10 h-10 text-cloud-grey"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
              />
            </svg>
          </div>

          <h2 className="text-lg font-medium text-fog-silver mb-2">
            {t("common:profile.notSignedIn")}
          </h2>

          <p className="text-cloud-grey mb-6">
            {t("common:profile.signInDescription")}
          </p>

          <Button variant="primary" onClick={() => navigate("/login")}>
            {t("common:auth.signIn")}
          </Button>
        </Card>
      </div>
    );
  }

  if (incidentsError) {
    return (
      <div className="space-y-6 max-w-4xl mx-auto">
        <header>
          <h1 className="text-2xl font-semibold text-fog-silver">{t("common:profile.title")}</h1>

          <p className="mt-1 text-cloud-grey">
            {t("common:profile.accountOverview")}
          </p>
        </header>

        <Card className="glass-surface border border-rain-mist/30 p-6">
          <Alert type="error" title={t("common:profile.loadReportsFailed")}>
            {typeof incidentsError === "string"
              ? incidentsError
              : t("common:profile.unexpectedReportError")}

            <Button variant="secondary" onClick={refresh} className="mt-3">
              {t("common:actions.retry")}
            </Button>
          </Alert>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-[1680px] flex-col gap-4">
      <div className="grid min-w-0 grid-cols-1 items-stretch gap-3 md:grid-cols-[minmax(0,1fr)_180px] xl:grid-cols-[minmax(0,1fr)_220px]">
      {/* Profile Header - Hero Section */}
      <header className="relative min-w-0 overflow-hidden rounded-2xl border border-rain-mist/25 bg-[#19354D]/80 shadow-[0_18px_42px_rgba(6,20,35,0.2)] backdrop-blur-2xl">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-rain-mist/70 via-sky-300/35 to-transparent" />
        <div className="absolute -right-20 -top-20 h-48 w-48 rounded-full bg-sky-300/8 blur-3xl" />
        <div className="relative p-4 sm:p-5">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="flex w-full min-w-0 flex-col items-center gap-4 sm:flex-row">
              <div className="relative flex-shrink-0">
                <div className="flex h-16 w-16 items-center justify-center rounded-full border border-rain-mist/55 bg-[#294762]/70 shadow-[0_0_24px_rgba(125,211,252,0.16)] backdrop-blur-2xl sm:h-20 sm:w-20">
                  <span className="text-4xl font-bold text-gradient select-none">
                    {initial}
                  </span>
                </div>
                {!isEditing && (
                  <Button
                    variant="ghost"
                    onClick={handleStartEditing}
                    className="absolute -bottom-2 -right-2 p-1.5 rounded-full glass-surface-strong border border-rain-mist/30 hover:bg-white/10 transition-colors"
                    aria-label={t("common:profile.editProfile")}
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                  </Button>
                )}
              </div>

              <div className="min-w-0 flex-1 text-center sm:text-left">
                {isEditing ? (
                  <form onSubmit={handleSaveProfile} className="space-y-4 w-full">
                    <div>
                      <label htmlFor="profile-name" className="label">
                        {t("common:auth.fullName")}
                      </label>

                      <Input
                        id="profile-name"
                        type="text"
                        value={editName}
                        onChange={(event) => setEditName(event.target.value)}
                        disabled={isSaving}
                        autoComplete="name"
                        maxLength={50}
                        aria-required="true"
                        error={saveError}
                      />
                    </div>

                    <div className="flex flex-col sm:flex-row gap-3 pt-2 border-t border-rain-mist/20">
                      <Button
                        type="submit"
                        variant="primary"
                        disabled={isSaving}
                        className="flex-1"
                      >
                        {isSaving ? t("common:actions.loading") : t("common:actions.save")}
                      </Button>

                      <Button
                        type="button"
                        variant="secondary"
                        onClick={handleCancelEdit}
                        disabled={isSaving}
                        className="flex-1"
                      >
                        {t("common:actions.cancel")}
                      </Button>
                    </div>
                  </form>
                ) : (
                  <>
                    <h2 className="truncate text-3xl font-semibold text-gradient">
                      {user.name}
                    </h2>

                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 mt-2">
                      <Badge
                        variant={user.role === "admin" ? "verified" : "pending"}
                        className="text-xs gap-1.5"
                      >
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          {user.role === "admin" ? (
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                          ) : (
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                          )}
                        </svg>
                        {getUserRoleLabel()}
                      </Badge>
                    </div>

                    <p className="mt-3 flex items-center justify-center gap-2 truncate text-sm text-cloud-grey sm:justify-start">
                      <Mail className="h-4 w-4 flex-shrink-0 text-rain-mist" />
                      {user.email}
                    </p>
                    {formattedJoinedDate && (
                      <p className="mt-2 flex items-center justify-center gap-2 text-xs text-cloud-grey sm:justify-start">
                        <CalendarDays className="h-3.5 w-3.5 text-rain-mist" />
                        {t("common:profile.memberSince", { date: formattedJoinedDate })}
                      </p>
                    )}

                    <div className="mt-4 rounded-xl border border-rain-mist/20 bg-[#0F293F]/55 p-3 shadow-[inset_0_1px_0_rgba(220,232,239,0.06)]">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg glass-surface-strong flex items-center justify-center flex-shrink-0">
                            <svg className="w-5 h-5 text-sky-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                          </div>
                          <div>
                            <p className="text-xs text-cloud-grey">{t("volunteers:availabilityStatus")}</p>
                            <p className="text-sm font-medium text-fog-silver">{getVolunteerStatusLabel()}</p>
                          </div>
                        </div>

                        <Badge
                          variant={getVolunteerStatusVariant()}
                          className="text-xs flex-shrink-0"
                        >
                          {getVolunteerStatusVariant() === "resolved" && (
                            <>
                              <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                              </svg>
                            </>
                          )}
                          {getVolunteerStatusVariant() === "processing" && (
                            <>
                              <svg className="w-3 h-3 mr-1 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                              </svg>
                            </>
                          )}
                          {getVolunteerStatusVariant() === "rejected" && (
                            <>
                              <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                              </svg>
                            </>
                          )}
                          {getVolunteerStatusVariant() === "pending" && (
                            <>
                              <svg className="w-3 h-3 mr-1 animate-pulse" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                <circle cx="12" cy="12" r="10" />
                              </svg>
                            </>
                          )}
                        </Badge>
                      </div>

                        {user.role !== "admin" && (
                      <Link
                        to="/volunteers"
                        className="mt-3 inline-flex w-full items-center justify-center rounded-xl border border-rain-mist/20 px-3 py-2 text-sm text-rain-mist transition-colors hover:bg-rain-blue/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rain-mist sm:w-auto"
                      >
                        {volunteerStatus
                          ? t("volunteers:applicationStatusLink")
                          : t("volunteers:becomeVolunteer")}
                      </Link>
                        )}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      <aside
        className="grid grid-cols-1 gap-2 sm:grid-cols-3 md:grid-cols-1"
        aria-label={t("common:profile.profileStatistics")}
      >
        {[
          {
            label: t("common:profile.totalReports"),
            value: reportCount,
            icon: FileText,
            tone: "text-sky-200 border-sky-200/20 bg-sky-300/10",
          },
          {
            label: t("common:profile.pendingReview"),
            value: pendingCount,
            icon: Clock3,
            tone: "text-amber-200 border-amber-200/20 bg-amber-300/10",
          },
          {
            label: t("common:status.resolved"),
            value: resolvedCount,
            icon: BadgeCheck,
            tone: "text-cyan-200 border-cyan-200/20 bg-cyan-300/10",
          },
        ].map(({ label, value, icon: Icon, tone }, index) => (
          <motion.div
            key={label}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: prefersReducedMotion ? 0 : 0.3,
              delay: prefersReducedMotion ? 0 : index * 0.06,
              ease: "easeOut",
            }}
            className="flex min-w-0 items-center gap-3 rounded-xl border border-rain-mist/20 bg-[#1B3A52]/75 p-3 shadow-[inset_0_1px_0_rgba(220,232,239,0.06)]"
          >
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${tone}`}>
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1 truncate text-xs text-cloud-grey">
              {label}
            </span>
            <span className="shrink-0 text-xl font-semibold tabular-nums text-fog-silver">
              <AnimatedNumber
                value={value}
                locale={i18n.resolvedLanguage}
                duration={1}
                delay={index * 0.06}
              />
            </span>
          </motion.div>
        ))}
      </aside>
      </div>

      {/* Profile activity and analytics */}
      <section className="order-3 min-w-0 space-y-5 rounded-2xl border border-rain-mist/20 bg-[#163047]/78 p-4 shadow-[0_18px_42px_rgba(6,20,35,0.18)] backdrop-blur-2xl sm:p-5">
        {saveSuccess && (
          <Alert type="success" title={t("common:profile.profileUpdated")}>
            {t("common:profile.profileUpdatedDescription")}
          </Alert>
        )}

        {saveError && (
          <Alert type="error" title={t("common:profile.updateFailed")}>
            {saveError}
          </Alert>
        )}

        {volunteerStatus === "approved" && (
          <section
            className="space-y-3"
            aria-label={t("common:profile.volunteerStatistics")}
          >
            <h2 className="text-lg font-semibold text-fog-silver">
              {t("common:profile.volunteerStatistics")}
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {[
                ["totalOffers", volunteerStats.offers, HeartHandshake],
                ["acceptedOffers", volunteerStats.acceptedOffers, BadgeCheck],
                ["totalAssignments", volunteerStats.assignments, FileCheck2],
                ["activeAssignments", volunteerStats.activeAssignments, Clock3],
                ["completedTasks", volunteerStats.completedTasks, CheckCircle2],
              ].map(([labelKey, value, Icon], index) => (
                <StatCard
                  key={labelKey}
                  label={t(`common:profile.${labelKey}`)}
                  value={value}
                  icon={Icon}
                  accentColor="text-sky-200"
                  iconStyle="border-sky-200/25 bg-sky-300/10 text-sky-200"
                  glowStyle="bg-sky-300/10"
                  prefersReducedMotion={prefersReducedMotion}
                  delay={index * 70}
                />
              ))}
            </div>
          </section>
        )}

        {/* Profile analytics charts */}
        {reportCount > 0 && (
          <section aria-label={t("common:profile.profileStatistics")} className="space-y-3">
            <h2 className="text-lg font-semibold text-fog-silver">
              {t("common:profile.profileStatistics")}
            </h2>
            <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
            <article className="glass-surface-strong min-w-0 rounded-2xl border border-rain-mist/25 p-4 sm:p-5">
              <header className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-fog-silver">
                    {t("common:profile.incidentCategories")}
                  </h3>
                  <p className="mt-1 text-sm text-cloud-grey">
                    {t("common:profile.incidentCategoriesDescription")}
                  </p>
                </div>
                <span className="shrink-0 rounded-lg border border-rain-mist/20 bg-rain-blue/20 px-2.5 py-1.5 text-xs font-medium text-rain-mist">
                  {t("common:profile.activeIncidentTypes", {
                    count: activeCategoryCount,
                  })}
                </span>
              </header>

              <ChartViewport
                className="mt-3 h-60"
                shouldReduceMotion={prefersReducedMotion}
              >
                {(isAnimationActive) => (
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart
                      key={isAnimationActive ? "active" : "inactive"}
                      data={incidentTypeDistribution}
                      outerRadius="66%"
                      margin={{ top: 8, right: 12, bottom: 8, left: 12 }}
                    >
                      <PolarGrid
                        gridType="polygon"
                        stroke="rgba(169, 197, 216, 0.28)"
                      />
                      <PolarAngleAxis
                        dataKey="category"
                        tick={{ fill: "#d0e0ea", fontSize: 11 }}
                        tickLine={false}
                      />
                      <PolarRadiusAxis
                        angle={90}
                        domain={[0, "dataMax"]}
                        tickCount={4}
                        tick={{ fill: "#9bb5c7", fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip content={<CustomTooltip />} />
                      <Radar
                        name={t("common:profile.reportsLabel")}
                        dataKey="value"
                        stroke="#67e8f9"
                        strokeWidth={2.5}
                        fill="#22d3ee"
                        fillOpacity={0.32}
                        dot={{
                          r: 3.5,
                          fill: "#22d3ee",
                          stroke: "#f0fbff",
                          strokeWidth: 1,
                        }}
                        activeDot={{
                          r: 5,
                          fill: "#f0fbff",
                          stroke: "#22d3ee",
                          strokeWidth: 2,
                          filter: "drop-shadow(0 0 6px rgba(34, 211, 238, 0.95))",
                        }}
                        isAnimationActive={isAnimationActive}
                        animationBegin={100}
                        animationDuration={850}
                        animationEasing="ease-out"
                      />
                    </RadarChart>
                  </ResponsiveContainer>
                )}
              </ChartViewport>
            </article>

            <article className="glass-surface-strong min-w-0 rounded-2xl border border-rain-mist/25 p-4 sm:p-5">
              <header className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-fog-silver">
                    {t("common:profile.reportPipeline")}
                  </h3>
                  <p className="mt-1 text-sm text-cloud-grey">
                    {t("common:profile.reportPipelineDescription")}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="rounded-lg border border-rain-mist/20 bg-rain-blue/20 px-2.5 py-1 text-xs text-rain-mist">
                    <span className="font-semibold text-fog-silver">
                      {reportCount}
                    </span>{" "}
                    {t("common:profile.reportsLabel")}
                  </span>
                  {rejectedCount > 0 && (
                    <span className="text-xs text-cloud-grey">
                      {t("common:status.rejected")}: {rejectedCount}
                    </span>
                  )}
                </div>
              </header>

              <ChartViewport
                className="mt-3 h-60"
                shouldReduceMotion={prefersReducedMotion}
              >
                {(isAnimationActive) => (
                  <ResponsiveContainer width="100%" height="100%">
                    <FunnelChart
                      key={isAnimationActive ? "active" : "inactive"}
                      margin={{ top: 8, right: 54, bottom: 8, left: 90 }}
                    >
                      <Tooltip content={<CustomTooltip />} />
                      <Funnel
                        data={reportPipeline}
                        dataKey="value"
                        nameKey="name"
                        lastShapeType="rectangle"
                        activeShape={{
                          stroke: "#f0fbff",
                          strokeWidth: 2,
                          filter:
                            "drop-shadow(0 0 8px rgba(103, 232, 249, 0.9))",
                        }}
                        isAnimationActive={isAnimationActive}
                        animationBegin={120}
                        animationDuration={750}
                        animationEasing="ease-out"
                      >
                        <LabelList
                          dataKey="name"
                          position="left"
                          fill="#d0e0ea"
                          fontSize={10}
                        />
                        <LabelList
                          dataKey="value"
                          position="center"
                          fill="#f0fbff"
                          fontSize={13}
                          fontWeight={700}
                        />
                        <LabelList
                          dataKey="percentage"
                          position="right"
                          fill="#b9d1df"
                          fontSize={10}
                          formatter={(value) => `${value}%`}
                        />
                      </Funnel>
                    </FunnelChart>
                  </ResponsiveContainer>
                )}
              </ChartViewport>
            </article>
            </div>
          </section>
        )}

        {/* Empty Charts State */}
        {reportCount === 0 && (
          <div className="glass-surface-strong border border-rain-mist/30 rounded-2xl p-12 text-center">
            <svg
              className="w-16 h-16 text-rain-mist/50 mx-auto mb-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
              />
            </svg>
            <h3 className="text-lg font-medium text-fog-silver mb-2">{t("common:state.noData")}</h3>
            <p className="text-cloud-grey">
              {t("common:profile.submitFirstReport")}
            </p>
          </div>
        )}
      </section>

      <aside className="order-2 min-w-0 overflow-hidden rounded-2xl border border-rain-mist/20 bg-[#163047]/78 shadow-[0_18px_42px_rgba(6,20,35,0.18)] backdrop-blur-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-rain-mist/15 p-5">
          <div className="flex items-start gap-3">
            <div className="rounded-xl border border-rain-mist/20 bg-rain-blue/20 p-2.5 text-rain-mist">
              <Bell className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-semibold text-fog-silver">{t("notifications:title")}</h2>
              <p className="mt-1 text-xs text-cloud-grey">
                {unreadCount
                  ? t("common:profile.unreadCount", {
                      count: new Intl.NumberFormat(i18n.resolvedLanguage).format(unreadCount),
                    })
                  : t("common:profile.upToDate")}
              </p>
            </div>
          </div>
          <Link
            to="/notifications"
            className="shrink-0 rounded-lg border border-rain-mist/20 px-3 py-1.5 text-xs font-medium text-rain-mist transition-colors hover:bg-rain-blue/20 hover:text-fog-silver focus-visible:outline-2 focus-visible:outline-rain-mist"
          >
            {t("common:profile.viewAll")}
          </Link>
        </div>

        {notificationActionError && (
          <Alert type="error" className="m-4" title={t("notifications:unavailable")}>
            {notificationActionError}
          </Alert>
        )}

        <div className="grid grid-cols-1 gap-2 p-3 sm:grid-cols-2 xl:grid-cols-3">
          {notificationsLoading ? (
            <div className="col-span-full grid grid-cols-1 gap-2 p-2 sm:grid-cols-2 xl:grid-cols-3" aria-label={t("common:profile.loadingNotifications")}>
              <div className="h-20 animate-pulse rounded-2xl bg-rain-blue/15" />
              <div className="h-20 animate-pulse rounded-2xl bg-rain-blue/10" />
            </div>
          ) : notifications.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-dashed border-rain-mist/20 px-4 py-7 text-center">
              <Bell className="mx-auto h-7 w-7 text-rain-mist/70" />
              <p className="mt-3 text-sm font-medium text-fog-silver">
                {t("common:profile.noNotifications")}
              </p>
              <p className="mt-1 text-xs leading-5 text-cloud-grey">
                {t("common:profile.reportUpdates")}
              </p>
            </div>
          ) : (
            notifications.slice(0, 5).map((notification) => {
              const createdAt = new Date(notification.createdAt);
              const presentation = getNotificationPresentation(notification);
              const NotificationIcon = presentation.icon;
              const severityStyles = getSeverityStyles(
                getNotificationSeverity(notification),
              );
              const SeverityIcon = severityStyles?.icon;
              const surface =
                severityStyles?.card ??
                (notification.isRead
                  ? "border-rain-mist/10 bg-[#102A40]/45 hover:border-rain-mist/25 hover:bg-rain-blue/15"
                  : "border-rain-mist/25 bg-rain-blue/18 shadow-[inset_0_0_20px_rgba(169,197,216,0.04)] hover:bg-rain-blue/25");
              const timestamp = Number.isNaN(createdAt.getTime())
                ? t("common:profile.unknownDate")
                : createdAt.toLocaleDateString(i18n.resolvedLanguage, {
                    month: "short",
                    day: "numeric",
                  });

              return (
                <button
                  key={notification.id}
                  type="button"
                  onClick={() => handleOpenNotification(notification)}
                  className={`flex w-full items-start gap-3 rounded-2xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rain-mist ${surface} ${
                    !notification.isRead
                      ? "shadow-[inset_0_0_20px_rgba(169,197,216,0.04)]"
                      : ""
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                      severityStyles?.iconContainer ??
                      presentation.iconContainer
                    }`}
                  >
                    <NotificationIcon
                      aria-hidden="true"
                      className={`h-4 w-4 ${
                        severityStyles?.iconColor ?? presentation.iconColor
                      }`}
                    />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-start justify-between gap-2">
                      <span className="block text-sm font-medium leading-5 text-fog-silver">
                        {t(`notifications:eventTitles.${notification.type}`, {
                          defaultValue: notification.title,
                        })}
                      </span>
                      {severityStyles && (
                        <span
                          className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${severityStyles.badge}`}
                        >
                          <SeverityIcon className="h-3 w-3" />
                          {t(`common:severity.${String(getNotificationSeverity(notification)).toLowerCase()}`, {
                            defaultValue: getNotificationSeverity(notification),
                          })}
                        </span>
                      )}
                    </span>
                    <span className="mt-1 block line-clamp-2 text-xs leading-5 text-cloud-grey">
                      {notification.message}
                    </span>
                    <span className="mt-2 flex items-center gap-1.5 text-[11px] text-rain-mist">
                      <Clock3 className="h-3 w-3" />
                      {timestamp}
                    </span>
                  </span>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* My Reports Section */}
      <section className="order-4 space-y-4" aria-labelledby="my-reports-heading">
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <h2
            id="my-reports-heading"
            className="text-xl font-semibold text-fog-silver flex items-center gap-2"
          >
            <svg className="w-6 h-6 text-rain-mist" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            {t("common:profile.myReports")}
          </h2>

          {reportCount > 0 && (
            <Button
              variant="secondary"
              onClick={() => navigate("/reports/create")}
              className="flex-shrink-0"
            >
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              {t("common:profile.createNewReport")}
            </Button>
          )}
        </header>

        {reportCount === 0 ? (
          <Card className="glass-surface border border-rain-mist/30 p-12 text-center">
            <div className="w-16 h-16 rounded-full bg-rain-blue/20 flex items-center justify-center mx-auto mb-4">
              <svg
                className="w-8 h-8 text-cloud-grey"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
            </div>

            <h3 className="text-lg font-medium text-fog-silver mb-2">
              {t("common:profile.noReportsYet")}
            </h3>

            <p className="text-cloud-grey mb-6">
              {t("common:profile.noReportsDescription")}
            </p>

            <Button
              variant="primary"
              onClick={() => navigate("/reports/create")}
            >
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              {t("common:profile.createFirstReport")}
            </Button>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
            {sortedReports.map((incident) => {
              const status = incident.status ?? "Pending";

              const config = statusConfig[status] ?? statusConfig.Pending;

              const firstImageId = incident.images?.[0];

              const firstImageUrl = firstImageId
                ? imageUrls[firstImageId]
                : null;

              return (
                <ReportCard
                  key={incident.id}
                  incident={incident}
                  config={config}
                  firstImageUrl={firstImageUrl}
                  navigate={navigate}
                  prefersReducedMotion={prefersReducedMotion}
                  detailNavigationState={{
                    from: {
                      pathname: location.pathname,
                      search: location.search,
                      hash: location.hash,
                    },
                  }}
                />
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

/* ===== StatCard Component ===== */
const StatCard = ({
  label,
  value,
  icon: Icon,
  accentColor,
  iconStyle,
  glowStyle,
  prefersReducedMotion,
  delay,
}) => {
  const { i18n } = useTranslation();

  return (
    <motion.div
    initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    whileHover={prefersReducedMotion ? undefined : { y: -3 }}
    transition={{
      duration: prefersReducedMotion ? 0 : 0.35,
      delay: prefersReducedMotion ? 0 : delay / 1000,
      ease: "easeOut",
    }}
    className={`group relative isolate min-w-0 overflow-hidden rounded-2xl border border-rain-mist/20 bg-[#1B3A52]/75 p-3 shadow-[inset_0_1px_0_rgba(220,232,239,0.06),0_8px_24px_rgba(6,20,35,0.16)] sm:p-4 ${
      prefersReducedMotion
        ? ""
        : "transition-[border-color,background-color,box-shadow] duration-300 hover:border-rain-mist/40 hover:bg-[#21435D]/85 hover:shadow-[0_12px_30px_rgba(56,189,248,0.12)]"
    }`}
    role="group"
    aria-label={`${label}: ${value}`}
  >
    <span
      className={`pointer-events-none absolute -right-7 -top-8 h-20 w-20 rounded-full opacity-50 blur-2xl ${
        prefersReducedMotion
          ? ""
          : "transition-opacity duration-500 group-hover:opacity-100"
      } ${glowStyle}`}
      aria-hidden="true"
    />
    <span
      className="pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-rain-mist/40 to-transparent"
      aria-hidden="true"
    />
    <div className="relative flex items-center justify-between gap-2">
      <span
        className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-transform duration-300 ${iconStyle} ${
          prefersReducedMotion ? "" : "group-hover:scale-105"
        }`}
        aria-hidden="true"
      >
        <Icon className="h-[18px] w-[18px] drop-shadow-[0_0_7px_currentColor]" />
      </span>
      <p className={`text-3xl font-semibold tabular-nums leading-none sm:text-4xl ${accentColor}`}>
        <AnimatedNumber
          value={value}
          locale={i18n.resolvedLanguage}
          duration={1}
          delay={delay}
        />
      </p>
    </div>
    <p className="relative mt-3 text-[11px] font-medium leading-tight text-cloud-grey sm:text-xs">
      {label}
    </p>
    </motion.div>
  );
};

/* ===== ReportCard Component ===== */
const ReportCard = ({
  incident,
  config,
  firstImageUrl,
  prefersReducedMotion,
  detailNavigationState,
}) => {
  const { t, i18n } = useTranslation(["common", "reports"]);
  const [imageFailed, setImageFailed] = useState(false);
  const status = incident.status ?? "Pending";
  const statusLabel = t(
    `common:status.${String(status).toLowerCase().replaceAll(" ", "_")}`,
    { defaultValue: statusConfig[status]?.label ?? status },
  );
  const incidentType = String(incident.type ?? "")
    .trim()
    .toLowerCase()
    .replaceAll("_", "-");
  const typeLabel = t(`reports:types.${incidentType}`, {
    defaultValue: incidentType || t("common:profile.unknownType"),
  });
  const TypeIcon =
    INCIDENT_TYPE_ICONS[incidentType] ?? DEFAULT_INCIDENT_ICON;
  const typeColorClass = typeColors[incidentType] ?? typeColors.other;
  const hasImage = Boolean(firstImageUrl && !imageFailed);
  const formattedDate = incident.createdAt
    ? new Date(incident.createdAt).toLocaleDateString(i18n.resolvedLanguage, {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : t("common:profile.unknownDate");

  return (
    <Link
      to={`/reports/${incident.id}`}
      state={detailNavigationState}
      className={`group flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-rain-mist/25 bg-[#142e43]/85 shadow-[0_8px_24px_rgba(4,17,30,0.2)] transition-[transform,border-color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rain-mist focus-visible:ring-offset-2 focus-visible:ring-offset-storm-navy ${
        prefersReducedMotion
          ? ""
          : "hover:-translate-y-1 hover:border-rain-mist/55 hover:shadow-[0_14px_30px_rgba(4,17,30,0.35)]"
      }`}
      style={{
        borderLeft: `3px solid ${config.color}`,
      }}
    >
      <div className="relative h-32 shrink-0 overflow-hidden bg-[#10283b] sm:h-36">
        {hasImage ? (
          <img
            src={firstImageUrl}
            alt={incident.title ?? t("common:profile.unknownIncident")}
            className={`h-full w-full object-cover ${
              prefersReducedMotion
                ? ""
                : "transition-transform duration-300 group-hover:scale-[1.03]"
            }`}
            loading="lazy"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_50%_110%,rgba(56,189,248,0.22),transparent_62%),linear-gradient(145deg,#193a54,#10283b)]">
            <div
              className="absolute -right-8 -top-12 h-36 w-36 rounded-full border border-rain-mist/10"
              aria-hidden="true"
            />
            <div
              className="absolute -bottom-20 -left-8 h-40 w-40 rounded-full border border-rain-mist/10"
              aria-hidden="true"
            />
            <div className="relative flex h-14 w-14 items-center justify-center rounded-full border border-rain-mist/30 bg-[#0b2235]/70 text-rain-mist shadow-[0_0_24px_rgba(56,189,248,0.16)]">
              <TypeIcon className="h-7 w-7" aria-hidden="true" />
            </div>
          </div>
        )}

        <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-2.5">
          <span className="inline-flex max-w-[65%] items-center gap-1.5 truncate rounded-full border border-rain-mist/35 bg-[#0b2235]/85 px-2.5 py-1 text-[11px] font-medium text-fog-silver shadow-sm backdrop-blur-md">
            <span className={`h-2 w-2 shrink-0 rounded-full ${typeColorClass}`} aria-hidden="true" />
            {typeLabel}
          </span>
          <Badge variant={status.toLowerCase()} className="shrink-0 text-[11px]">
            {statusLabel}
          </Badge>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col p-3 sm:p-3.5">
        <h3 className="line-clamp-2 min-h-10 text-sm font-semibold leading-5 text-fog-silver transition-colors group-hover:text-rain-mist">
          {incident.title ?? t("common:profile.untitledIncident")}
        </h3>

        <div className="mt-2 flex min-w-0 items-center gap-2 text-xs text-cloud-grey">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-rain-mist" aria-hidden="true" />
          <span className="truncate">{incident.location ?? t("common:profile.unknownLocation")}</span>
        </div>

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-rain-mist/15 pt-2.5">
          <span className="flex min-w-0 items-center gap-1.5 truncate text-[11px] text-cloud-grey">
            <CalendarDays className="h-3.5 w-3.5 shrink-0 text-rain-mist" aria-hidden="true" />
            <span className="truncate">{formattedDate}</span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-rain-mist">
            {t("common:profile.viewDetails")}
            <MoveUpRight
              className={`h-3.5 w-3.5 ${
                prefersReducedMotion
                  ? ""
                  : "transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              }`}
              aria-hidden="true"
            />
          </span>
        </div>
      </div>
    </Link>
  );
};

export default ProfileOverview;