import { useState, useEffect, useCallback } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { useNotifications } from "../../context/notificationsContext";
import { useTranslation } from "react-i18next";
import { CloudSun } from "lucide-react";
import Logo from "../common/Logo";
import {
  DashboardIcon,
  HomeIcon,
  ReportsIcon,
  MapIcon,
  AssistanceIcon,
  VolunteersIcon,
  NotificationsIcon,
  SettingsIcon,
  HamburgerIcon,
  CloseIcon,
  LoginIcon,
  UserIcon,
  LogoutIcon,
} from "../icons/SidebarIcons";
import {
  canAccessVolunteerWorkspace,
  isApprovedVolunteer,
  PERMISSIONS,
  hasPermission,
} from "../../utils/permissions";
const navigation = [
  { path: "/home", labelKey: "home", icon: HomeIcon, public: true },
  {
    path: "/admin",
    labelKey: "adminDashboard",
    icon: DashboardIcon,
    permission: PERMISSIONS.USERS_VIEW,
  },
  {
    path: "/admin/users",
    labelKey: "userManagement",
    icon: UserIcon,
    permission: PERMISSIONS.USERS_VIEW,
  },
  {
    path: "/admin/reports",
    labelKey: "adminReports",
    icon: ReportsIcon,
    permission: PERMISSIONS.INCIDENTS_MANAGE,
  },
  {
    path: "/admin/volunteers",
    labelKey: "volunteerManagement",
    icon: VolunteersIcon,
    permission: PERMISSIONS.VOLUNTEERS_VIEW,
  },
  { path: "/reports", labelKey: "reports", icon: ReportsIcon, public: true },
  { path: "/map", labelKey: "map", icon: MapIcon, public: true },
  { path: "/weather", labelKey: "weather", icon: CloudSun, public: true },
  {
    path: "/assistance",
    labelKey: "assistance",
    icon: AssistanceIcon,
    public: false,
  },
  {
    path: "/volunteers",
    labelKey: "volunteers",
    icon: VolunteersIcon,
    userOnly: true,
  },
  {
    path: "/notifications",
    labelKey: "notifications",
    icon: NotificationsIcon,
    public: false,
  },
  { path: "/settings", labelKey: "settings", icon: SettingsIcon, public: true },
];

