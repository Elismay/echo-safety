import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { useIncidents } from "../../context/incidentsContext";
import Spinner from "../../components/common/Spinner";
import Alert from "../../components/common/Alert";
import Card from "../../components/common/Card";
import Badge from "../../components/common/Badge";
import Button from "../../components/common/Button";
import Input from "../../components/common/Input";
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
    return <>{safeTarget}</>;
  }

  return <>{isVisible ? displayValue : 0}</>;
};

const ProfileOverview = () => {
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
    refresh,
  } = useIncidents();

  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(user?.name ?? "");
  const [saveError, setSaveError] = useState(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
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

  const statsSectionRef = useRef(null);
  const [statsVisible, setStatsVisible] = useState(false);

  const isProfileReady =
    !authLoading &&
    !incidentsLoading &&
    Boolean(isAuthenticated && user) &&
    !incidentsError;

  const canUseIntersectionObserver =
    typeof IntersectionObserver !== "undefined";

  const isStatsVisible =
    statsVisible || prefersReducedMotion || !canUseIntersectionObserver;

  useEffect(() => {
    if (!isProfileReady || prefersReducedMotion || !canUseIntersectionObserver) {
      return;
    }

    const node = statsSectionRef.current;

    if (!node) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setStatsVisible(true);
            observer.disconnect();
          }
        });
      },
      { threshold: 0.15 }
    );

    observer.observe(node);

    return () => {
      observer.disconnect();
    };
  }, [isProfileReady, prefersReducedMotion, canUseIntersectionObserver]);

  const userIncidents = useMemo(() => {
    if (!user) {
      return [];
    }

    return incidents.filter((incident) => incident.reporterId === user.id);
  }, [incidents, user]);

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
      name: statusConfig[status]?.label ?? status,
      value: count,
      color: statusConfig[status]?.color ?? "#0ea5e9",
      status,
    }));
  }, [userIncidents]);

  const reportsPerMonth = useMemo(() => {
    const months = [];
    const now = new Date();

    for (let i = 5; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);

      months.push({
        month: date.toLocaleDateString("en-US", {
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
  }, [userIncidents]);

  const sortedReports = useMemo(() => {
    return [...userIncidents].sort(
      (a, b) => new Date(b.createdAt ?? 0) - new Date(a.createdAt ?? 0)
    );
  }, [userIncidents]);

  const trimmedUserName = (user?.name ?? "").trim();
  const initial = trimmedUserName
    ? trimmedUserName.charAt(0).toUpperCase()
    : "U";

  const handleSaveProfile = useCallback(
    async (event) => {
      event.preventDefault();

      if (!user?.id) {
        setSaveError("User session is unavailable");
        return;
      }

      setSaveError(null);
      setSaveSuccess(false);
      clearSaveSuccessTimeout();
      setIsSaving(true);

      const trimmedName = editName.trim();

      if (!trimmedName) {
        setSaveError("Name cannot be empty");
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
          setSaveError(result?.error ?? "Failed to update profile");
        }
      } catch (err) {
        setSaveError(err?.message ?? "Failed to update profile");
      } finally {
        setIsSaving(false);
      }
    },
    [clearSaveSuccessTimeout, editName, updateUser, user]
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

  const getUserRoleLabel = useCallback(() => {
    if (!user) {
      return "";
    }

    if (user.role === "admin") {
      return "Administrator";
    }

    if (user.volunteerStatus === "approved") {
      return "Volunteer";
    }

    return "User";
  }, [user]);

  const getVolunteerStatusLabel = useCallback(() => {
    if (!user) {
      return "Not Applied";
    }

    switch (user.volunteerStatus) {
      case "approved":
        return "Approved Volunteer";

      case "pending":
        return "Application Pending";

      case "rejected":
        return "Application Rejected";

      default:
        return "Not Applied";
    }
  }, [user]);

  const getVolunteerStatusVariant = useCallback(() => {
    if (!user) {
      return "pending";
    }

    switch (user.volunteerStatus) {
      case "approved":
        return "resolved";

      case "pending":
        return "processing";

      case "rejected":
        return "rejected";

      default:
        return "pending";
    }
  }, [user]);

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
          <Spinner size="lg" label="Loading profile..." />
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <div className="space-y-6 max-w-4xl mx-auto">
        <header>
          <h1 className="text-2xl font-semibold text-fog-silver">Profile</h1>

          <p className="mt-1 text-cloud-grey">
            Sign in to view your profile and reports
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
            Not Signed In
          </h2>

          <p className="text-cloud-grey mb-6">
            Please sign in to access your profile and submitted reports.
          </p>

          <Button variant="primary" onClick={() => navigate("/login")}>
            Sign In
          </Button>
        </Card>
      </div>
    );
  }

  if (incidentsError) {
    return (
      <div className="space-y-6 max-w-4xl mx-auto">
        <header>
          <h1 className="text-2xl font-semibold text-fog-silver">Profile</h1>

          <p className="mt-1 text-cloud-grey">
            Your account overview and submitted reports
          </p>
        </header>

        <Card className="glass-surface border border-rain-mist/30 p-6">
          <Alert type="error" title="Failed to Load Reports">
            {typeof incidentsError === "string"
              ? incidentsError
              : "An unexpected error occurred while loading reports."}

            <Button variant="secondary" onClick={refresh} className="mt-3">
              Retry
            </Button>
          </Alert>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Profile Header - Hero Section */}
      <header className="relative rounded-2xl overflow-hidden glass-surface-strong border border-rain-mist/30 backdrop-blur-2xl">
        <div className="absolute inset-0 bg-gradient-to-br from-storm-navy via-rain-blue/30 to-storm-navy opacity-50" />
        <div className="relative p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
              <div className="relative flex-shrink-0">
                <div className="w-28 h-28 rounded-full glass-surface-strong border-2 border-rain-mist/40 flex items-center justify-center backdrop-blur-2xl">
                  <span className="text-4xl font-bold text-gradient select-none">
                    {initial}
                  </span>
                </div>
                {!isEditing && (
                  <Button
                    variant="ghost"
                    onClick={handleStartEditing}
                    className="absolute -bottom-2 -right-2 p-1.5 rounded-full glass-surface-strong border border-rain-mist/30 hover:bg-white/10 transition-colors"
                    aria-label="Edit profile"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                  </Button>
                )}
              </div>

              <div className="flex-1 min-w-0 text-center sm:text-left">
                {isEditing ? (
                  <form onSubmit={handleSaveProfile} className="space-y-4 w-full">
                    <div>
                      <label htmlFor="profile-name" className="label">
                        Full Name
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
                        {isSaving ? "Saving..." : "Save Changes"}
                      </Button>

                      <Button
                        type="button"
                        variant="secondary"
                        onClick={handleCancelEdit}
                        disabled={isSaving}
                        className="flex-1"
                      >
                        Cancel
                      </Button>
                    </div>
                  </form>
                ) : (
                  <>
                    <h1 className="text-3xl font-semibold text-gradient truncate">
                      {user.name}
                    </h1>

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

                    <p className="text-cloud-grey truncate mt-2 flex items-center justify-center sm:justify-start gap-2">
                      <svg className="w-4 h-4 flex-shrink-0 opacity-60" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      </svg>
                      {user.email}
                    </p>

                    <div className="mt-4 pt-4 border-t border-rain-mist/20 glass-surface rounded-xl p-4">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg glass-surface-strong flex items-center justify-center flex-shrink-0">
                            <svg className="w-5 h-5 text-sky-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                          </div>
                          <div>
                            <p className="text-xs text-cloud-grey uppercase tracking-wider">Volunteer Status</p>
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

                      {user.volunteerStatus !== "approved" &&
                        user.volunteerStatus !== "pending" &&
                        user.role !== "admin" && (
                          <Button
                            variant="ghost"
                            onClick={() => navigate("/volunteers")}
                            className="w-full sm:w-auto mt-3 sm:mt-0"
                          >
                            Apply to Volunteer
                          </Button>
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
      <Card className="glass-surface border border-rain-mist/30 p-6 space-y-6">
        {saveSuccess && (
          <Alert type="success" title="Profile Updated">
            Your profile has been successfully updated.
          </Alert>
        )}

        {saveError && (
          <Alert type="error" title="Update Failed">
            {saveError}
          </Alert>
        )}

        {/* Statistics Strip - KPI Row */}
        <div
          ref={statsSectionRef}
          className="grid grid-cols-3 gap-4"
          role="region"
          aria-label="Profile statistics"
        >
          <StatCard
            label="Total Reports"
            value={reportCount}
            accentColor="text-sky-400"
            gradient="from-sky-400 to-rain-mist"
            isVisible={isStatsVisible}
            prefersReducedMotion={prefersReducedMotion}
            delay={0}
          />
          <StatCard
            label="Pending Review"
            value={pendingCount}
            accentColor="text-sky-400"
            gradient="from-sky-400 to-blue-400"
            isVisible={isStatsVisible}
            prefersReducedMotion={prefersReducedMotion}
            delay={100}
          />
          <StatCard
            label="Resolved"
            value={resolvedCount}
            accentColor="text-cyan-400"
            gradient="from-cyan-400 to-sky-400"
            isVisible={isStatsVisible}
            prefersReducedMotion={prefersReducedMotion}
            delay={200}
          />
        </div>

        {/* Charts Panel - Merged into single glass surface */}
        {(statusDistribution.length > 0 ||
          reportsPerMonth.some((month) => month.count > 0)) && (
          <div className="glass-surface-strong border border-rain-mist/30 rounded-2xl p-6 space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Status Distribution - Pie/Donut Chart */}
              <div className="space-y-4">
                <h3 className="text-lg font-medium text-fog-silver flex items-center gap-2">
                  <svg className="w-5 h-5 text-rain-mist" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z" />
                  </svg>
                  Status Distribution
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
              <div className="space-y-4">
                <h3 className="text-lg font-medium text-fog-silver flex items-center gap-2">
                  <svg className="w-5 h-5 text-rain-mist" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                  Reports Per Month
                </h3>

                <div className="h-72" style={{ minHeight: "280px" }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={reportsPerMonth} layout="vertical">
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="rgba(169, 197, 216, 0.1)"
                        vertical={false}
                      />

                      <YAxis
                        type="category"
                        dataKey="month"
                        tick={{
                          fill: "#c1d0da",
                          fontSize: 11,
                        }}
                        axisLine={false}
                        tickLine={false}
                        width={60}
                      />

                      <XAxis
                        type="number"
                        tick={{
                          fill: "#c1d0da",
                          fontSize: 11,
                        }}
                        axisLine={false}
                        tickLine={false}
                      />

                      <Tooltip content={<CustomTooltip />} />

                      <Bar
                        dataKey="count"
                        name="Reports"
                        fill={
                          `url(#barGradient)`
                        }
                        radius={[0, 4, 4, 0]}
                        maxBarSize={36}
                        isAnimationActive={!prefersReducedMotion}
                        animationBegin={200}
                        animationDuration={750}
                        animationEasing="ease-out"
                      >
                        <defs>
                          <linearGradient id="barGradient" x1="0" y1="0" x2="1" y2="0">
                            <stop offset="0%" stopColor="#405d78" />
                            <stop offset="100%" stopColor="#38bdf8" />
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
            <h3 className="text-lg font-medium text-fog-silver mb-2">No Data Yet</h3>
            <p className="text-cloud-grey">
              Submit your first incident report to see statistics and charts.
            </p>
          </div>
        )}
      </Card>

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
            My Reports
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
              Create New Report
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
              No Reports Yet
            </h3>

            <p className="text-cloud-grey mb-6">
              You haven't submitted any incident reports.
            </p>

            <Button
              variant="primary"
              onClick={() => navigate("/reports/create")}
            >
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Create Your First Report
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
  accentColor,
  gradient,
  isVisible,
  prefersReducedMotion,
  delay,
}) => (
  <div
    className={`
      group relative rounded-xl p-5 glass-surface border border-rain-mist/20
      transition-all duration-300
      ${prefersReducedMotion ? "transition-none" : ""}
    `}
    style={{
      borderTop: "3px solid",
      borderTopColor: `var(--tw-gradient-from)`,
    }}
  >
    <div className="absolute inset-0 bg-gradient-to-r" style={{
      background: `linear-gradient(to right, ${gradient.replace("from-", "").replace("to-", "")})`,
      opacity: 0.08,
      borderRadius: "inherit",
      pointerEvents: "none",
    }} />
    <div className="relative">
      <p className={`text-4xl font-semibold tabular-nums ${accentColor}`}>
        <CountUpNumber
          targetValue={value}
          isVisible={isVisible}
          prefersReducedMotion={prefersReducedMotion}
          delay={delay}
        />
      </p>
      <p className="text-xs text-cloud-grey uppercase tracking-wider mt-1.5">
        {label}
      </p>
    </div>
  </div>
);

/* ===== ReportCard Component ===== */
const ReportCard = ({
  incident,
  config,
  typeColorClass,
  firstImageUrl,
  prefersReducedMotion,
}) => {
  const status = incident.status ?? "Pending";

  return (
    <Link
      to={`/reports/${incident.id}`}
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
            alt={incident.title ?? "Incident"}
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
            {incident.type
              ? incident.type.charAt(0).toUpperCase() + incident.type.slice(1).replace("-", " ")
              : "Unknown"}
          </span>
        </div>

        {/* Status badge overlay */}
        <div className="absolute top-3 right-3">
          <Badge variant={status.toLowerCase()} className="text-xs">
            {config.label}
          </Badge>
        </div>

        {/* Gradient overlay bottom */}
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-storm-navy/80 to-transparent pointer-events-none" />
      </div>

      {/* Content Area */}
      <div className="flex flex-col flex-1 p-4">
        <h3 className="text-lg font-semibold text-fog-silver mb-2 line-clamp-2 group-hover:text-rain-mist transition-colors">
          {incident.title ?? "Untitled Incident"}
        </h3>

        <div className="flex items-center gap-2 mb-2 text-sm text-cloud-grey">
          <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
          <span className="truncate">{incident.location ?? "Unknown location"}</span>
        </div>

        <div className="flex items-center gap-2 text-sm text-cloud-grey mt-auto pt-3 border-t border-rain-mist/20">
          <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2-2v12a2 2 0 002 2z" />
          </svg>
          <span className="font-mono text-fog-silver">
            {incident.createdAt
              ? new Date(incident.createdAt).toLocaleDateString("en-US", {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                })
              : "Unknown date"}
          </span>
        </div>

        {/* View Details indicator */}
        <div className="mt-3 flex items-center justify-between text-xs text-cloud-grey opacity-0 group-hover:opacity-100 transition-opacity">
          <span className="font-mono">#{incident.id}</span>
          <span className="flex items-center gap-1 text-rain-mist font-medium">
            View Details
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