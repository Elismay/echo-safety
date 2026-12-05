import { lazy, useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import MainLayout from "./components/layout/MainLayout";
import Preloader from "./components/common/Preloader";
import WeatherBackground from "./components/common/WeatherBackground";
import { AnimatePresence } from "framer-motion";
import { IncidentsProvider } from "./context/IncidentsContext.jsx";
import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";
import ProtectedRoute from "./routes/ProtectedRoute";
import GuestRoute from "./routes/GuestRoute";
import AdminRoute from "./routes/AdminRoute";
import VolunteerRoute from "./routes/VolunteerRoute";
import { useAuth } from "./hooks/useAuth";
import {
  hasSeenInitialSplash,
  markInitialSplashSeen,
} from "./services/appStartupService";
import { PERMISSIONS } from "./utils/permissions";

const FIRST_LAUNCH_SPLASH_DURATION_MS = 1800;

const Dashboard = lazy(() => import("./pages/dashboard/Dashboard"));
const Reports = lazy(() => import("./pages/dashboard/Reports"));
const IncidentDetails = lazy(() => import("./pages/dashboard/IncidentDetails"));
const CreateReport = lazy(() => import("./pages/dashboard/CreateReport"));
const EditReport = lazy(() => import("./pages/dashboard/EditReport"));
const ProfileOverview = lazy(() => import("./pages/dashboard/ProfileOverview"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const AdminReports = lazy(() => import("./pages/admin/AdminReports"));
const MapOverview = lazy(() => import("./pages/dashboard/MapOverview"));
const Weather = lazy(() => import("./pages/dashboard/Weather"));
const Notifications = lazy(() => import("./pages/dashboard/Notifications"));
const Settings = lazy(() => import("./pages/dashboard/Settings"));
const Volunteers = lazy(() => import("./pages/dashboard/Volunteers"));
const Assistance = lazy(() => import("./pages/dashboard/Assistance"));
const AdminVolunteers = lazy(() => import("./pages/admin/AdminVolunteers"));
const AdminUsers = lazy(() => import("./pages/admin/AdminUsers"));

const ProfileRoute = () => {
  const { isAuthenticated, isAdmin, isOperationsManager, isLoading } = useAuth();

  if (isLoading) return null;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (isAdmin) return <Navigate to="/admin" replace />;
  if (isOperationsManager) return <Navigate to="/admin/reports" replace />;

  return <ProfileOverview />;
};

const ReportCreationRoute = () => {
  const { user, isLoading } = useAuth();

  if (isLoading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'user') return <Navigate to="/home" replace />;

  return <CreateReport />;
};

function App() {
  const { isLoading } = useAuth();
  const [showFirstLaunchSplash, setShowFirstLaunchSplash] = useState(
    () => !hasSeenInitialSplash(),
  );

  useEffect(() => {
    if (!showFirstLaunchSplash) return undefined;

    const timer = globalThis.setTimeout(() => {
      markInitialSplashSeen();
      setShowFirstLaunchSplash(false);
    }, FIRST_LAUNCH_SPLASH_DURATION_MS);

    return () => globalThis.clearTimeout(timer);
  }, [showFirstLaunchSplash]);

  return (
    <>
      <WeatherBackground />
      <AnimatePresence>
        {(isLoading || showFirstLaunchSplash) && (
          <Preloader key="initial-preloader" />
        )}
      </AnimatePresence>
      <BrowserRouter>
          <Routes>
          <Route path="/" element={<Navigate to="/home" replace />} />

          {/* Public routes (outside MainLayout) */}
          <Route
            path="login"
            element={
              <GuestRoute>
                <div className="app-shell app-shell--auth">
                  <Login />
                </div>
              </GuestRoute>
            }
          />
          <Route
            path="register"
            element={
              <GuestRoute>
                <div className="app-shell app-shell--auth">
                  <Register />
                </div>
              </GuestRoute>
            }
          />

          {/* Protected routes (inside MainLayout) */}
          <Route
            element={
              <IncidentsProvider>
                <MainLayout />
              </IncidentsProvider>
            }
          >
            <Route path="home" element={<Dashboard />} />
            <Route
              path="dashboard"
              element={<Navigate to="/home" replace />}
            />
            <Route
              path="admin"
              element={
                <AdminRoute permission={PERMISSIONS.USERS_VIEW}>
                  <AdminDashboard />
                </AdminRoute>
              }
            />
            <Route
              path="admin/reports"
              element={
                <AdminRoute permission={PERMISSIONS.INCIDENTS_MANAGE}>
                  <AdminReports />
                </AdminRoute>
              }
            />
            <Route
              path="admin/volunteers"
              element={
                <AdminRoute permission={PERMISSIONS.VOLUNTEERS_VIEW}>
                  <AdminVolunteers />
                </AdminRoute>
              }
            />
            <Route
              path="admin/users"
              element={
                <AdminRoute permission={PERMISSIONS.USERS_VIEW}>
                  <AdminUsers />
                </AdminRoute>
              }
            />
            <Route path="reports" element={<Reports />} />
            <Route
              path="reports/create"
              element={<ReportCreationRoute />}
            />
            <Route
              path="reports/:id/edit"
              element={
                <ProtectedRoute>
                  <EditReport />
                </ProtectedRoute>
              }
            />
            <Route path="reports/:id" element={<IncidentDetails />} />
            <Route
              path="profile"
              element={
                <ProtectedRoute>
                  <ProfileRoute />
                </ProtectedRoute>
              }
            />
            <Route
              path="map"
              element={<MapOverview />}
            />
            <Route path="weather" element={<Weather />} />
            <Route
              path="assistance"
              element={
                <ProtectedRoute>
                  <VolunteerRoute>
                    <Assistance />
                  </VolunteerRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="teams"
              element={
                <ProtectedRoute>
                  <VolunteerRoute>
                    <Navigate to="/assistance" replace />
                  </VolunteerRoute>
                </ProtectedRoute>
              }
            />
            <Route
              path="volunteers"
              element={
                <ProtectedRoute>
                  <Volunteers />
                </ProtectedRoute>
              }
            />
            <Route
              path="notifications"
              element={
                <ProtectedRoute>
                  <Notifications />
                </ProtectedRoute>
              }
            />
            <Route
              path="settings"
              element={<Settings />}
            />
          </Route>
          <Route path="*" element={<Navigate to="/home" replace />} />
          </Routes>
      </BrowserRouter>
    </>
  );
}

export default App;
