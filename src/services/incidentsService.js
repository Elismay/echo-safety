import {
  initializeIncidents as adapterInitializeIncidents,
  getAllIncidents as adapterGetAllIncidents,
  getIncidentById as adapterGetIncidentById,
  createIncident as adapterCreateIncident,
  updateIncident as adapterUpdateIncident,
  deleteIncident as adapterDeleteIncident,
} from '../data/adapters/incidentsAdapter';
import {
  uploadImages as saveImages,
  deleteImages,
  getImageURLs as imagesGetImageURLs,
} from './imagesService';

export const initializeIncidents = async () => {
  return adapterInitializeIncidents();
};

export const getAllIncidents = async () => {
  return adapterGetAllIncidents();
};

export const getIncidentById = async (id) => {
  return adapterGetIncidentById(id);
};

export const createIncident = async (incident) => {
  return adapterCreateIncident(incident);
};

export const updateIncident = async (id, updates) => {
  return adapterUpdateIncident(id, updates);
};

export const deleteIncident = async (id) => {
  return adapterDeleteIncident(id);
};

export const createIncidentWithImages = async (incidentData, imageBlobs) => {
  if (!incidentData || typeof incidentData !== 'object') {
    throw new Error('Invalid incident data');
  }

  const savedImageIds = await saveImages(imageBlobs);

  const incidentWithImages = {
    ...incidentData,
    images: savedImageIds,
    status: 'Pending',
    reporterName: 'Anonymous',
  };

  try {
    return await adapterCreateIncident(incidentWithImages);
  } catch (createErr) {
    if (savedImageIds.length > 0) {
      try {
        await deleteImages(savedImageIds);
      } catch (rollbackErr) {
        const combinedError = new Error(
          `Incident creation failed: ${createErr.message}. Image rollback also failed: ${rollbackErr.message}`
        );
        combinedError.originalError = createErr;
        combinedError.rollbackError = rollbackErr;
        combinedError.savedImageIds = savedImageIds;
        throw combinedError;
      }
    }
    throw createErr;
  }
};

export const getImageURLs = async (imageIds) => {
  return imagesGetImageURLs(imageIds);
};