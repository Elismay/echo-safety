import { Navigate } from 'react-router-dom';
import { useAuth } from "../hooks/useAuth";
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
export default GuestRoute;