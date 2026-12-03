import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import Button from '../../components/common/Button';
import MapOverview from './MapOverview';
import WeatherWidget from './WeatherWidget';
import { Activity, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const Dashboard = () => {
  const navigate = useNavigate();
  const { t } = useTranslation(['dashboard', 'common']);
  const { isAuthenticated, isAdmin } = useAuth();

  return (
    <div className="dashboard-page space-y-6">
      <header className="dashboard-heading flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="dashboard-title-row">
            <h1 className="text-2xl font-semibold text-fog-silver">{t('title')}</h1>
            <span className="dashboard-brand-badge">
              <Activity aria-hidden="true" size={14} />
              {t('common:brandName')}
            </span>
          </div>
          <p className="mt-1 text-cloud-grey">
            {t('subtitle')}
          </p>
        </div>
        {!isAdmin && (
          <Button
            variant="primary"
            className="dashboard-create-report"
            onClick={() => {
              if (!isAuthenticated) {
                navigate('/login');
              } else {
                navigate('/reports/create');
              }
            }}
          >
            <Plus aria-hidden="true" size={18} />
            {t('createReport')}
          </Button>
        )}
      </header>

      <div className="dashboard-content grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-3"><MapOverview embedded /></div>
        <div className="lg:col-span-1"><WeatherWidget /></div>
      </div>
    </div>
  );
};

export default Dashboard;