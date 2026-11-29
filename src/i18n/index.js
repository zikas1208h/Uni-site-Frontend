import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en';
import ar from './ar';

export const SUPPORTED_LANGUAGES = [
  { code: 'en', short: 'EN', name: 'English', nativeName: 'English', dir: 'ltr' },
  { code: 'ar', short: 'AR', name: 'Arabic', nativeName: 'العربية', dir: 'rtl' },
];

const SUPPORTED_CODES = new Set(SUPPORTED_LANGUAGES.map((l) => l.code));
const loadedLocales = new Map([
  ['en', en],
  ['ar', ar],
]);

export const normalizeLanguageCode = (code) =>
  SUPPORTED_CODES.has(code) ? code : 'en';

export const loadLanguage = async (rawCode) => {
  const code = normalizeLanguageCode(rawCode);
  return loadedLocales.get(code) || en;
};

const savedLanguage = normalizeLanguageCode(
  typeof window !== 'undefined' ? localStorage.getItem('language') : 'en'
);

i18n
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      ar: { translation: ar },
    },
    lng: savedLanguage,
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
  });

export default i18n;
