import {
  initializeIncidents as adapterInitializeIncidents,
  getAllIncidents as adapterGetAllIncidents,
  getIncidentById as adapterGetIncidentById,
  createIncident as adapterCreateIncident,
  updateIncident as adapterUpdateIncident,
  deleteIncident as adapterDeleteIncident,
} from '../data/adapters/incidentsAdapter';
import {
  addIncidentAdminNote as adapterAddIncidentAdminNote,
  deleteIncidentAdminNotes as adapterDeleteIncidentAdminNotes,
  getIncidentAdminNotes as adapterGetIncidentAdminNotes,
  restoreIncidentAdminNotes as adapterRestoreIncidentAdminNotes,
} from '../data/adapters/incidentAdminNotesAdapter';
import { getUserById as adapterGetUserById } from '../data/adapters/usersAdapter';
import { hasPermission, PERMISSIONS } from '../utils/permissions';
import { findPotentialDuplicateIncidents } from '../utils/incidentDuplicates';
import {
  uploadImages as saveImages,
  deleteImages,
  getImageURLs as imagesGetImageURLs,
} from './imagesService';

const INCIDENT_SEVERITIES = ['Low', 'Moderate', 'High', 'Critical'];

const validateIncidentSeverity = (incident) => {
  if (!INCIDENT_SEVERITIES.includes(incident?.severity)) {
    throw new Error('A valid incident severity is required.');
  }
};

const createActivityEvent = (
  incidentId,
  type,
  title,
  description,
  actor,
  createdAt = new Date().toISOString(),
) => ({
  id:
    globalThis.crypto?.randomUUID?.() ??
    `${Date.now()}-${Math.random().toString(36).slice(2)}`,
  incidentId,
  type,
  title,
  description,
  actorId: actor?.id ?? null,
  actorName: actor?.name ?? null,
  createdAt,
});

const requireAdmin = (currentUser) => {
  if (
    currentUser?.id == null ||
    !hasPermission(currentUser, PERMISSIONS.INCIDENTS_MANAGE)
  ) {
    throw new Error('You do not have permission to manage incident reports.');
  }
};

const requireReportCreator = (currentUser) => {
  if (!currentUser || currentUser.role !== 'user' || currentUser.id == null) {
    throw new Error('Only regular users can create incident reports.');
  }
};

export class PotentialDuplicateIncidentError extends Error {
  constructor(duplicates) {
    super('Similar incident reports were found nearby.');
    this.name = 'PotentialDuplicateIncidentError';
    this.code = 'POTENTIAL_DUPLICATE_INCIDENT';
    this.duplicates = duplicates;
  }
}

const checkForDuplicateIncidents = async (incident, allowDuplicate) => {
  if (allowDuplicate) return;

  const existingIncidents = await adapterGetAllIncidents();
  const duplicates = findPotentialDuplicateIncidents(
    incident,
    existingIncidents,
  );

  if (duplicates.length > 0) {
    throw new PotentialDuplicateIncidentError(duplicates);
  }
};

export const canEditIncident = (incident, currentUser) => {
  if (!incident || currentUser?.id == null) return false;
  if (hasPermission(currentUser, PERMISSIONS.INCIDENTS_MANAGE)) return true;

  return (
    currentUser.role === 'user' &&
    incident.reporterId != null &&
    String(incident.reporterId) === String(currentUser.id) &&
    String(incident.status ?? '').trim().toLowerCase() === 'pending'
  );
};

export const initializeIncidents = async () => {
  return adapterInitializeIncidents();
};

export const getAllIncidents = async () => {
  return adapterGetAllIncidents();
};

export const getIncidentById = async (id) => {
  return adapterGetIncidentById(id);
};

export const getPublicReporterProfile = async (reporterId) => {
  if (reporterId == null) return null;
  const reporter = await adapterGetUserById(reporterId);
  if (!reporter || reporter.isActive === false || reporter.deletedAt) return null;

  return {
    name: typeof reporter.name === 'string' ? reporter.name : null,
    avatarUrl:
      reporter.avatarUrl ??
      reporter.profileImageUrl ??
      reporter.avatar ??
      null,
  };
};

export const getAdminIncidentNotes = async (incidentId, currentUser) => {
  requireAdmin(currentUser);
  const incident = await adapterGetIncidentById(incidentId);
  if (!incident) throw new Error('Incident not found.');
  return adapterGetIncidentAdminNotes(incidentId);
};