const Sidebar = ({
  className = "",
  isOpen,
  onOpenChange,
}) => {
  const [isMobile, setIsMobile] = useState(() => window.innerWidth < 1024);
  const { user, isAuthenticated, logout, isLoading } = useAuth();
  const { unreadCount } = useNotifications();
  const navigate = useNavigate();
  const { t } = useTranslation(["common", "dashboard"]);

  useEffect(() => {
    const checkMobile = () => {
      const mobile = window.innerWidth < 1024;
      setIsMobile(mobile);
      if (!mobile) {
        onOpenChange(false);
      }
    };
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, [onOpenChange]);

  const handleClose = useCallback(() => onOpenChange(false), [onOpenChange]);

  const handleToggle = useCallback(
    () => onOpenChange(!isOpen),
    [isOpen, onOpenChange],
  );

  const handleKeyDown = useCallback(
    (event) => {
      if (event.key === "Escape" && isOpen) {
        handleClose();
      }
    },
    [isOpen, handleClose],
  );

  useEffect(() => {
    if (isOpen) {
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, handleKeyDown]);

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/");
    } catch (err) {
      console.error("Logout failed:", err);
    }
  };

  const sidebarId = "sidebar-navigation";
  const renderMobileToggle = (id, className) => (
    <button
      type="button"
      onClick={handleToggle}
      id={id}
      className={`${className} ${
        isOpen
          ? "pointer-events-none scale-75 opacity-0"
          : "border-rain-mist/20 bg-[#10243A]/90 hover:border-rain-mist/40 hover:bg-[#18344C]/95"
      }`}
      aria-label={isOpen ? t("navigation.close") : t("navigation.open")}
      aria-expanded={isOpen}
      aria-controls={sidebarId}
    >
      <span className="relative flex h-6 w-6 items-center justify-center">
        {isOpen ? (
          <CloseIcon className="h-5 w-5" />
        ) : (
          <HamburgerIcon className="h-5 w-5" />
        )}
        {!isOpen && (
          <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full border border-[#10243A] bg-rain-mist shadow-[0_0_10px_rgba(169,197,216,0.7)]" />
        )}
      </span>
    </button>
  );

  const renderNavigation = () => (
    <nav
      aria-label={t("navigation.sidebarLabel")}
      className="scroll-area scroll-area--hidden-scrollbar flex-1 overflow-y-auto px-4 py-2"
    >
      <ul className="space-y-1" role="list">
        {navigation
          .filter((item) => {
            if (item.permission) return hasPermission(user, item.permission);
            if (item.path === "/assistance") {
              return isAuthenticated && canAccessVolunteerWorkspace(user);
            }
            if (item.userOnly) {
              return (
                isAuthenticated &&
                user?.role === "user" &&
                !(item.path === "/volunteers" && isApprovedVolunteer(user))
              );
            }
            return item.public || isAuthenticated;
          })
          .map((item) => {
            const isVisitorSettings = item.path === "/settings" && !isAuthenticated;

            return (
              <li key={item.path}>
                <NavLink
                  to={item.path}
                  end={item.path === "/admin"}
                  onClick={handleClose}
                  className={({ isActive }) =>
                    `
                      flex items-center gap-3 px-3 py-2.5 rounded-xl
                      text-sm font-medium transition-colors
                      ${isVisitorSettings ? "-ml-1" : ""}
                      ${
                        isActive
                        ? "sidebar-nav-link--active bg-white/10 text-fog-silver border border-white/30 backdrop-blur-xl shadow-[inset_3px_0_0_#A9C5D8,inset_0_1px_0_rgba(255,255,255,0.12),0_8px_24px_rgba(4,15,28,0.22)]"
                          : "text-cloud-grey border border-transparent hover:text-fog-silver hover:bg-white/5 hover:border-white/15"
                      }
                    `.trim()
                  }
                >
                  <item.icon className="w-5 h-5 flex-shrink-0" />
                  <span className={`flex-1 ${isVisitorSettings ? "whitespace-nowrap" : ""}`}>
                    {t(`navigation.${item.labelKey}`)}
                  </span>
                  {item.path === "/notifications" && unreadCount > 0 && (
                    <span
                      className="min-w-5 rounded-full border border-sky-200/50 bg-sky-300 px-1.5 py-0.5 text-center text-xs font-bold text-storm-navy shadow-[0_0_12px_rgba(125,211,252,0.42)]"
                      aria-label={t("notifications:unreadCount", { count: unreadCount })}
                    >
                      {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                  )}
                </NavLink>
              </li>
            );
          })}
      </ul>
    </nav>
  );

  const getUserRoleLabel = () => {
    if (!user) return "";
    if (user.role === "admin") return t("role.admin");
    if (user.role === "operations_manager") return t("role.operationsManager");
    if (user.volunteerStatus === "approved") return t("role.volunteer");
    return t("role.user");
  };

  const renderAuthSection = () => {
    if (isLoading) {
      return (
        <div className="px-4 py-3 space-y-2 border-b border-rain-mist/30">
          <div className="h-8 w-3/4 animate-pulse bg-white/10 rounded" />
          <div className="h-8 w-1/2 animate-pulse bg-white/10 rounded" />
        </div>
      );
    }

    if (!isAuthenticated) {
      return (
        <div className="px-4 py-2 space-y-1 border-b border-rain-mist/30">
          <NavLink
            to="/login"
            onClick={handleClose}
            className={({ isActive }) =>
              `
                flex items-center gap-3 px-3 py-2.5 rounded-xl
                text-sm font-medium transition-colors
                ${
                  isActive
                    ? "sidebar-nav-link--active bg-white/10 text-fog-silver border border-white/30 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_8px_24px_rgba(4,15,28,0.22)]"
                    : "text-cloud-grey border border-transparent hover:text-fog-silver hover:bg-white/5 hover:border-white/15"
                }
              `.trim()
            }
          >
            <LoginIcon className="w-5 h-5 flex-shrink-0" />
            <span>{t("actions.login")}</span>
          </NavLink>
        </div>
      );
    }

    // Authenticated user
    return (
      <div className="px-4 py-3 border-b border-rain-mist/30">
        {user?.role === "admin" ? (
          <NavLink
            to="/admin"
            onClick={handleClose}
            className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-fog-silver hover:text-rain-mist hover:bg-white/5 transition-colors"
          >
            <UserIcon className="w-5 h-5 text-rain-mist flex-shrink-0" />
            <span>{t("role.admin")}</span>
          </NavLink>
        ) : user?.role === "operations_manager" ? (
          <NavLink
            to="/admin/reports"
            onClick={handleClose}
            className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-fog-silver hover:text-rain-mist hover:bg-white/5 transition-colors"
          >
            <UserIcon className="w-5 h-5 text-rain-mist flex-shrink-0" />
            <span>{t("role.operationsManager")}</span>
          </NavLink>
        ) : (
          <NavLink
            to="/profile"
            onClick={handleClose}
            className="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-white/5"
          >
            <div className="w-9 h-9 rounded-full border border-white/15 bg-white/10 backdrop-blur-md flex items-center justify-center flex-shrink-0">
              <UserIcon className="w-5 h-5 text-rain-mist" />
            </div>

            <div className="min-w-0">
              <span className="block truncate text-sm font-medium text-fog-silver">
                {user?.name}
              </span>

              <p className="text-xs text-cloud-grey truncate capitalize">
                {getUserRoleLabel()}
              </p>
            </div>
          </NavLink>
        )}
      </div>
    );
  };

  const renderFooter = () => {
    if (!isAuthenticated) return null;

    return (
      <footer className="mt-auto p-4 border-t border-rain-mist/30">
        <button
          type="button"
          onClick={handleLogout}
          disabled={isLoading}
          className={`
              flex items-center gap-3 w-full px-3 py-2.5 rounded-lg
              text-sm font-medium transition-colors
              text-cloud-grey hover:text-red-400 hover:bg-red-400/10
              disabled:opacity-50 disabled:cursor-not-allowed
            `.trim()}
        >
          <LogoutIcon className="w-5 h-5 flex-shrink-0" />
          {t("actions.logout")}
        </button>
      </footer>
    );
  };

  return (
    <>
      {isMobile && isOpen && (
        <div
          className="app-sidebar-backdrop fixed inset-0 z-40 bg-storm-navy/50 backdrop-blur-sm"
          onClick={handleClose}
          aria-hidden="true"
        />
      )}

      <aside
        id={sidebarId}
        className={`
            app-sidebar sidebar-glass scroll-area scroll-area--hidden-scrollbar flex flex-col
            ${isMobile ? "transform transition-transform duration-300" : ""}
            ${isMobile ? (isOpen ? "translate-x-0" : "-translate-x-full rtl:translate-x-full") : ""}
            ${className}
          `.trim()}
        aria-hidden={isMobile && !isOpen}
        inert={isMobile && !isOpen}
      >
        <div className="flex flex-col h-full">
          <header
            className={`
              flex items-center justify-between gap-3 px-4 py-3 lg:px-2 border-b border-rain-mist/30
              ${isMobile ? "relative" : ""}
            `}
          >
            <div className="flex min-w-0 items-center gap-3">
              <Logo
                className={`${isMobile ? "w-[168px]" : "w-[220px]"} h-auto`}
              />
            </div>
            {isMobile && (
              <button
                type="button"
                onClick={handleClose}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-rain-mist/25 bg-rain-mist/10 text-fog-silver shadow-[0_10px_30px_rgba(4,15,28,0.28)] backdrop-blur-xl transition-all duration-200 hover:border-rain-mist/45 hover:bg-rain-mist/15 active:scale-95"
                aria-label={t("navigation.close")}
                aria-controls={sidebarId}
              >
                <CloseIcon className="h-5 w-5" />
              </button>
            )}
          </header>

          {/* Auth section */}
          {renderAuthSection()}

          {renderNavigation()}

          {renderFooter()}
        </div>
      </aside>

      {isMobile && (
        <>
          {renderMobileToggle(
            "sidebar-toggle",
            "fixed top-4 start-4 z-[60] lg:hidden flex h-11 w-11 items-center justify-center rounded-2xl border text-fog-silver shadow-[0_14px_38px_rgba(4,15,28,0.38)] backdrop-blur-2xl transition-all duration-300",
          )}
        </>
      )}
    </>
  );
};

export default Sidebar;
