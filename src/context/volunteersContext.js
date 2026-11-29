import { createContext, useContext } from 'react';

export const VolunteersContext = createContext(null);

export const useVolunteers = () => {
  const context = useContext(VolunteersContext);
  if (!context) {
    throw new Error('useVolunteers must be used within a VolunteersProvider');
  }
  return context;
};
