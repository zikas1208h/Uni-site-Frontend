import React, { useState, useRef, useEffect } from 'react';
import { useLanguage } from '../context/LanguageContext';
import './LanguageSwitcher.css';

const LanguageSwitcher = ({ compact = false, align = 'right' }) => {
  const { language, setLanguage, languages, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  const list = languages || [
    { code: 'en', short: 'EN', nativeName: 'English', name: 'English' },
    { code: 'ar', short: 'AR', nativeName: 'العربية', name: 'Arabic' },
  ];
  const current = list.find((l) => l.code === language) || list[0];

  useEffect(() => {
    const onPointerDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const handleSelect = async (code) => {
    setOpen(false);
    await setLanguage(code);
  };

  return (
    <div className={`lang-switch ${compact ? 'lang-switch--compact' : ''}`} ref={wrapRef}>
      <button
        type="button"
        className="lang-switch-trigger"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t('language.select') || 'Select language'}
        title={current.nativeName}
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <line x1="2" y1="12" x2="22" y2="12" />
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
        </svg>
        <span className="lang-switch-code">{current.short}</span>
        {!compact && <span className="lang-switch-caret">▾</span>}
      </button>

      {open && (
        <div
          className={`lang-switch-menu lang-switch-menu--${align}`}
          role="listbox"
          aria-label={t('language.select') || 'Select language'}
        >
          {list.map((item) => {
            const active = item.code === language;
            return (
              <button
                key={item.code}
                type="button"
                role="option"
                aria-selected={active}
                className={`lang-switch-option ${active ? 'is-active' : ''}`}
                onClick={() => handleSelect(item.code)}
              >
                <span className="lang-opt-short">{item.short}</span>
                <span className="lang-opt-native">{item.nativeName}</span>
                {active && <span className="lang-opt-check" aria-hidden="true">✓</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default LanguageSwitcher;
