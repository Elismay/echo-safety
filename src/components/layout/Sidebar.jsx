import { useState, useEffect, useCallback } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { useNotifications } from "../../context/notificationsContext";
import { useTranslation } from "react-i18next";
import Logo from "../common/Logo";
import {
  DashboardIcon,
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
const navigation = [
  { path: "/dashboard", labelKey: "home", icon: DashboardIcon, public: true },
  {
    path: "/admin",
    labelKey: "adminDashboard",
    icon: DashboardIcon,
    adminOnly: true,
  },
  {
    path: "/admin/volunteers",
    labelKey: "volunteerManagement",
    icon: VolunteersIcon,
    adminOnly: true,
  },
  { path: "/reports", labelKey: "reports", icon: ReportsIcon, public: true },
  { path: "/map", labelKey: "map", icon: MapIcon, public: true },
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
  { path: "/settings", labelKey: "settings", icon: SettingsIcon, public: false },
];

const Sidebar = ({ className = "" }) => {
  const [isMobile, setIsMobile] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const { user, isAuthenticated, logout, isLoading } = useAuth();
  const { unreadCount } = useNotifications();
  const navigate = useNavigate();
  const { t } = useTranslation("common");

  useEffect(() => {
    const checkMobile = () => {
      const mobile = window.innerWidth < 1024;
      setIsMobile(mobile);
      if (!mobile) {
        setIsOpen(false);
      }
    };
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  const handleClose = useCallback(() => setIsOpen(false), []);

  const handleToggle = useCallback(() => setIsOpen((prev) => !prev), []);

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

  const renderNavigation = () => (
    <nav
      aria-label={t("navigation.sidebarLabel")}
      className="flex-1 overflow-y-auto px-4 py-2"
    >
      <ul className="space-y-1" role="list">
        {navigation
          .filter((item) => {
            if (item.adminOnly) return user?.role === "admin";
            if (item.userOnly) {
              return isAuthenticated && user?.role === "user";
            }
            return item.public || isAuthenticated;
          })
          .map((item) => (
            <li key={item.path}>
              <NavLink
                to={item.path}
                onClick={handleClose}
                className={({ isActive }) =>
                  `
                    flex items-center gap-3 px-3 py-2.5 rounded-xl
                    text-sm font-medium transition-colors
                    ${
                      isActive
                        ? "bg-rain-mist/15 text-fog-silver border border-rain-mist/30 shadow-[inset_3px_0_0_#A9C5D8]"
                        : "text-cloud-grey border border-transparent hover:text-fog-silver hover:bg-rain-blue/20 hover:border-rain-mist/15"
                    }
                  `.trim()
                }
              >
                <item.icon className="w-5 h-5 flex-shrink-0" />
                <span className="flex-1">{t(`navigation.${item.labelKey}`)}</span>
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
          ))}
      </ul>
    </nav>
  );

  const getUserRoleLabel = () => {
    if (!user) return "";
    if (user.role === "admin") return t("role.admin");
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
                    ? "bg-rain-mist/15 text-fog-silver border border-rain-mist/30"
                    : "text-cloud-grey border border-transparent hover:text-fog-silver hover:bg-rain-blue/20"
                }
              `.trim()
            }
          >
            <LoginIcon className="w-5 h-5 flex-shrink-0" />
            {t("actions.login")}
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
            className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-fog-silver hover:text-rain-mist hover:bg-rain-blue/30 transition-colors"
          >
            <UserIcon className="w-5 h-5 text-rain-mist flex-shrink-0" />
            <span>{t("role.admin")}</span>
          </NavLink>
        ) : (
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-rain-blue/20 flex items-center justify-center flex-shrink-0">
              <UserIcon className="w-5 h-5 text-rain-mist" />
            </div>

            <div className="min-w-0">
              <NavLink
                to="/profile"
                onClick={handleClose}
                className="text-sm font-medium text-fog-silver truncate hover:text-rain-mist transition-colors"
              >
                {user?.name}
              </NavLink>

              <p className="text-xs text-cloud-grey truncate capitalize">
                {getUserRoleLabel()}
              </p>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderFooter = () => {
    if (!isAuthenticated) {
      return (
        <footer className="mt-auto p-4 border-t border-rain-mist/30">
          <div className="text-xs text-cloud-grey text-center">
            {t("footer.version")}
          </div>
        </footer>
      );
    }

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
        <div className="mt-3 text-xs text-cloud-grey text-center">
          {t("footer.version")}
        </div>
      </footer>
    );
  };

  return (
    <>
      {isMobile && isOpen && (
        <div
          className="fixed inset-0 z-40 bg-storm-navy/50 backdrop-blur-sm"
          onClick={handleClose}
          aria-hidden="true"
        />
      )}

      <aside
        id={sidebarId}
        className={`
            fixed start-0 top-0 h-full w-64 z-50
            bg-[#10243A]/95 backdrop-blur-2xl border-e border-rain-mist/20
            shadow-[18px_0_50px_rgba(4,15,28,0.22)]
            flex flex-col
            ${isMobile ? "transform transition-transform duration-300" : ""}
            ${isMobile ? (isOpen ? "translate-x-0" : "-translate-x-full") : ""}
            ${className}
          `.trim()}
        aria-hidden={isMobile && !isOpen}
        inert={isMobile && !isOpen}
      >
        <div className="flex flex-col h-full">
          <header
            className={`
              flex items-center justify-between gap-3 px-4 py-3 border-b border-rain-mist/30
              ${isMobile ? "relative" : ""}
            `}
          >
            <div className="flex min-w-0 items-center gap-3">
              <Logo
                className={`${isMobile ? "w-[168px]" : "w-[205px]"} h-auto`}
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
        <button
          type="button"
          onClick={handleToggle}
          id="sidebar-toggle"
          className={`fixed top-4 start-4 z-[60] lg:hidden flex h-11 w-11 items-center justify-center rounded-2xl border text-fog-silver shadow-[0_14px_38px_rgba(4,15,28,0.38)] backdrop-blur-2xl transition-all duration-300 ${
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
              <CloseIcon className="w-5 h-5" />
            ) : (
              <HamburgerIcon className="w-5 h-5" />
            )}
            {!isOpen && (
              <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full border border-[#10243A] bg-rain-mist shadow-[0_0_10px_rgba(169,197,216,0.7)]" />
            )}
          </span>
        </button>
      )}
    </>
  );
};

export default Sidebar;
