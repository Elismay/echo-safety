import { Navigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { hasPermission } from "../utils/permissions";

const AdminRoute = ({ children, permission }) => {
  const { user, isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return null;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!permission ? user?.role !== 'admin' : !hasPermission(user, permission)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

export default AdminRoute;