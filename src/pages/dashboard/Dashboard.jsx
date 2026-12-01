import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import Button from '../../components/common/Button';
import MapOverview from './MapOverview';
import WeatherWidget from './WeatherWidget';
import { useTranslation } from 'react-i18next';

const Dashboard = () => {
  const navigate = useNavigate();
  const { t } = useTranslation('dashboard');
  const { isAuthenticated, isAdmin } = useAuth();

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-fog-silver">{t('title')}</h1>
          <p className="mt-1 text-cloud-grey">
            {t('subtitle')}
          </p>
        </div>
        {!isAdmin && (
          <Button
            variant="primary"
            onClick={() => {
              if (!isAuthenticated) {
                navigate('/login');
              } else {
                navigate('/reports/create');
              }
            }}
          >
            {t('createReport')}
          </Button>
        )}
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-3"><MapOverview /></div>
        <div className="lg:col-span-1"><WeatherWidget /></div>
      </div>
    </div>
  );
};

export default Dashboard;