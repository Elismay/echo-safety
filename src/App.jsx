import { lazy, Suspense, useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AnimatePresence, useReducedMotion } from "framer-motion";
import MainLayout from "./components/layout/MainLayout";
import Dashboard from "./pages/dashboard/Dashboard";
import { IncidentsProvider } from "./context/IncidentsContext.jsx";
import Reports from "./pages/dashboard/Reports";
import IncidentDetails from "./pages/dashboard/IncidentDetails";
import CreateReport from "./pages/dashboard/CreateReport";
import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";
import ProtectedRoute from "./routes/ProtectedRoute";
import GuestRoute from "./routes/GuestRoute";
import ProfileOverview from "./pages/dashboard/ProfileOverview";
import EditReport from "./pages/dashboard/EditReport";
import AdminRoute from "./routes/AdminRoute";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminReports from "./pages/admin/AdminReports";
import Notifications from "./pages/dashboard/Notifications";
import { useAuth } from "./hooks/useAuth";
import Preloader from "./components/common/Preloader";
import Settings from "./pages/dashboard/Settings";
import MapOverview from "./pages/dashboard/MapOverview";
import Weather from "./pages/dashboard/Weather";

const Volunteers = lazy(() => import("./pages/dashboard/Volunteers"));
const Assistance = lazy(() => import("./pages/dashboard/Assistance"));
const AdminVolunteers = lazy(() => import("./pages/admin/AdminVolunteers"));

const ProfileRoute = () => {
  const { isAuthenticated, isAdmin, isLoading } = useAuth();

  if (isLoading) return null;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (isAdmin) return <Navigate to="/admin" replace />;

  return <ProfileOverview />;
};

const ReportCreationRoute = () => {
  const { user, isLoading } = useAuth();

  if (isLoading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'user') return <Navigate to="/dashboard" replace />;

  return <CreateReport />;
};

function App() {
  const shouldReduceMotion = useReducedMotion();
  const [isPreloading, setIsPreloading] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(
      () => setIsPreloading(false),
      shouldReduceMotion ? 150 : 1800,
    );

    return () => window.clearTimeout(timer);
  }, [shouldReduceMotion]);

  return (
    <>
      <AnimatePresence mode="wait">
        {isPreloading && <Preloader key="preloader" />}
      </AnimatePresence>
      <IncidentsProvider>
        <BrowserRouter>
          <Suspense
            fallback={
              <div
                className="flex min-h-[50vh] items-center justify-center text-sm text-cloud-grey"
                role="status"
              >
                Loading page...
              </div>
            }
          >
          <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />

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
          <Route element={<MainLayout />}>
            <Route path="dashboard" element={<Dashboard />} />
            <Route
              path="admin"
              element={
                <AdminRoute>
                  <AdminDashboard />
                </AdminRoute>
              }
            />
            <Route
              path="admin/reports"
              element={
                <AdminRoute>
                  <AdminReports />
                </AdminRoute>
              }
            />
            <Route
              path="admin/volunteers"
              element={
                <AdminRoute>
                  <AdminVolunteers />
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
                  <Assistance />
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
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
          </Suspense>
        </BrowserRouter>
      </IncidentsProvider>
    </>
  );
}

export default App;
