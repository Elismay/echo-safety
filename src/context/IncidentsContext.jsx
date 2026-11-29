import { useState, useEffect, useCallback } from 'react';
import {
  initializeIncidents,
  getAllIncidents,
  getIncidentById,
  createIncident,
  createIncidentWithImages,
  updateIncident,
  updateIncidentStatus,
  deleteIncident,
  getImageURLs,
} from '../services/incidentsService';
import { IncidentsContext } from './incidentsContext';
import { useNotifications } from './notificationsContext';

export const IncidentsProvider = ({ children }) => {
  const { announceNewIncident, announceStatusChange } = useNotifications();
  const [incidents, setIncidents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let mounted = true;

    const loadIncidents = async () => {
      try {
        setIsLoading(true);
        setError(null);
        await initializeIncidents();
        if (!mounted) return;
        const data = await getAllIncidents();
        setIncidents(data);
      } catch (err) {
        if (!mounted) return;
        setError(err.message ?? 'Failed to load incidents');
      } finally {
        if (mounted) setIsLoading(false);
      }
    };

    loadIncidents();

    return () => {
      mounted = false;
    };
  }, []);

  const create = async (incident) => {
    try {
      setError(null);
      const newIncident = await createIncident(incident);
      setIncidents((prev) => [...prev, newIncident]);
      return newIncident;
    } catch (err) {
      setError(err.message ?? 'Failed to create incident');
      throw err;
    }
  };

  const createWithImages = async (incidentData, imageBlobs) => {
    try {
      setError(null);
      const newIncident = await createIncidentWithImages(incidentData, imageBlobs);
      setIncidents((prev) => [...prev, newIncident]);
      await announceNewIncident(newIncident);
      return newIncident;
    } catch (err) {
      setError(err.message ?? 'Failed to create incident with images');
      throw err;
    }
  };

 
  const update = async (id, updates, currentUser) => {
    try {
      setError(null);

      const updatedIncident = await updateIncident(
        id,
        updates,
        currentUser
      );

      if (updatedIncident) {
        setIncidents((prev) =>
          prev.map((inc) =>
            inc.id === id ? updatedIncident : inc
          )
        );
      }

      return updatedIncident;
    } catch (err) {
      setError(err.message ?? 'Failed to update incident');
      throw err;
    }
  };
const updateStatus = async (
  id,
  status,
  currentUser,
  rejectionReason = ''
) => {
  try {
    setError(null);

    const previousIncident = incidents.find((incident) => incident.id === id);
    const previousStatus = previousIncident?.status;

    const updatedIncident = await updateIncidentStatus(
      id,
      status,
      currentUser,
      rejectionReason
    );

    if (updatedIncident) {
      setIncidents((prev) =>
        prev.map((inc) =>
          inc.id === id ? updatedIncident : inc
        )
      );

      if (
        previousStatus &&
        String(previousStatus).trim().toLowerCase() !==
          String(updatedIncident.status).trim().toLowerCase()
      ) {
        await announceStatusChange(updatedIncident, previousStatus);
      }
    }

    return updatedIncident;
  } catch (err) {
    setError(err.message ?? 'Failed to update incident status');
    throw err;
  }
};

  const remove = async (id, currentUser) => {
  try {
    setError(null);
    const deleted = await deleteIncident(id, currentUser);

    if (deleted) {
      setIncidents((prev) => prev.filter((inc) => inc.id !== id));
    }

    return deleted;
  } catch (err) {
    setError(err.message ?? 'Failed to delete incident');
    throw err;
  }
};

  const getById = useCallback(async (id) => {
    try {
      return await getIncidentById(id);
    } catch (err) {
      setError(err.message ?? 'Failed to get incident');
      throw err;
    }
  }, []);

  const refresh = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await getAllIncidents();
      setIncidents(data);
    } catch (err) {
      setError(err.message ?? 'Failed to refresh incidents');
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const value = {
    incidents,
    isLoading,
    error,
    create,
    createWithImages,
    update,
    remove,
    getById,
    refresh,
    getImageURLs,
    updateStatus,
  };

  return (
    <IncidentsContext.Provider value={value}>
      {children}
    </IncidentsContext.Provider>
  );
};