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

const BAR_COLOR = "#405d78";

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
}) => {
  const safeTarget = Number.isFinite(targetValue) ? targetValue : 0;
  const [displayValue, setDisplayValue] = useState(0);
  const currentValueRef = useRef(0);
  const rafIdRef = useRef(null);

  useEffect(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }

    if (prefersReducedMotion || !isVisible) {
      return;
    }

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

    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, [safeTarget, isVisible, prefersReducedMotion, duration]);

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

  // Synchronize editName with user.name outside active editing without setTimeout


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
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-fog-silver">Profile</h1>

          <p className="mt-1 text-cloud-grey">
            Your account overview and submitted reports
          </p>
        </div>

        {!isEditing && (
          <Button variant="secondary" onClick={handleStartEditing}>
            Edit Profile
          </Button>
        )}
      </header>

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

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
          <div className="flex-shrink-0">
            <div
              className="w-20 h-20 rounded-full bg-rain-blue/30 border-2 border-rain-mist/30 flex items-center justify-center font-bold text-2xl text-fog-silver select-none"
              aria-label={user.name ?? "User"}
            >
              {initial}
            </div>
          </div>

          <div className="flex-1 min-w-0 space-y-3">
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
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="text-xl font-semibold text-fog-silver truncate">
                    {user.name}
                  </h2>

                  <Badge
                    variant={user.role === "admin" ? "verified" : "pending"}
                    className="text-xs"
                  >
                    {getUserRoleLabel()}
                  </Badge>
                </div>

                <p className="text-cloud-grey truncate">{user.email}</p>

                <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-rain-mist/20">
                  <span className="text-sm text-cloud-grey">
                    Volunteer Status:
                  </span>

                  <Badge
                    variant={getVolunteerStatusVariant()}
                    className="text-xs"
                  >
                    {getVolunteerStatusLabel()}
                  </Badge>

                  {user.volunteerStatus !== "approved" &&
                    user.volunteerStatus !== "pending" &&
                    user.role !== "admin" && (
                      <Button
                        variant="ghost"
                        onClick={() => navigate("/volunteers")}
                      >
                        Apply to Volunteer
                      </Button>
                    )}
                </div>
              </>
            )}
          </div>
        </div>

        <div
          ref={statsSectionRef}
          className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-rain-mist/20"
        >
          <div className="text-center p-4 glass-surface rounded-xl">
            <p className="text-2xl font-semibold text-fog-silver tabular-nums">
              <CountUpNumber
                targetValue={reportCount}
                isVisible={isStatsVisible}
                prefersReducedMotion={prefersReducedMotion}
              />
            </p>

            <p className="text-sm text-cloud-grey mt-1">Total Reports</p>
          </div>

          <div className="text-center p-4 glass-surface rounded-xl">
            <p className="text-2xl font-semibold text-sky-400 tabular-nums">
              <CountUpNumber
                targetValue={pendingCount}
                isVisible={isStatsVisible}
                prefersReducedMotion={prefersReducedMotion}
              />
            </p>

            <p className="text-sm text-cloud-grey mt-1">Pending Review</p>
          </div>

          <div className="text-center p-4 glass-surface rounded-xl">
            <p className="text-2xl font-semibold text-cyan-400 tabular-nums">
              <CountUpNumber
                targetValue={resolvedCount}
                isVisible={isStatsVisible}
                prefersReducedMotion={prefersReducedMotion}
              />
            </p>

            <p className="text-sm text-cloud-grey mt-1">Resolved</p>
          </div>
        </div>

        {(statusDistribution.length > 0 ||
          reportsPerMonth.some((month) => month.count > 0)) && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-4 border-t border-rain-mist/20">
            <Card
              className="glass-surface border border-rain-mist/30 p-4 space-y-4"
              padding={false}
            >
              <h3 className="text-lg font-medium text-fog-silver px-4">
                Status Distribution
              </h3>

              <div className="h-64 px-4">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusDistribution}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={2}
                      dataKey="value"
                      nameKey="name"
                      label={({ name, percent }) =>
                        `${name} ${(percent * 100).toFixed(0)}%`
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
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card
              className="glass-surface border border-rain-mist/30 p-4 space-y-4"
              padding={false}
            >
              <h3 className="text-lg font-medium text-fog-silver px-4">
                Reports Per Month
              </h3>

              <div className="h-64 px-4">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={reportsPerMonth}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(169, 197, 216, 0.15)"
                      horizontal={false}
                    />

                    <XAxis
                      dataKey="month"
                      tick={{
                        fill: "#c1d0da",
                        fontSize: 11,
                      }}
                      axisLine={false}
                      tickLine={false}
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

                    <Tooltip content={<CustomTooltip />} />

                    <Bar
                      dataKey="count"
                      name="Reports"
                      fill={BAR_COLOR}
                      radius={[4, 4, 0, 0]}
                      maxBarSize={40}
                      isAnimationActive={!prefersReducedMotion}
                      animationBegin={200}
                      animationDuration={750}
                      animationEasing="ease-out"
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>
        )}
      </Card>

      <section aria-labelledby="my-reports-heading">
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <h2
            id="my-reports-heading"
            className="text-xl font-semibold text-fog-silver"
          >
            My Reports
          </h2>

          {reportCount > 0 && (
            <Button
              variant="secondary"
              onClick={() => navigate("/reports/create")}
            >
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
                <Card
                  key={incident.id}
                  className="flex flex-col h-full glass-surface border border-rain-mist/30 !bg-[#182B40]/95 !border-[#A9C5D8]/30 backdrop-blur-2xl"
                >
                  {firstImageUrl ? (
                    <div className="relative h-40 mb-3 rounded-t-xl overflow-hidden">
                      <img
                        src={firstImageUrl}
                        alt={incident.title ?? "Incident"}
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
                        variant={status.toLowerCase()}
                        className="shrink-0"
                      >
                        {config.label}
                      </Badge>

                      <span className="text-xs text-cloud-grey font-mono">
                        #{incident.id}
                      </span>
                    </div>

                    <h3 className="text-lg font-semibold text-fog-silver mb-2 line-clamp-2">
                      {incident.title ?? "Untitled Incident"}
                    </h3>

                    <div className="flex items-center gap-2 mb-2">
                      <span
                        className={`w-3 h-3 rounded-full ${typeColorClass}`}
                        aria-label={`Type: ${incident.type ?? "Unknown"}`}
                      />

                      <span className="text-sm text-cloud-grey capitalize">
                        {incident.type
                          ? incident.type.charAt(0).toUpperCase() +
                            incident.type.slice(1).replace("-", " ")
                          : "Unknown"}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 mb-2">
                      <span
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: "50%",
                          backgroundColor: config.color,
                          display: "inline-block",
                        }}
                        aria-hidden="true"
                      />

                      <span className="text-sm text-cloud-grey">
                        {config.label}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-sm text-cloud-grey mb-2">
                      <svg
                        className="w-4 h-4 flex-shrink-0"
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

                      <span className="truncate">
                        {incident.location ?? "Unknown location"}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-sm text-cloud-grey mt-auto pt-2 border-t border-rain-mist/30">
                      <svg
                        className="w-4 h-4 flex-shrink-0"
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

                      <span className="font-mono text-fog-silver">
                        {incident.createdAt
                          ? new Date(incident.createdAt).toLocaleDateString(
                              "en-US",
                              {
                                year: "numeric",
                                month: "short",
                                day: "numeric",
                              }
                            )
                          : "Unknown date"}
                      </span>
                    </div>

                    <Link
                      to={`/reports/${incident.id}`}
                      className="btn btn-secondary w-full mt-3 text-center"
                    >
                      View Details
                    </Link>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

export default ProfileOverview;