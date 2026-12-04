import { createContext, useContext, useEffect } from 'react';

export const VolunteersContext = createContext(null);

export const useVolunteers = ({ loadOnMount = true } = {}) => {
  const context = useContext(VolunteersContext);
  if (!context) {
    throw new Error('useVolunteers must be used within a VolunteersProvider');
  }
  const { ensureLoaded } = context;

  useEffect(() => {
    if (loadOnMount) void ensureLoaded();
  }, [ensureLoaded, loadOnMount]);

  return context;
};
