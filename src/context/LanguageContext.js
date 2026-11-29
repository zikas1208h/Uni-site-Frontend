import React, { createContext, useState, useContext, useEffect, useCallback } from 'react';
import i18n, {
  SUPPORTED_LANGUAGES,
  loadLanguage,
  normalizeLanguageCode,
} from '../i18n';

const LanguageContext = createContext();

export const useLanguage = () => {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
};

export const LanguageProvider = ({ children }) => {
  const [language, setLanguageState] = useState(() =>
    normalizeLanguageCode(localStorage.getItem('language'))
  );
  const [bundleRevision, setBundleRevision] = useState(0);

  const meta = SUPPORTED_LANGUAGES.find((l) => l.code === language) || SUPPORTED_LANGUAGES[0];
  const isRTL = meta.dir === 'rtl';

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = meta.dir;
    document.body.classList.toggle('rtl', isRTL);
  }, [language, meta.dir, isRTL]);

  useEffect(() => {
    let active = true;
    loadLanguage(language)
      .then(() => i18n.changeLanguage(language))
      .then(() => {
        if (active) setBundleRevision((r) => r + 1);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [language]);

  const setLanguage = useCallback(async (rawCode) => {
    const code = normalizeLanguageCode(rawCode);
    localStorage.setItem('language', code);
    try {
      await loadLanguage(code);
      await i18n.changeLanguage(code);
    } catch {}
    setLanguageState(code);
    setBundleRevision((r) => r + 1);
  }, []);

  const t = useCallback(
    (key, options) => {
      void bundleRevision;
      return i18n.t(key, options);
    },
    [bundleRevision]
  );

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
        isRTL,
        t,
        languages: SUPPORTED_LANGUAGES,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};
