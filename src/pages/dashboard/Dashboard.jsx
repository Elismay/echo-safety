import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import Button from '../../components/common/Button';
import MapOverview from './MapOverview';
import WeatherWidget from './WeatherWidget';
import { mockIncidents } from '../../data/mock/incidents';

const Dashboard = () => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const incidentTypes = [
    { id: 'flood', label: 'Flood', color: 'bg-blue-500', ring: 'ring-blue-400', bg: 'bg-blue-500/20' },
    { id: 'snowfall', label: 'Snowfall', color: 'bg-indigo-500', ring: 'ring-indigo-400', bg: 'bg-indigo-500/20' },
    { id: 'landslide', label: 'Landslide', color: 'bg-amber-500', ring: 'ring-amber-400', bg: 'bg-amber-500/20' },
    { id: 'wildfire', label: 'Wildfire', color: 'bg-red-500', ring: 'ring-red-400', bg: 'bg-red-500/20' },
    { id: 'blocked-road', label: 'Blocked Road', color: 'bg-orange-500', ring: 'ring-orange-400', bg: 'bg-orange-500/20' },
    { id: 'heavy-rain', label: 'Heavy Rain', color: 'bg-sky-500', ring: 'ring-sky-400', bg: 'bg-sky-500/20' },
    { id: 'infrastructure', label: 'Infrastructure', color: 'bg-purple-500', ring: 'ring-purple-400', bg: 'bg-purple-500/20' },
  ];

  const statuses = [
    { id: 'Pending', label: 'Pending', ring: 'ring-amber-400', bg: 'bg-amber-500/20' },
    { id: 'Verified', label: 'Verified', ring: 'ring-sky-400', bg: 'bg-sky-500/20' },
    { id: 'Processing', label: 'Processing', ring: 'ring-blue-400', bg: 'bg-blue-500/20' },
    { id: 'Resolved', label: 'Resolved', ring: 'ring-cyan-400', bg: 'bg-cyan-500/20' },
    { id: 'Rejected', label: 'Rejected', ring: 'ring-red-400', bg: 'bg-red-500/20' },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-fog-silver">Emergency Overview</h1>
          <p className="mt-1 text-cloud-grey">
            Monitor active incidents, weather conditions, and coordinate response efforts across the region.
          </p>
        </div>
        <Button variant="primary" onClick={() => {
            if (!isAuthenticated) {
              navigate('/login');
            } else {
              navigate('/reports/create');
            }
          }}>Create Report</Button>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-3"><MapOverview incidents={mockIncidents} incidentTypes={incidentTypes} statuses={statuses} /></div>
        <div className="lg:col-span-1"><WeatherWidget /></div>
      </div>
    </div>
  );
};

export default Dashboard;