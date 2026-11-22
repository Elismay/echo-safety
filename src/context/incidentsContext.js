import { createContext, useContext } from 'react';

export const IncidentsContext = createContext(null);

export const useIncidents = () => {
  const context = useContext(IncidentsContext);
  if (!context) {
    throw new Error('useIncidents must be used within an IncidentsProvider');
  }
  return context;
};