export const addAdminIncidentNote = async (
  incidentId,
  content,
  currentUser,
) => {
  requireAdmin(currentUser);
  const incident = await adapterGetIncidentById(incidentId);
  if (!incident) throw new Error('Incident not found.');
  if (typeof content !== 'string' || !content.trim() || content.length > 2000) {
    throw new Error('Admin notes must contain 1 to 2000 characters.');
  }
  return adapterAddIncidentAdminNote({
    id:
      globalThis.crypto?.randomUUID?.() ??
      `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    incidentId: Number(incidentId),
    authorId: Number(currentUser.id),
    authorName: currentUser.name ?? 'Admin',
    content,
    createdAt: new Date().toISOString(),
  });
};

export const createIncident = async (
  incident,
  currentUser,
  { allowDuplicate = false } = {},
) => {
  requireReportCreator(currentUser);

  if (!incident || typeof incident !== 'object' || Array.isArray(incident)) {
    throw new Error('Invalid incident data');
  }

  validateIncidentSeverity(incident);
  await checkForDuplicateIncidents(incident, allowDuplicate);
  return adapterCreateIncident(incident);
};



export const updateIncident = async (id, updates, currentUser) => {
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

  if (!canEditIncident(existingIncident, currentUser)) {
    throw new Error('You are not allowed to edit this incident.');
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
  const updatedAt = new Date().toISOString();
  const isOperationsManager = currentUser.role === 'operations_manager';
  const isReporterEdit = currentUser.role === 'user';
  contentUpdates.updatedAt = updatedAt;
  contentUpdates.updatedBy = Number(currentUser.id);
  contentUpdates.activity = [
    ...(Array.isArray(existingIncident.activity)
      ? existingIncident.activity
      : []),
    createActivityEvent(
      existingIncident.id,
      isReporterEdit ? 'report_updated' : 'admin_report_updated',
      isReporterEdit
        ? 'Report updated by reporter'
        : isOperationsManager
          ? 'Report updated by Operations Manager'
          : 'Report updated by Admin',
      isReporterEdit
        ? 'Incident details were updated by the report submitter.'
        : isOperationsManager
          ? 'Incident details were updated by an Operations Manager.'
          : 'Incident details were updated by an Administrator.',
      currentUser,
      updatedAt,
    ),
  ];

  let updatedIncident;

  try {
    const latestIncident = await adapterGetIncidentById(id);
    if (!latestIncident) {
      throw new Error('Incident not found.');
    }
    if (!canEditIncident(latestIncident, currentUser)) {
      throw new Error('You are not allowed to edit this incident.');
    }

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
  requireAdmin(currentUser);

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
    new Date().toISOString();

  const updates = {
    status: normalizedStatus,
    reviewedAt,
    reviewedBy: Number(currentUser.id),
    updatedAt: reviewedAt,
    updatedBy: Number(currentUser.id),
    activity: [
      ...(Array.isArray(existingIncident.activity)
        ? existingIncident.activity
        : []),
      createActivityEvent(
        existingIncident.id,
        'report_status_changed',
        'Status changed',
        `Report status changed from ${existingIncident.status ?? 'Unknown'} to ${normalizedStatus}.`,
        currentUser,
        reviewedAt,
      ),
    ],
  };

 if (normalizedStatus === 'Rejected') {
  updates.rejectionReason = normalizedReason;
} else {
  updates.rejectionReason = null;
}

  return adapterUpdateIncident(id, updates);
};

export const updateIncidentSeverity = async (
  id,
  severity,
  currentUser,
) => {
  requireAdmin(currentUser);

  if (!INCIDENT_SEVERITIES.includes(severity)) {
    throw new Error('Invalid incident severity.');
  }

  const existingIncident = await adapterGetIncidentById(id);
  if (!existingIncident) {
    throw new Error('Incident not found.');
  }

  if (existingIncident.severity === severity) {
    return existingIncident;
  }

  const updatedAt = new Date().toISOString();
  return adapterUpdateIncident(id, {
    severity,
    updatedAt,
    updatedBy: Number(currentUser.id),
    activity: [
      ...(Array.isArray(existingIncident.activity)
        ? existingIncident.activity
        : []),
      createActivityEvent(
        existingIncident.id,
        'admin_report_updated',
        'Severity updated',
        `Incident severity changed from ${existingIncident.severity ?? 'Not classified'} to ${severity}.`,
        currentUser,
        updatedAt,
      ),
    ],
  });
};

export const deleteIncident = async (id, currentUser) => {
  requireAdmin(currentUser);

  const existingIncident = await adapterGetIncidentById(id);

  if (!existingIncident) {
    return false;
  }

  if (!INCIDENT_SEVERITIES.includes(existingIncident.severity)) {
    throw new Error('Classify incident severity before deleting this report.');
  }

  const adminNotes = await adapterGetIncidentAdminNotes(id);
  await adapterDeleteIncidentAdminNotes(id);
  let deleted;
  try {
    deleted = await adapterDeleteIncident(id);
  } catch (deleteError) {
    try {
      await adapterRestoreIncidentAdminNotes(id, adminNotes);
    } catch (restoreError) {
      throw new AggregateError(
        [deleteError, restoreError],
        `Report deletion failed: ${deleteError.message}. Internal notes could not be restored: ${restoreError.message}`,
        { cause: restoreError },
      );
    }
    throw deleteError;
  }

  if (!deleted) {
    await adapterRestoreIncidentAdminNotes(id, adminNotes);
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


export const createIncidentWithImages = async (
  incidentData,
  imageBlobs,
  currentUser,
  { allowDuplicate = false } = {},
) => {
  requireReportCreator(currentUser);

  if (
    !incidentData ||
    typeof incidentData !== 'object' ||
    Array.isArray(incidentData)
  ) {
    throw new Error('Invalid incident data');
  }

  validateIncidentSeverity(incidentData);
  await checkForDuplicateIncidents(incidentData, allowDuplicate);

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