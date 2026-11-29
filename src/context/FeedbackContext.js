import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';
import { CheckCircle2, AlertTriangle, Info, X, AlertCircle } from 'lucide-react';
import { useLanguage } from './LanguageContext';
import '../components/FeedbackOverlay.css';

const FeedbackContext = createContext({
  toast: () => {},
  confirm: async () => false,
});

export const FeedbackProvider = ({ children }) => {
  const { t } = useLanguage();
  const [toasts, setToasts] = useState([]);
  const [dialog, setDialog] = useState(null);
  const resolverRef = useRef(null);
  const confirmBtnRef = useRef(null);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback((message, type = 'info', duration = 4500) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message: String(message || ''), type }]);
    if (duration > 0) {
      setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, duration);
    }
  }, []);

  const confirm = useCallback((message, opts = {}) => {
    return new Promise((resolve) => {
      resolverRef.current = resolve;
      setDialog({
        title: opts.title || t('feedback.confirmTitle'),
        message: String(message || ''),
        confirmText: opts.confirmText || t('feedback.confirmBtn'),
        cancelText: opts.cancelText || t('feedback.cancelBtn'),
        danger: Boolean(opts.danger),
      });
    });
  }, [t]);

  const closeDialog = useCallback((accepted) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setDialog(null);
    if (typeof resolve === 'function') resolve(accepted);
  }, []);

  useEffect(() => {
    if (!dialog) return undefined;
    const focusTimer = setTimeout(() => confirmBtnRef.current?.focus(), 20);
    const onKeyDown = (e) => {
      if (e.key === 'Escape') closeDialog(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [dialog, closeDialog]);

  const ToastIcon = ({ type }) => {
    if (type === 'success') return <CheckCircle2 size={18} strokeWidth={2} aria-hidden="true" />;
    if (type === 'error') return <AlertCircle size={18} strokeWidth={2} aria-hidden="true" />;
    if (type === 'warning') return <AlertTriangle size={18} strokeWidth={2} aria-hidden="true" />;
    return <Info size={18} strokeWidth={2} aria-hidden="true" />;
  };

  return (
    <FeedbackContext.Provider value={{ toast, confirm }}>
      {children}

      {/* Monochrome Toast Stack */}
      <div className="fb-toast-region" aria-live="polite" aria-atomic="true">
        {toasts.map((item) => (
          <div key={item.id} className={`fb-toast fb-toast--${item.type}`} role="status">
            <span className="fb-toast-icon"><ToastIcon type={item.type} /></span>
            <span className="fb-toast-msg">{item.message}</span>
            <button
              type="button"
              className="fb-toast-close"
              onClick={() => dismissToast(item.id)}
              aria-label={t('notif.close')}
            >
              <X size={15} strokeWidth={2} />
            </button>
          </div>
        ))}
      </div>

      {/* Monochrome Confirm Dialog */}
      {dialog && (
        <div
          className="fb-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeDialog(false);
          }}
        >
          <div
            className="fb-modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="fb-modal-title"
            aria-describedby="fb-modal-desc"
          >
            <div className="fb-modal-head">
              <AlertTriangle size={20} strokeWidth={1.9} aria-hidden="true" />
              <h3 id="fb-modal-title">{dialog.title}</h3>
            </div>
            <p id="fb-modal-desc" className="fb-modal-desc">{dialog.message}</p>
            <div className="fb-modal-actions">
              <button type="button" className="fb-btn fb-btn--secondary" onClick={() => closeDialog(false)}>
                {dialog.cancelText}
              </button>
              <button
                ref={confirmBtnRef}
                type="button"
                className={`fb-btn ${dialog.danger ? 'fb-btn--danger' : 'fb-btn--primary'}`}
                onClick={() => closeDialog(true)}
              >
                {dialog.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </FeedbackContext.Provider>
  );
};

export const useFeedback = () => useContext(FeedbackContext);
