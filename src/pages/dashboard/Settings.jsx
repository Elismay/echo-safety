import { useTranslation } from 'react-i18next';
import { Languages } from 'lucide-react';
import Card from '../../components/common/Card';
import { LANGUAGE_STORAGE_KEY, SUPPORTED_LANGUAGES } from '../../i18n';

const LANGUAGE_LABELS = {
  en: 'settings:english',
  ar: 'settings:arabic',
  fr: 'settings:french',
};

const Settings = () => {
  const { t, i18n } = useTranslation(['settings', 'common']);
  const selectedLanguage = SUPPORTED_LANGUAGES.includes(i18n.resolvedLanguage)
    ? i18n.resolvedLanguage
    : 'en';

  const changeLanguage = async (event) => {
    const language = event.target.value;
    if (!SUPPORTED_LANGUAGES.includes(language)) return;
    try {
      await i18n.changeLanguage(language);
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch (error) {
      console.error('Unable to change the selected language:', error);
    }
  };

  return (
    <main className="mx-auto max-w-4xl space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-fog-silver">
          {t('settings:title')}
        </h1>
        <p className="mt-1 text-cloud-grey">{t('settings:subtitle')}</p>
      </header>

      <Card className="glass-surface space-y-5 border border-rain-mist/30 p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rain-mist/20 bg-rain-blue/20 text-rain-mist">
            <Languages className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-semibold text-fog-silver">
              {t('settings:languageTitle')}
            </h2>
            <p className="mt-1 text-sm text-cloud-grey">
              {t('settings:languageDescription')}
            </p>
          </div>
        </div>

        <div className="max-w-md">
          <label className="label" htmlFor="application-language">
            {t('settings:languageLabel')}
          </label>
          <select
            id="application-language"
            className="input"
            value={selectedLanguage}
            onChange={changeLanguage}
          >
            {SUPPORTED_LANGUAGES.map((language) => (
              <option key={language} value={language}>
                {t(LANGUAGE_LABELS[language])}
              </option>
            ))}
          </select>
        </div>
        <p className="text-sm text-cloud-grey">{t('settings:saved')}</p>
        {selectedLanguage === 'ar' && (
          <p className="rounded-lg border border-rain-mist/20 bg-rain-blue/10 p-3 text-sm text-fog-silver">
            {t('settings:rtlNotice')}
          </p>
        )}
      </Card>
    </main>
  );
};

export default Settings;
