import { Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { canAccessVolunteerWorkspace } from '../utils/permissions';

const VolunteerRoute = ({ children }) => {
  const { user, isLoading } = useAuth();

  if (isLoading) return null;
  if (canAccessVolunteerWorkspace(user)) return children;

  return <Navigate to="/volunteers" replace />;
};

export default VolunteerRoute;
