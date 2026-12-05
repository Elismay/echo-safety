import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  initializeIncidents,
  getAllIncidents,
  getIncidentById,
  createIncident,
  createIncidentWithImages,
  updateIncident,
  updateIncidentSeverity,
  updateIncidentStatus,
  deleteIncident,
  getImageURLs,
  getPublicReporterProfile as serviceGetPublicReporterProfile,
  getAdminIncidentNotes as serviceGetAdminIncidentNotes,
  addAdminIncidentNote as serviceAddAdminIncidentNote,
} from '../services/incidentsService';
import { IncidentsContext } from './incidentsContext';
import { hasPermission, PERMISSIONS } from '../utils/permissions';
import { useNotifications } from './notificationsContext';
import { useVolunteers } from './volunteersContext';
import { useAuth } from '../hooks/useAuth';

export const IncidentsProvider = ({ children }) => {
  const { user } = useAuth();
  const {
    announceNewIncident,
    announceStatusChange,
    prepareDeletionNotifications,
    rollbackDeletionNotifications,
    refresh: refreshNotifications,
  } = useNotifications();
  const {
    flagIncidentForReview,
    notifyIncidentReview,
    rollbackIncidentReview,
  } = useVolunteers({ loadOnMount: false });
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

  const create = useCallback(async (incident, options) => {
    try {
      setError(null);
      const newIncident = await createIncident(incident, user, options);
      setIncidents((prev) => [...prev, newIncident]);
      await announceNewIncident(newIncident);
      return newIncident;
    } catch (err) {
      if (err.code !== 'POTENTIAL_DUPLICATE_INCIDENT') {
        setError(err.message ?? 'Failed to create incident');
      }
      throw err;
    }
  }, [announceNewIncident, user]);

  const createWithImages = useCallback(async (
    incidentData,
    imageBlobs,
    options,
  ) => {
    try {
      setError(null);
      const newIncident = await createIncidentWithImages(
        incidentData,
        imageBlobs,
        user,
        options,
      );
      setIncidents((prev) => [...prev, newIncident]);
      await announceNewIncident(newIncident);
      return newIncident;
    } catch (err) {
      if (err.code !== 'POTENTIAL_DUPLICATE_INCIDENT') {
        setError(err.message ?? 'Failed to create incident with images');
      }
      throw err;
    }
  }, [announceNewIncident, user]);

 
  const update = useCallback(async (id, updates, currentUser) => {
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
  }, []);

  const classifySeverity = useCallback(async (id, severity, currentUser) => {
    try {
      setError(null);
      const updatedIncident = await updateIncidentSeverity(
        id,
        severity,
        currentUser,
      );

      if (updatedIncident) {
        setIncidents((prev) =>
          prev.map((incident) =>
            incident.id === id ? updatedIncident : incident,
          ),
        );
      }

      return updatedIncident;
    } catch (err) {
      setError(err.message ?? 'Failed to classify incident severity');
      throw err;
    }
  }, []);

const updateStatus = useCallback(async (
  id,
  status,
  currentUser,
  rejectionReason = ''
) => {
  try {
    setError(null);

    const previousIncident =
      incidents.find((incident) => incident.id === id) ??
      (await getIncidentById(id));
    const previousStatus = previousIncident?.status;
    const isNewlyResolved =
      Boolean(previousIncident) &&
      String(status ?? '').trim().toLowerCase() === 'resolved' &&
      String(previousStatus ?? '').trim().toLowerCase() !== 'resolved';
    const reviewChanges = isNewlyResolved
      ? await flagIncidentForReview(
          previousIncident,
          'The incident was resolved. Review any active volunteer assistance.',
        )
      : null;

    let updatedIncident;
    try {
      updatedIncident = await updateIncidentStatus(
        id,
        status,
        currentUser,
        rejectionReason
      );
    } catch (statusError) {
      if (reviewChanges) {
        try {
          await rollbackIncidentReview(reviewChanges);
        } catch (rollbackError) {
          throw new AggregateError(
            [statusError, rollbackError],
            `Incident status update failed: ${statusError.message}. Volunteer review rollback also failed: ${rollbackError.message}`,
            { cause: rollbackError },
          );
        }
      }
      throw statusError;
    }

    if (updatedIncident) {
      setIncidents((prev) =>
        prev.map((inc) =>
          inc.id === id ? updatedIncident : inc
        )
      );

      if (reviewChanges) {
        await notifyIncidentReview(updatedIncident, reviewChanges);
      }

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
}, [
  announceStatusChange,
  flagIncidentForReview,
  incidents,
  notifyIncidentReview,
  rollbackIncidentReview,
]);

  const remove = useCallback(async (id, currentUser) => {
  try {
    setError(null);

    if (
      currentUser?.id == null ||
      !hasPermission(currentUser, PERMISSIONS.INCIDENTS_MANAGE)
    ) {
      throw new Error('You do not have permission to delete incident reports.');
    }

    const incident = await getIncidentById(id);
    if (!incident) return false;

    let reviewChanges = null;
    let notificationIds = [];
    const rollbackDeletionPreparation = async (deletionError) => {
      const rollbackErrors = [];
      if (reviewChanges) {
        try {
          await rollbackIncidentReview(reviewChanges);
        } catch (rollbackError) {
          rollbackErrors.push(`volunteer review rollback: ${rollbackError.message}`);
        }
      }
      if (notificationIds.length > 0) {
        try {
          await rollbackDeletionNotifications(notificationIds);
        } catch (rollbackError) {
          rollbackErrors.push(`notification rollback: ${rollbackError.message}`);
        }
      }
      if (rollbackErrors.length > 0) {
        throw new Error(
          `Incident deletion failed: ${deletionError.message}. ${rollbackErrors.join('; ')}`,
          { cause: deletionError },
        );
      }
    };

    try {
      reviewChanges = await flagIncidentForReview(
        incident,
        'The incident was permanently deleted. Review any active volunteer assistance.',
      );
      const createdNotifications =
        await prepareDeletionNotifications(incident);
      notificationIds = createdNotifications.map(
        (notification) => notification.id,
      );
    } catch (preparationError) {
      await rollbackDeletionPreparation(preparationError);
      throw preparationError;
    }

    let deleted;
    try {
      deleted = await deleteIncident(id, currentUser);
    } catch (deletionError) {
      await rollbackDeletionPreparation(deletionError);
      throw deletionError;
    }

    if (!deleted) {
      const deletionError = new Error('Incident could not be deleted.');
      await rollbackDeletionPreparation(deletionError);
      return false;
    }

    setIncidents((prev) => prev.filter((inc) => inc.id !== id));
    await refreshNotifications();
    if (reviewChanges) {
      await notifyIncidentReview(incident, reviewChanges);
    }

    return deleted;
  } catch (err) {
    setError(err.message ?? 'Failed to delete incident');
    throw err;
  }
}, [
  flagIncidentForReview,
  notifyIncidentReview,
  prepareDeletionNotifications,
  refreshNotifications,
  rollbackDeletionNotifications,
  rollbackIncidentReview,
]);

  const getById = useCallback(async (id) => {
    try {
      return await getIncidentById(id);
    } catch (err) {
      setError(err.message ?? 'Failed to get incident');
      throw err;
    }
  }, []);

  const getPublicReporterProfile = useCallback(async (reporterId) => {
    try {
      return await serviceGetPublicReporterProfile(reporterId);
    } catch (err) {
      setError(err.message ?? 'Failed to load reporter information');
      throw err;
    }
  }, []);

  const getAdminNotes = useCallback(async (incidentId) => {
    try {
      return await serviceGetAdminIncidentNotes(incidentId, user);
    } catch (err) {
      setError(err.message ?? 'Failed to load internal notes');
      throw err;
    }
  }, [user]);

  const addAdminNote = useCallback(async (incidentId, content) => {
    try {
      const note = await serviceAddAdminIncidentNote(
        incidentId,
        content,
        user,
      );
      setError(null);
      return note;
    } catch (err) {
      setError(err.message ?? 'Failed to save internal note');
      throw err;
    }
  }, [user]);

  const refresh = useCallback(async () => {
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
  }, []);

  const value = useMemo(() => ({
    incidents,
    isLoading,
    error,
    create,
    createWithImages,
    update,
    classifySeverity,
    remove,
    getById,
    refresh,
    getImageURLs,
    updateStatus,
    getPublicReporterProfile,
    getAdminNotes,
    addAdminNote,
  }), [
    incidents,
    isLoading,
    error,
    create,
    createWithImages,
    update,
    classifySeverity,
    remove,
    getById,
    refresh,
    updateStatus,
    getPublicReporterProfile,
    getAdminNotes,
    addAdminNote,
  ]);

  return (
    <IncidentsContext.Provider value={value}>
      {children}
    </IncidentsContext.Provider>
  );
};