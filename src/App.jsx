import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import MainLayout from './components/layout/MainLayout';
import Dashboard from './pages/dashboard/Dashboard';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route element={<MainLayout />}>
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="reports" element={<h1 className="text-2xl font-semibold text-fog-silver">Reports</h1>} />
          <Route path="map" element={<h1 className="text-2xl font-semibold text-fog-silver">Map</h1>} />
          <Route path="assistance" element={<h1 className="text-2xl font-semibold text-fog-silver">Assistance</h1>} />
          <Route path="volunteers" element={<h1 className="text-2xl font-semibold text-fog-silver">Volunteers</h1>} />
          <Route path="notifications" element={<h1 className="text-2xl font-semibold text-fog-silver">Notifications</h1>} />
          <Route path="settings" element={<h1 className="text-2xl font-semibold text-fog-silver">Settings</h1>} />
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;