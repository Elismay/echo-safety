import Button from '../../components/common/Button';
import MapOverview from './MapOverview';
import WeatherWidget from './WeatherWidget';

const Dashboard = () => {
  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-fog-silver">Emergency Overview</h1>
          <p className="mt-1 text-cloud-grey">
            Monitor active incidents, weather conditions, and coordinate response efforts across the region.
          </p>
        </div>
        <Button variant="primary">Create Report</Button>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-3"><MapOverview /></div>
        <div className="lg:col-span-1"><WeatherWidget /></div>
      </div>
    </div>
  );
};

export default Dashboard;