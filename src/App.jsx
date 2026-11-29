import { useEffect, useState } from "react";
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

const ProfileRoute = () => {
  const { isAuthenticated, isAdmin, isLoading } = useAuth();

  if (isLoading) return null;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (isAdmin) return <Navigate to="/admin" replace />;

  return <ProfileOverview />;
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
          <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />

          {/* Public routes (outside MainLayout) */}
          <Route
            path="login"
            element={
              <GuestRoute>
                <Login />
              </GuestRoute>
            }
          />
          <Route
            path="register"
            element={
              <GuestRoute>
                <Register />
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
            <Route path="reports" element={<Reports />} />
            <Route
              path="reports/create"
              element={
                <ProtectedRoute>
                  <CreateReport />
                </ProtectedRoute>
              }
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
              element={
                <h1 className="text-2xl font-semibold text-fog-silver">Map</h1>
              }
            />
            <Route
              path="assistance"
              element={
                <h1 className="text-2xl font-semibold text-fog-silver">
                  Assistance
                </h1>
              }
            />
            <Route
              path="volunteers"
              element={
                <h1 className="text-2xl font-semibold text-fog-silver">
                  Volunteers
                </h1>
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
              element={
                <ProtectedRoute>
                  <h1 className="text-2xl font-semibold text-fog-silver">
                    Settings
                  </h1>
                </ProtectedRoute>
              }
            />
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </BrowserRouter>
      </IncidentsProvider>
    </>
  );
}

export default App;
