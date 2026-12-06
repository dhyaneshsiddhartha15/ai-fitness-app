import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { useSettings } from '../store/settings';
import en from './en';
import hi from './hi';

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, hi: { translation: hi } },
  lng: useSettings.getState().language,
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnNull: false,
});

// Keep i18next in sync with the persisted language setting (including after rehydration).
useSettings.subscribe((s) => {
  if (i18n.language !== s.language) void i18n.changeLanguage(s.language);
});

export default i18n;
