import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { useLocation, useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { useAuth } from "../../hooks/useAuth";
import { useIncidents } from "../../context/incidentsContext";
import { useNotifications } from "../../context/notificationsContext";
import { useVolunteers } from "../../context/volunteersContext";
import Spinner from "../../components/common/Spinner";
import Alert from "../../components/common/Alert";
import Card from "../../components/common/Card";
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
  Mail,
} from "lucide-react";
import {
  isIncidentReportNotification,
  getNotificationNavigationPath,
  getNotificationPresentation,
  getNotificationSeverity,
  getSeverityStyles,
} from "../../utils/notificationPresentation";
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { useTranslation } from "react-i18next";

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

const STAT_ANIMATION_DURATION_MS = 1000;
const SAVE_SUCCESS_TIMEOUT_MS = 3000;

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload || !payload.length) {
    return null;
  }

  return (
    <div className="glass-surface-strong p-3 rounded-lg border border-rain-mist/30 text-sm">
      <p className="font-medium text-fog-silver">{label}</p>

      {payload.map((entry, index) => (
        <p
          key={index}
          className="text-cloud-grey"
          style={{ color: entry.color }}
        >
          {entry.name}: {entry.value}
        </p>
      ))}
    </div>
  );
};

const CountUpNumber = ({
  targetValue,
  isVisible,
  prefersReducedMotion,
  duration = STAT_ANIMATION_DURATION_MS,
  delay = 0,
}) => {
  const { i18n } = useTranslation();
  const safeTarget = Number.isFinite(targetValue) ? targetValue : 0;
  const [displayValue, setDisplayValue] = useState(0);
  const currentValueRef = useRef(0);
  const rafIdRef = useRef(null);
  const delayTimeoutRef = useRef(null);

  useEffect(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }

    if (delayTimeoutRef.current !== null) {
      clearTimeout(delayTimeoutRef.current);
      delayTimeoutRef.current = null;
    }

    if (prefersReducedMotion || !isVisible) {
      currentValueRef.current = safeTarget;
      // Avoid synchronous setState in effect; rely on the early return
      // The component will re-render with the correct value via the conditional render below
      return;
    }

    const startAnimation = () => {
      const startValue = currentValueRef.current;

      if (startValue === safeTarget) {
        return;
      }

      const startTime = performance.now();

      const step = (now) => {
        const elapsed = now - startTime;
        const rawProgress = Math.min(Math.max(elapsed / duration, 0), 1);
        const easedProgress = 1 - Math.pow(1 - rawProgress, 3);
        const nextValue = Math.round(
          startValue + (safeTarget - startValue) * easedProgress
        );

        currentValueRef.current = nextValue;
        setDisplayValue(nextValue);

        if (rawProgress < 1) {
          rafIdRef.current = requestAnimationFrame(step);
        } else {
          currentValueRef.current = safeTarget;
          rafIdRef.current = null;
        }
      };

      rafIdRef.current = requestAnimationFrame(step);
    };

    if (delay > 0) {
      delayTimeoutRef.current = setTimeout(startAnimation, delay);
    } else {
      startAnimation();
    }

    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      if (delayTimeoutRef.current !== null) {
        clearTimeout(delayTimeoutRef.current);
        delayTimeoutRef.current = null;
      }
    };
  }, [safeTarget, isVisible, prefersReducedMotion, duration, delay]);

  if (prefersReducedMotion) {
    return <>{safeTarget.toLocaleString(i18n.resolvedLanguage)}</>;
  }

  return <>{(isVisible ? displayValue : 0).toLocaleString(i18n.resolvedLanguage)}</>;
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
    isLoading: volunteersLoading,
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

  const isProfileReady =
    !authLoading &&
    !incidentsLoading &&
    Boolean(isAuthenticated && user) &&
    !incidentsError;

  const isStatsVisible = isProfileReady;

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
  const volunteerStatus =
    latestVolunteerApplication?.status ?? user?.volunteerStatus ?? null;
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

  const reportsPerMonth = useMemo(() => {
    const months = [];
    const now = new Date();

    for (let i = 5; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);

      months.push({
        month: date.toLocaleDateString(i18n.resolvedLanguage, {
          month: "short",
          year: "2-digit",
        }),
        key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`,
        count: 0,
      });
    }

    userIncidents.forEach((incident) => {
      if (!incident.createdAt) {
        return;
      }

      const date = new Date(incident.createdAt);

      if (Number.isNaN(date.getTime())) {
        return;
      }

      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

      const found = months.find((month) => month.key === key);

      if (found) {
        found.count++;
      }
    });

    return months;
  }, [i18n.resolvedLanguage, userIncidents]);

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
    <div className="mx-auto max-w-[1680px] space-y-6">
      <header className="flex flex-col gap-1">
        <p className="text-sm font-medium text-rain-mist">{t("common:profile.accountSpace")}</p>
        <h1 className="text-2xl font-semibold tracking-tight text-fog-silver">
          {t("common:profile.yourProfile")}
        </h1>
      </header>

      <div className="grid grid-cols-1 items-start gap-5 2xl:grid-cols-[minmax(260px,0.82fr)_minmax(440px,1.35fr)_minmax(270px,0.83fr)]">
      {/* Profile Header - Hero Section */}
      <header className="relative min-w-0 overflow-hidden rounded-[24px] border border-rain-mist/25 bg-[#19354D]/80 shadow-[0_22px_55px_rgba(6,20,35,0.22)] backdrop-blur-2xl 2xl:sticky 2xl:top-6">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-rain-mist/70 via-sky-300/35 to-transparent" />
        <div className="absolute -right-20 -top-20 h-48 w-48 rounded-full bg-sky-300/8 blur-3xl" />
        <div className="relative p-5 sm:p-7 2xl:p-6">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-6">
            <div className="flex w-full flex-col items-center gap-5 sm:flex-row sm:items-center 2xl:flex-col">
              <div className="relative flex-shrink-0">
                <div className="flex h-32 w-32 items-center justify-center rounded-full border-2 border-rain-mist/55 bg-[#294762]/70 shadow-[0_0_32px_rgba(125,211,252,0.18)] backdrop-blur-2xl">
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

              <div className="min-w-0 flex-1 text-center sm:text-left 2xl:w-full 2xl:text-center">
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

                    <p className="mt-3 flex items-center justify-center gap-2 truncate text-sm text-cloud-grey sm:justify-start 2xl:justify-center">
                      <Mail className="h-4 w-4 flex-shrink-0 text-rain-mist" />
                      {user.email}
                    </p>
                    {formattedJoinedDate && (
                      <p className="mt-2 flex items-center justify-center gap-2 text-xs text-cloud-grey sm:justify-start 2xl:justify-center">
                        <CalendarDays className="h-3.5 w-3.5 text-rain-mist" />
                        {t("common:profile.memberSince", { date: formattedJoinedDate })}
                      </p>
                    )}

                    <div className="mt-4 rounded-2xl border border-rain-mist/20 bg-[#0F293F]/55 p-4 shadow-[inset_0_1px_0_rgba(220,232,239,0.06)]">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between 2xl:flex-col 2xl:items-start">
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

      {/* Main Content Card */}
      <Card className="min-w-0 space-y-6 rounded-[24px] border border-rain-mist/20 bg-[#163047]/78 p-5 shadow-[0_22px_55px_rgba(6,20,35,0.18)] backdrop-blur-2xl sm:p-6">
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

        {/* Statistics Strip - KPI Row */}
        <div
          className="grid grid-cols-3 gap-4"
          role="region"
          aria-label={t("common:profile.profileStatistics")}
        >
          <StatCard
            label={t("common:profile.totalReports")}
            value={reportCount}
            icon={FileText}
            accentColor="text-sky-200"
            iconStyle="border-sky-200/25 bg-sky-300/10 text-sky-200 shadow-[0_0_20px_rgba(56,189,248,0.14)]"
            glowStyle="bg-sky-300/10"
            isVisible={isStatsVisible}
            prefersReducedMotion={prefersReducedMotion}
            delay={0}
          />
          <StatCard
            label={t("common:profile.pendingReview")}
            value={pendingCount}
            icon={Clock3}
            accentColor="text-amber-200"
            iconStyle="border-amber-200/25 bg-amber-300/10 text-amber-200 shadow-[0_0_20px_rgba(252,211,77,0.12)]"
            glowStyle="bg-amber-300/10"
            isVisible={isStatsVisible}
            prefersReducedMotion={prefersReducedMotion}
            delay={100}
          />
          <StatCard
            label={t("common:status.resolved")}
            value={resolvedCount}
            icon={BadgeCheck}
            accentColor="text-cyan-200"
            iconStyle="border-cyan-200/25 bg-cyan-300/10 text-cyan-200 shadow-[0_0_20px_rgba(103,232,249,0.14)]"
            glowStyle="bg-cyan-300/10"
            isVisible={isStatsVisible}
            prefersReducedMotion={prefersReducedMotion}
            delay={200}
          />
        </div>

        {volunteerStatus === "approved" && (
          <section
            className="space-y-3"
            aria-label={t("common:profile.volunteerStatistics")}
          >
            <h2 className="text-lg font-semibold text-fog-silver">
              {t("common:profile.volunteerStatistics")}
            </h2>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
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
                  isVisible={isStatsVisible && !volunteersLoading}
                  prefersReducedMotion={prefersReducedMotion}
                  delay={index * 70}
                />
              ))}
            </div>
          </section>
        )}

        {/* Charts Panel - Merged into single glass surface */}
        {(statusDistribution.length > 0 ||
          reportsPerMonth.some((month) => month.count > 0)) && (
          <div className="glass-surface-strong space-y-5 rounded-2xl border border-rain-mist/30 p-4 sm:p-5">
            <div className="grid grid-cols-1 gap-5">
              {/* Status Distribution - Pie/Donut Chart */}
              <div className="space-y-4 rounded-2xl border border-rain-mist/15 bg-[#102B42]/45 p-4">
                <h3 className="text-lg font-medium text-fog-silver flex items-center gap-2">
                  <svg className="w-5 h-5 text-rain-mist" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z" />
                  </svg>
                  {t("common:profile.statusDistribution")}
                </h3>

                <div className="h-72" style={{ minHeight: "280px" }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={statusDistribution}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={95}
                        paddingAngle={3}
                        dataKey="value"
                        nameKey="name"
                        label={({ name, percent }) =>
                          percent > 0.05 ? `${name} ${(percent * 100).toFixed(0)}%` : ""
                        }
                        labelLine={false}
                        isAnimationActive={!prefersReducedMotion}
                        animationBegin={100}
                        animationDuration={750}
                        animationEasing="ease-out"
                      >
                        {statusDistribution.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>

                      <Tooltip content={<CustomTooltip />} />

                      <Legend
                        layout="vertical"
                        align="right"
                        verticalAlign="middle"
                        iconType="circle"
                        iconSize={8}
                        formatter={(value) => (
                          <span className="text-cloud-grey text-sm">{value}</span>
                        )}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Reports Per Month - Vertical Bar Chart */}
              <div className="space-y-4 rounded-2xl border border-rain-mist/15 bg-[#102B42]/45 p-4">
                <h3 className="text-lg font-medium text-fog-silver flex items-center gap-2">
                  <svg className="w-5 h-5 text-rain-mist" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                  {t("common:profile.reportsPerMonth")}
                </h3>

                <div className="h-72" style={{ minHeight: "280px" }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={reportsPerMonth}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="rgba(169, 197, 216, 0.1)"
                        horizontal={true}
                        vertical={false}
                      />

                      <YAxis
                        type="number"
                        tick={{
                          fill: "#c1d0da",
                          fontSize: 11,
                        }}
                        axisLine={false}
                        tickLine={false}
                      />

                      <XAxis
                        dataKey="month"
                        tick={{
                          fill: "#c1d0da",
                          fontSize: 10,
                        }}
                        axisLine={false}
                        tickLine={false}
                        interval="preserveStartEnd"
                      />

                      <Tooltip content={<CustomTooltip />} />

                      <Bar
                        dataKey="count"
                        name={t("common:profile.reportsLabel")}
                        fill={
                          `url(#barGradient)`
                        }
                        radius={[4, 4, 0, 0]}
                        maxBarSize={36}
                        isAnimationActive={!prefersReducedMotion}
                        animationBegin={200}
                        animationDuration={750}
                        animationEasing="ease-out"
                      >
                        <defs>
                          <linearGradient id="barGradient" x1="0" y1="1" x2="0" y2="0">
                            <stop offset="0%" stopColor="#405d78" />
                            <stop offset="100%" stopColor="#7dd3fc" />
                          </linearGradient>
                        </defs>
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Empty Charts State */}
        {(statusDistribution.length === 0 &&
          !reportsPerMonth.some((month) => month.count > 0)) && (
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
      </Card>

      <aside className="min-w-0 overflow-hidden rounded-[24px] border border-rain-mist/20 bg-[#163047]/78 shadow-[0_22px_55px_rgba(6,20,35,0.18)] backdrop-blur-2xl 2xl:sticky 2xl:top-6">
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

        <div className="space-y-2 p-3">
          {notificationsLoading ? (
            <div className="space-y-2 p-2" aria-label={t("common:profile.loadingNotifications")}>
              <div className="h-20 animate-pulse rounded-2xl bg-rain-blue/15" />
              <div className="h-20 animate-pulse rounded-2xl bg-rain-blue/10" />
            </div>
          ) : notifications.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-rain-mist/20 px-4 py-10 text-center">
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
      </div>

      {/* My Reports Section */}
      <section aria-labelledby="my-reports-heading">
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {sortedReports.map((incident) => {
              const status = incident.status ?? "Pending";

              const config = statusConfig[status] ?? statusConfig.Pending;

              const typeColorClass = typeColors[incident.type] ?? "bg-slate-500";

              const firstImageId = incident.images?.[0];

              const firstImageUrl = firstImageId
                ? imageUrls[firstImageId]
                : null;

              return (
                <ReportCard
                  key={incident.id}
                  incident={incident}
                  config={config}
                  typeColorClass={typeColorClass}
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
  isVisible,
  prefersReducedMotion,
  delay,
}) => (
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
        <CountUpNumber
          targetValue={value}
          isVisible={isVisible}
          prefersReducedMotion={prefersReducedMotion}
          delay={delay}
        />
      </p>
    </div>
    <p className="relative mt-3 text-[11px] font-medium leading-tight text-cloud-grey sm:text-xs">
      {label}
    </p>
  </motion.div>
);

/* ===== ReportCard Component ===== */
const ReportCard = ({
  incident,
  config,
  typeColorClass,
  firstImageUrl,
  prefersReducedMotion,
  detailNavigationState,
}) => {
  const { t, i18n } = useTranslation(["common", "reports"]);
  const status = incident.status ?? "Pending";
  const statusLabel = t(
    `common:status.${String(status).toLowerCase().replaceAll(" ", "_")}`,
    { defaultValue: statusConfig[status]?.label ?? status },
  );
  const typeLabel = t(`reports:types.${incident.type}`, {
    defaultValue: t("common:profile.unknownType"),
  });

  return (
    <Link
      to={`/reports/${incident.id}`}
      state={detailNavigationState}
      className={`
        group flex flex-col h-full rounded-xl overflow-hidden
        glass-surface border border-rain-mist/30
        transition-all duration-300
        ${prefersReducedMotion ? "transition-none" : "hover:-translate-y-1 hover:border-rain-mist/50 hover:shadow-[0_12px_40px_rgba(24,43,64,0.4)]"}
        focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rain-mist focus-visible:ring-offset-2 focus-visible:ring-offset-storm-navy
      `}
      style={{
        borderLeft: `3px solid ${config.color}`,
      }}
    >
      {/* Image Area */}
      <div className="relative h-48 overflow-hidden">
        {firstImageUrl ? (
          <img
            src={firstImageUrl}
            alt={incident.title ?? t("common:profile.unknownIncident")}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-rain-blue/20">
            <div className="w-14 h-14 rounded-full glass-surface-strong flex items-center justify-center">
              <span className="text-3xl">📷</span>
            </div>
          </div>
        )}

        {/* Type indicator overlay */}
        <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full glass-surface-strong border border-rain-mist/30 text-xs font-medium text-fog-silver">
          <span className={`w-2 h-2 rounded-full ${typeColorClass}`} aria-hidden="true" />
          <span className="capitalize hidden sm:inline">
            {typeLabel}
          </span>
        </div>

        {/* Status badge overlay */}
        <div className="absolute top-3 right-3">
          <Badge variant={status.toLowerCase()} className="text-xs">
            {statusLabel}
          </Badge>
        </div>

        {/* Gradient overlay bottom */}
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-storm-navy/80 to-transparent pointer-events-none" />
      </div>

      {/* Content Area */}
      <div className="flex flex-col flex-1 p-4">
        <h3 className="text-lg font-semibold text-fog-silver mb-2 line-clamp-2 group-hover:text-rain-mist transition-colors">
          {incident.title ?? t("common:profile.untitledIncident")}
        </h3>

        <div className="flex items-center gap-2 mb-2 text-sm text-cloud-grey">
          <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
          <span className="truncate">{incident.location ?? t("common:profile.unknownLocation")}</span>
        </div>

        <div className="flex items-center gap-2 text-sm text-cloud-grey mt-auto pt-3 border-t border-rain-mist/20">
          <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2-2v12a2 2 0 002 2z" />
          </svg>
          <span className="font-mono text-fog-silver">
            {incident.createdAt
              ? new Date(incident.createdAt).toLocaleDateString(i18n.resolvedLanguage, {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                })
              : t("common:profile.unknownDate")}
          </span>
        </div>

        {/* View Details indicator */}
        <div className="mt-3 flex items-center justify-between text-xs text-cloud-grey opacity-0 group-hover:opacity-100 transition-opacity">
          <span className="font-mono">#{incident.id}</span>
          <span className="flex items-center gap-1 text-rain-mist font-medium">
            {t("common:profile.viewDetails")}
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </span>
        </div>
      </div>
    </Link>
  );
};

export default ProfileOverview;