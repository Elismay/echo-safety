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



export const updateIncident = async (id, updates, currentUser) => {
  // Only regular users can edit report content.
  if (
    !currentUser ||
    currentUser.role !== 'user' ||
    currentUser.id == null
  ) {
    throw new Error('You are not allowed to edit incident content.');
  }

  // Validate update payload.
  if (
    !updates ||
    typeof updates !== 'object' ||
    Array.isArray(updates)
  ) {
    throw new Error('Invalid incident update data.');
  }

  // Retrieve the existing incident.
  const existingIncident = await adapterGetIncidentById(id);

  if (!existingIncident) {
    throw new Error('Incident not found.');
  }


  // Verify report ownership.
  if (
    existingIncident.reporterId == null ||
    String(existingIncident.reporterId) !== String(currentUser.id)
  ) {
    throw new Error('You can only edit your own reports.');
  }

  // Only Pending reports can be edited.
  const currentStatus = String(
    existingIncident.status ?? 'Pending'
  ).trim().toLowerCase();

  if (currentStatus !== 'pending') {
    throw new Error('Only Pending reports can be edited.');
  }

  // A previously reviewed report cannot be edited.
  if (existingIncident.reviewedAt) {
    throw new Error(
      'This report has already been reviewed and cannot be edited.'
    );
  }

  // Only these fields are accepted.
  const allowedFields = [
    'title',
    'description',
    'type',
    'location',
    'images',
    'newImages',
  ];

  const submittedFields = Object.keys(updates);

  if (submittedFields.length === 0) {
    throw new Error('No changes were provided.');
  }

  const invalidField = submittedFields.find(
    (field) => !allowedFields.includes(field)
  );

  if (invalidField) {
    throw new Error(
      `You are not allowed to modify "${invalidField}".`
    );
  }

  // Validate new image files.
  const newImageBlobs = updates.newImages ?? [];

  if (!Array.isArray(newImageBlobs)) {
    throw new Error('New images must be provided as an array.');
  }

  for (const image of newImageBlobs) {
    if (typeof Blob === 'undefined' || !(image instanceof Blob)) {
      throw new Error('Invalid new image file.');
    }
  }

  // Get the original image IDs.
  const existingImageIds = Array.isArray(existingIncident.images)
    ? existingIncident.images
    : [];

  // Images listed here are the old images the user wants to keep.
  const retainedImageIds =
    updates.images === undefined
      ? existingImageIds
      : updates.images;

  if (!Array.isArray(retainedImageIds)) {
    throw new Error('Existing image IDs must be provided as an array.');
  }

  const existingImageSet = new Set(existingImageIds);
  const retainedImageSet = new Set();

  for (const imageId of retainedImageIds) {
    if (
      typeof imageId !== 'string' ||
      imageId.trim() === '' ||
      !existingImageSet.has(imageId) ||
      retainedImageSet.has(imageId)
    ) {
      throw new Error('Invalid or duplicate existing image ID.');
    }

    retainedImageSet.add(imageId);
  }

  // Every report must contain between 1 and 5 images.
  const totalImageCount = retainedImageIds.length + newImageBlobs.length;

  if (totalImageCount < 1) {
    throw new Error('At least one image is required.');
  }

  if (totalImageCount > 5) {
    throw new Error('Maximum 5 images are allowed.');
  }

  // Upload the new images.
  const savedImageIds = await saveImages(newImageBlobs);

  const finalImageIds = [
    ...retainedImageIds,
    ...savedImageIds,
  ];

  // Remove image-management fields before saving the report.
  const contentUpdates = {};

  Object.entries(updates).forEach(([key, value]) => {
    if (key !== 'images' && key !== 'newImages') {
      contentUpdates[key] = value;
    }
  });

  let updatedIncident;

  try {
    updatedIncident = await adapterUpdateIncident(id, {
      ...contentUpdates,
      images: finalImageIds,
    });

    if (!updatedIncident) {
      throw new Error('Incident could not be updated.');
    }
  } catch (updateError) {
    // Roll back newly uploaded images if report update fails.
    if (savedImageIds.length > 0) {
      try {
        await deleteImages(savedImageIds);
      } catch (rollbackError) {
        const combinedError = new Error(
          `Incident update failed: ${updateError.message}. Image rollback also failed: ${rollbackError.message}`
        );

        combinedError.originalError = updateError;
        combinedError.rollbackError = rollbackError;
        combinedError.savedImageIds = savedImageIds;

        throw combinedError;
      }
    }

    throw updateError;
  }

  // Delete old images only after the report update succeeds.
  const removedImageIds = existingImageIds.filter(
    (imageId) => !finalImageIds.includes(imageId)
  );

  if (removedImageIds.length > 0) {
    try {
      await deleteImages(removedImageIds);
    } catch (cleanupError) {
      console.warn(
        'Report updated, but some removed images could not be deleted:',
        cleanupError
      );
    }
  }

  return updatedIncident;
};

