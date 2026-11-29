export const formatLocalizedDateTime = (
  value,
  language,
  options = { dateStyle: 'medium', timeStyle: 'short' },
) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(language, options).format(date);
};

export const formatLocalizedNumber = (value, language, options) =>
  new Intl.NumberFormat(language, options).format(value);

export const getLocaleForLanguage = (language) =>
  ({ en: 'en-US', ar: 'ar', fr: 'fr-FR' })[language] ?? 'en-US';
