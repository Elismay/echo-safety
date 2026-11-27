import { useState, useEffect, useCallback } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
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
  { path: "/dashboard", label: "Dashboard", icon: DashboardIcon, public: true },
  {
    path: "/admin",
    label: "Admin Dashboard",
    icon: DashboardIcon,
    adminOnly: true,
  },
  { path: "/reports", label: "Reports", icon: ReportsIcon, public: true },
  { path: "/map", label: "Map", icon: MapIcon, public: true },
  {
    path: "/assistance",
    label: "Assistance",
    icon: AssistanceIcon,
    public: true,
  },
  {
    path: "/volunteers",
    label: "Volunteers",
    icon: VolunteersIcon,
    public: true,
  },
  {
    path: "/notifications",
    label: "Notifications",
    icon: NotificationsIcon,
    public: false,
  },
  { path: "/settings", label: "Settings", icon: SettingsIcon, public: false },
];

const Sidebar = ({ className = "" }) => {
  const [isMobile, setIsMobile] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const { user, isAuthenticated, logout, isLoading } = useAuth();
  const navigate = useNavigate();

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
      aria-label="Sidebar navigation"
      className="flex-1 overflow-y-auto py-2"
    >
      <ul className="space-y-1" role="list">
        {navigation
          .filter((item) => {
            if (item.adminOnly) return user?.role === "admin";
            return item.public || (isAuthenticated && user?.role !== "admin");
          })
          .map((item) => (
            <li key={item.path}>
              <NavLink
                to={item.path}
                onClick={handleClose}
                className={({ isActive }) =>
                  `
                    flex items-center gap-3 px-3 py-2.5 rounded-lg
                    text-sm font-medium transition-colors
                    ${
                      isActive
                        ? "bg-rain-mist/20 text-rain-mist border-l-2 border-rain-mist"
                        : "text-cloud-grey hover:text-fog-silver hover:bg-rain-blue/30"
                    }
                  `.trim()
                }
              >
                <item.icon className="w-5 h-5 flex-shrink-0" />
                {item.label}
              </NavLink>
            </li>
          ))}
      </ul>
    </nav>
  );

  const getUserRoleLabel = () => {
    if (!user) return "";
    if (user.role === "admin") return "Administrator";
    if (user.volunteerStatus === "approved") return "Volunteer";
    return "User";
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
                flex items-center gap-3 px-3 py-2.5 rounded-lg
                text-sm font-medium transition-colors
                ${
                  isActive
                    ? "bg-rain-mist/20 text-rain-mist border-l-2 border-rain-mist"
                    : "text-cloud-grey hover:text-fog-silver hover:bg-rain-blue/30"
                }
              `.trim()
            }
          >
            <LoginIcon className="w-5 h-5 flex-shrink-0" />
            Log In
          </NavLink>
        </div>
      );
    }

    // Authenticated user
    return (
      <div className="px-4 py-3 border-b border-rain-mist/30">
        {user?.role === "admin" ? (
          <div className="flex items-center gap-3 px-3 py-2">
            <UserIcon className="w-5 h-5 text-rain-mist flex-shrink-0" />
            <span className="text-sm font-medium text-fog-silver">
              Administrator
            </span>
          </div>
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
            Echo Safety v1.0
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
          Log Out
        </button>
        <div className="mt-3 text-xs text-cloud-grey text-center">
          Echo Safety v1.0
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
            fixed left-0 top-0 h-full w-64 z-50
            glass-surface-strong border-r border-rain-mist/30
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
              flex items-center justify-between p-4 border-b border-rain-mist/30
              ${isMobile ? "relative" : ""}
            `}
          >
            <div className="flex items-center gap-3">
              <svg
                width="280"
                height="61"
                viewBox="0 0 220 48"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
                className="flex-shrink-0"
              >
                <defs>
                  <linearGradient
                    id="echoGrad"
                    x1="0"
                    y1="0"
                    x2="40"
                    y2="40"
                    gradientUnits="userSpaceOnUse"
                  >
                    <stop offset="0%" stopColor="#38BDF8" />
                    <stop offset="100%" stopColor="#1D4ED8" />
                  </linearGradient>
                </defs>
                <rect
                  x="4"
                  y="4"
                  width="40"
                  height="40"
                  rx="10"
                  fill="url(#echoGrad)"
                />
                <path
                  d="M29 14.5C27.2 13.5 25.1 13 23 13C16.9249 13 12 17.9249 12 24C12 30.0751 16.9249 35 23 35C25.1 35 27.2 34.5 29 33.5"
                  stroke="#0F172A"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
                <path
                  d="M26.5 18.5C25.5 17.9 24.3 17.5 23 17.5C19.4101 17.5 16.5 20.4101 16.5 24C16.5 27.5899 19.4101 30.5 23 30.5C24.3 30.5 25.5 30.1 26.5 29.5"
                  stroke="#0F172A"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <circle cx="23.5" cy="24" r="2.8" fill="#0F172A" />
                <path
                  d="M31.5 19.5C32.8 20.7 33.5 22.3 33.5 24C33.5 25.7 32.8 27.3 31.5 28.5"
                  stroke="#E0F2FE"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <text
                  x="56"
                  y="31"
                  fill="#f8fafc"
                  fontFamily=" DM Sans,system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
                  fontSize="21"
                  fontWeight="750"
                  letterSpacing="-0.3"
                >
                  Echo Safety
                </text>
              </svg>
            </div>
            {isMobile && (
              <button
                type="button"
                onClick={handleClose}
                className="p-2 rounded-lg text-cloud-grey hover:text-fog-silver hover:bg-white/5 transition-colors"
                aria-label="Close sidebar"
                aria-controls={sidebarId}
              >
                <CloseIcon className="w-5 h-5" />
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
          className="fixed top-20 left-4 z-40 lg:hidden p-3 rounded-full glass-surface-strong shadow-xl text-fog-silver hover:text-rain-mist transition-colors"
          aria-label={isOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={isOpen}
          aria-controls={sidebarId}
        >
          {isOpen ? (
            <CloseIcon className="w-6 h-6" />
          ) : (
            <HamburgerIcon className="w-6 h-6" />
          )}
        </button>
      )}
    </>
  );
};

export default Sidebar;
