import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import ar from './locales/ar.json';
import fr from './locales/fr.json';

export const SUPPORTED_LANGUAGES = ['en', 'ar', 'fr'];
export const LANGUAGE_STORAGE_KEY = 'echo-safety-language';
export const I18N_NAMESPACES = [
  'common',
  'dashboard',
  'reports',
  'volunteers',
  'notifications',
  'admin',
  'settings',
];

const resources = { en, ar, fr };

const readInitialLanguage = () => {
  try {
    const savedLanguage = globalThis.localStorage?.getItem(LANGUAGE_STORAGE_KEY);
    return SUPPORTED_LANGUAGES.includes(savedLanguage) ? savedLanguage : 'en';
  } catch {
    return 'en';
  }
};

const updateDocumentLanguage = (language) => {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = language;
  document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
};

void i18n.use(initReactI18next).init({
  resources,
  lng: readInitialLanguage(),
  fallbackLng: 'en',
  supportedLngs: SUPPORTED_LANGUAGES,
  defaultNS: 'common',
  ns: I18N_NAMESPACES,
  interpolation: { escapeValue: false },
  returnNull: false,
  missingKeyHandler: (languages, namespace, key) => {
    if (import.meta.env.DEV) {
      console.warn(`Missing translation: ${languages[0]}:${namespace}:${key}`);
    }
  },
});

updateDocumentLanguage(i18n.language);
i18n.on('languageChanged', (language) => {
  updateDocumentLanguage(language);
  try {
    globalThis.localStorage?.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch (error) {
    console.error('Unable to persist the selected language:', error);
  }
});

export default i18n;
