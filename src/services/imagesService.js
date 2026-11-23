import {
  saveImage as adapterSaveImage,
  getImage as adapterGetImage,
  getImageURL as adapterGetImageURL,
  deleteImage as adapterDeleteImage,
  deleteImages as adapterDeleteImages,
  isAvailable as adapterIsAvailable,
} from '../data/adapters/imagesAdapter';

const validateImageId = (id) => {
  if (!id || typeof id !== 'string' || id.trim() === '') {
    throw new Error('Invalid image ID: must be a non-empty string');
  }
};

const validateImageIds = (ids) => {
  if (!Array.isArray(ids)) {
    throw new Error('Invalid image IDs: must be an array');
  }

  for (const id of ids) {
    validateImageId(id);
  }
};

export const isImageStorageAvailable = () => {
  return adapterIsAvailable();
};

export const uploadImage = async (fileOrBlob) => {
  if (!(fileOrBlob instanceof Blob)) {
    throw new Error('Invalid image file or blob provided');
  }

  if (!adapterIsAvailable()) {
    throw new Error('Image storage is not available in this environment');
  }

  return adapterSaveImage(fileOrBlob);
};

export const uploadImages = async (filesOrBlobs) => {
  if (!Array.isArray(filesOrBlobs)) {
    throw new Error('Invalid image files: must be an array');
  }

  if (filesOrBlobs.length === 0) {
    return [];
  }

  for (const item of filesOrBlobs) {
    if (!(item instanceof Blob)) {
      throw new Error('Invalid image file or blob in batch');
    }
  }

  if (!adapterIsAvailable()) {
    throw new Error('Image storage is not available in this environment');
  }

  const ids = [];

  try {
    for (const item of filesOrBlobs) {
      const id = await adapterSaveImage(item);
      ids.push(id);
    }

    return ids;
  } catch (error) {
    if (ids.length > 0) {
      try {
        await adapterDeleteImages(ids);
      } catch (rollbackError) {
        console.warn('Rollback after partial image upload failed:', rollbackError);
      }
    }

    throw error;
  }
};

export const getImageBlob = async (imageId) => {
  validateImageId(imageId);

  if (!adapterIsAvailable()) {
    throw new Error('Image storage is not available in this environment');
  }

  return adapterGetImage(imageId);
};

export const getImageURL = async (imageId) => {
  validateImageId(imageId);

  if (!adapterIsAvailable()) {
    throw new Error('Image storage is not available in this environment');
  }

  return adapterGetImageURL(imageId);
};

export const getImageURLs = async (imageIds) => {
  validateImageIds(imageIds);

  if (imageIds.length === 0) {
    return [];
  }

  if (!adapterIsAvailable()) {
    throw new Error('Image storage is not available in this environment');
  }

  const createdURLs = [];
  const results = [];

  try {
    for (const id of imageIds) {
      let blob;

      try {
        blob = await adapterGetImage(id);
      } catch (error) {
        console.warn(`Failed to retrieve image ${id}:`, error);
        continue;
      }

      if (!blob) {
        continue;
      }

      const url = URL.createObjectURL(blob);

      createdURLs.push(url);
      results.push({ id, url });
    }

    return results;
  } catch (error) {
    for (const url of createdURLs) {
      try {
        URL.revokeObjectURL(url);
      } catch (revokeError) {
        console.warn('Failed to revoke Object URL during cleanup:', revokeError);
      }
    }

    throw error;
  }
};

export const deleteImage = async (imageId) => {
  validateImageId(imageId);

  if (!adapterIsAvailable()) {
    throw new Error('Image storage is not available in this environment');
  }

  return adapterDeleteImage(imageId);
};

export const deleteImages = async (imageIds) => {
  validateImageIds(imageIds);

  if (imageIds.length === 0) {
    return;
  }

  if (!adapterIsAvailable()) {
    throw new Error('Image storage is not available in this environment');
  }

  return adapterDeleteImages(imageIds);
};

export const revokeImageURL = (url) => {
  if (typeof url === 'string' && url.startsWith('blob:')) {
    URL.revokeObjectURL(url);
  }
};