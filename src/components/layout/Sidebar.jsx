import { useState, useEffect, useCallback } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";

const navigation = [
  { path: "/dashboard", label: "Dashboard", icon: DashboardIcon },
  { path: "/reports", label: "Reports", icon: ReportsIcon },
  { path: "/map", label: "Map", icon: MapIcon },
  { path: "/assistance", label: "Assistance", icon: AssistanceIcon },
  { path: "/volunteers", label: "Volunteers", icon: VolunteersIcon },
  { path: "/notifications", label: "Notifications", icon: NotificationsIcon },
  { path: "/settings", label: "Settings", icon: SettingsIcon },
];

function DashboardIcon({ className }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z"
      />
    </svg>
  );
}

function ReportsIcon({ className }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
      />
    </svg>
  );
}

function MapIcon({ className }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M3 6.5L9 3l6 3.5L21 3v15l-6 3.5L9 18l-6 3.5V6.5zM9 3v15M15 6.5v15"
      />
    </svg>
  );
}

function AssistanceIcon({ className }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M18.364 5.636l-3.536 3.536m0 5.656l3.536 3.536M9.172 9.172L5.636 5.636m3.536 9.192l-3.536 3.536M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-5 0a4 4 0 11-8 0 4 4 0 018 0z"
      />
    </svg>
  );
}

function VolunteersIcon({ className }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
      />
    </svg>
  );
}

function NotificationsIcon({ className }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
      />
    </svg>
  );
}

function SettingsIcon({ className }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
      />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
      />
    </svg>
  );
}

function HamburgerIcon({ className }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M4 6h16M4 12h16M4 18h16"
      />
    </svg>
  );
}

function CloseIcon({ className }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M6 18L18 6M6 6l12 12"
      />
    </svg>
  );
}

// --- NEW icon components for auth section ---
function LoginIcon({ className }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1"
      />
    </svg>
  );
}

function SignUpIcon({ className }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z"
      />
    </svg>
  );
}

function UserIcon({ className }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
      />
    </svg>
  );
}

function LogoutIcon({ className }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
      />
    </svg>
  );
}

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
    <nav aria-label="Sidebar navigation" className="flex-1 overflow-y-auto py-2">
      <ul className="space-y-1" role="list">
        {navigation.map((item) => (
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
          <NavLink
            to="/register"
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
            <SignUpIcon className="w-5 h-5 flex-shrink-0" />
            Sign Up
          </NavLink>
        </div>
      );
    }

    // Authenticated user
    return (
      <div className="px-4 py-3 border-b border-rain-mist/30">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-rain-blue/20 flex items-center justify-center flex-shrink-0">
            <UserIcon className="w-5 h-5 text-rain-mist" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-fog-silver truncate">{user?.name}</p>
            <p className="text-xs text-cloud-grey truncate capitalize">
              {getUserRoleLabel()}
            </p>
          </div>
        </div>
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
            <h1 className="text-lg font-semibold text-fog-silver">
              Echo Safety
            </h1>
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