import { useState, useRef, useId, useEffect } from 'react';

const ACCEPTED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const MAX_FILES = 5;
const MAX_SIZE = 5 * 1024 * 1024;

const FileUpload = ({
  files = [],
  onChange,
  disabled = false,
  className = '',
  maxFiles = MAX_FILES,
  ...props
}) => {
  const [errors, setErrors] = useState([]);
  const fileInputRef = useRef(null);
  const inputId = useId();
  const previewsRef = useRef(new Map());
  const fileLimit =
  Number.isInteger(maxFiles) && maxFiles >= 0
    ? maxFiles
    : MAX_FILES;

  useEffect(() => {
    const previews = previewsRef.current;
    return () => {
      previews.forEach((url) => URL.revokeObjectURL(url));
      previews.clear();
    };
  }, []);

  const createPreview = (file) => {
    const url = URL.createObjectURL(file);
    previewsRef.current.set(file, url);
    return url;
  };

  const revokePreview = (file) => {
    const url = previewsRef.current.get(file);
    if (url) {
      URL.revokeObjectURL(url);
      previewsRef.current.delete(file);
    }
  };

  const validateFiles = (newFiles) => {
    const validFiles = [];
    const newErrors = [];

    newFiles.forEach((file) => {
      if (!ACCEPTED_TYPES.includes(file.type)) {
        newErrors.push(`${file.name}: Unsupported file type. Use JPG, PNG, or WebP.`);
        return;
      }
      if (file.size > MAX_SIZE) {
        newErrors.push(`${file.name}: File size exceeds 5 MB limit.`);
        return;
      }
      validFiles.push(file);
    });

    return { validFiles, errors: newErrors };
  };

  const handleFileSelect = (event) => {
    const selectedFiles = Array.from(event.target.files);
    const { validFiles, errors: newErrors } = validateFiles(selectedFiles);

    if (newErrors.length > 0) {
      setErrors(newErrors);
    }

    if (validFiles.length > 0) {
      const remainingSlots = Math.max(0, fileLimit - files.length);
      const filesToAdd = validFiles.slice(0, remainingSlots);

      if (validFiles.length > remainingSlots) {
        setErrors((prev) => [
          ...prev,
        `Maximum ${fileLimit} images allowed. ${validFiles.length - remainingSlots} valid file(s) rejected.`,        ]);
      }

      const fileObjects = filesToAdd.map((file) => ({
        file,
        preview: createPreview(file),
        name: file.name,
        size: file.size,
        type: file.type,
      }));

      const updatedFiles = [...files, ...fileObjects];
      onChange?.(updatedFiles);
    }

    event.target.value = '';
  };

  const removeFile = (fileToRemove) => {
    revokePreview(fileToRemove.file);
    const updatedFiles = files.filter((item) => item.file !== fileToRemove.file);
    onChange?.(updatedFiles);
  };

  const clearErrors = () => {
    setErrors([]);
  };

  const isAtMax = files.length >= fileLimit;

  return (
    <div className={className} {...props}>
      <div
        className={`
          relative flex flex-wrap gap-2 p-4
          glass-surface rounded-xl border border-rain-mist/30
          ${isAtMax ? 'opacity-50' : ''}
          ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
        `.trim()}
      >
        {!isAtMax && !disabled && (
          <label
            htmlFor={inputId}
            className={`
              flex items-center justify-center gap-2 w-24 h-24
              rounded-lg border-2 border-dashed border-rain-mist/30
              text-cloud-grey hover:text-fog-silver hover:border-rain-mist/50
              transition-colors cursor-pointer
            `}
          >
            <input
              ref={fileInputRef}
              id={inputId}
              type="file"
              accept="image/jpeg,image/jpg,image/png,image/webp"
              multiple
              onChange={handleFileSelect}
              disabled={disabled || isAtMax}
              className="sr-only"
              aria-label="Upload images"
            />
            <svg
              className="w-6 h-6"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 4v16m8-8H4"
              />
            </svg>
            <span className="text-xs font-medium">Add</span>
          </label>
        )}

        {files.map((item, index) => (
          <div
            key={`${item.name}-${index}-${item.size}`}
            className="relative flex flex-col items-center gap-1 w-24"
          >
            <div className="relative w-24 h-24 rounded-lg overflow-hidden">
              <img
                src={item.preview}
                alt={`Preview of ${item.name}`}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => removeFile(item)}
                disabled={disabled}
                className={`
                  absolute top-1 right-1 p-1 rounded-full
                  bg-storm-navy/80 text-fog-silver
                  hover:bg-red-500/90 hover:text-white
                  transition-colors
                  ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
                `}
                aria-label={`Remove ${item.name}`}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <span className="text-xs text-cloud-grey truncate w-full text-center" title={item.name}>
              {item.name}
            </span>
          </div>
        ))}
      </div>

      {errors.length > 0 && (
        <div
          role="alert"
          aria-live="polite"
          className="mt-2 p-3 rounded-lg bg-red-500/15 border border-red-500/30 text-red-300 text-sm"
        >
          <ul className="list-disc list-inside space-y-1">
            {errors.map((error, i) => (
              <li key={i}>{error}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-2 text-xs text-cloud-grey">
        {files.length}/{fileLimit} images • Max 5MB each • JPG, PNG, WebP
      </div>

      {errors.length > 0 && (
        <button
          type="button"
          onClick={clearErrors}
          className="mt-1 text-xs text-rain-mist hover:underline"
        >
          Dismiss errors
        </button>
      )}
    </div>
  );
};

export default FileUpload;