const INCIDENT_STATUSES = [
  'Pending',
  'Verified',
  'Processing',
  'Resolved',
  'Rejected',
];


export const updateIncidentStatus = async (
  id,
  status,
  currentUser,
  rejectionReason = ''
) => {
  if (
    !currentUser ||
    currentUser.role !== 'admin' ||
    currentUser.id == null
  ) {
    throw new Error('Only administrators can change incident status.');
  }

  if (typeof status !== 'string') {
    throw new Error('Invalid incident status.');
  }

  const normalizedStatus = INCIDENT_STATUSES.find(
    (item) => item.toLowerCase() === status.trim().toLowerCase()
  );

  if (!normalizedStatus) {
    throw new Error('Invalid incident status.');
  }

  const existingIncident = await adapterGetIncidentById(id);

  if (!existingIncident) {
    throw new Error('Incident not found.');
  }

  const normalizedReason =
    typeof rejectionReason === 'string'
      ? rejectionReason.trim()
      : '';

  if (normalizedStatus === 'Rejected' && !normalizedReason) {
    throw new Error('A rejection reason is required.');
  }

  const currentStatus = String(
    existingIncident.status ?? 'Pending'
  ).trim().toLowerCase();

  if (
    currentStatus === normalizedStatus.toLowerCase() &&
    (
      normalizedStatus !== 'Rejected' ||
      existingIncident.rejectionReason === normalizedReason
    )
  ) {
    return existingIncident;
  }

  const reviewedAt =
    existingIncident.reviewedAt ?? new Date().toISOString();

  const reviewedBy =
    existingIncident.reviewedBy ?? currentUser.id;

  const updates = {
    status: normalizedStatus,
    reviewedAt,
    reviewedBy,
  };

 if (normalizedStatus === 'Rejected') {
  updates.rejectionReason = normalizedReason;
} else {
  updates.rejectionReason = null;
}

  return adapterUpdateIncident(id, updates);
};


export const deleteIncident = async (id, currentUser) => {
  if (
    !currentUser ||
    currentUser.role !== 'admin' ||
    currentUser.id == null
  ) {
    throw new Error('Only administrators can delete incidents.');
  }

  const existingIncident = await adapterGetIncidentById(id);

  if (!existingIncident) {
    return false;
  }

  const deleted = await adapterDeleteIncident(id);

  if (!deleted) {
    return false;
  }

  const imageIds = Array.isArray(existingIncident.images)
    ? [...new Set(existingIncident.images)]
    : [];

  if (imageIds.length > 0) {
    try {
      const remainingIncidents = await adapterGetAllIncidents();

      const usedImageIds = new Set(
        remainingIncidents.flatMap((incident) =>
          Array.isArray(incident.images) ? incident.images : []
        )
      );

      const orphanedImageIds = imageIds.filter(
        (imageId) => !usedImageIds.has(imageId)
      );

      await deleteImages(orphanedImageIds);
    } catch (cleanupError) {
      console.warn(
        'Incident deleted, but image cleanup failed:',
        cleanupError
      );
    }
  }

  return true;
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
    reporterName: incidentData.reporterName ?? 'Anonymous',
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