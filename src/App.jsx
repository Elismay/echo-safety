import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import MainLayout from './components/layout/MainLayout';
import Dashboard from './pages/dashboard/Dashboard';
import { IncidentsProvider } from './context/IncidentsContext.jsx';
import Reports from './pages/dashboard/Reports';
import IncidentDetails from './pages/dashboard/IncidentDetails';
import CreateReport from './pages/dashboard/CreateReport';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import { useAuth } from './hooks/useAuth';

// GuestRoute: redirects authenticated users to dashboard
const GuestRoute = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return null;
  }

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

// ProtectedRoute: redirects unauthenticated users to login
const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return null;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return children;
};

function App() {
  return (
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
            <Route path="reports" element={<Reports />} />
            <Route
              path="reports/create"
              element={
                <ProtectedRoute>
                  <CreateReport />
                </ProtectedRoute>
              }
            />
            <Route path="reports/:id" element={<IncidentDetails />} />
            <Route path="map" element={<h1 className="text-2xl font-semibold text-fog-silver">Map</h1>} />
            <Route path="assistance" element={<h1 className="text-2xl font-semibold text-fog-silver">Assistance</h1>} />
            <Route path="volunteers" element={<h1 className="text-2xl font-semibold text-fog-silver">Volunteers</h1>} />
            <Route path="notifications" element={<h1 className="text-2xl font-semibold text-fog-silver">Notifications</h1>} />
            <Route path="settings" element={<h1 className="text-2xl font-semibold text-fog-silver">Settings</h1>} />
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </IncidentsProvider>
  );
}

export default App;