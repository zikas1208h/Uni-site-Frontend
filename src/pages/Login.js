import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth, isAnyAdmin } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import LanguageSwitcher from '../components/LanguageSwitcher';
import './Login.css';

const preloadRoleEntry = (user) => {
  const schedule = window.requestIdleCallback
    ? (fn) => window.requestIdleCallback(fn, { timeout: 1500 })
    : (fn) => setTimeout(fn, 600);

  schedule(() => {
    if (isAnyAdmin(user)) {
      import('./admin/AdminDashboard').catch(() => {});
    } else {
      import('./Dashboard').catch(() => {});
    }
  });
};

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const { login } = useAuth();
  const { darkMode, toggleDarkMode } = useTheme();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const attemptLogin = async (credentials) => {
    const data = await login(credentials);
    preloadRoleEntry(data?.user);
    navigate(isAnyAdmin(data?.user) ? '/admin/dashboard' : '/dashboard');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    setRetrying(false);

    try {
      await attemptLogin({ email, password });
    } catch (err) {
      const status = err.response?.status;
      const isNetworkError = !err.response;
      const isTransient = isNetworkError || status === 429 || status === 502 || status === 503 || status === 504 || status >= 500;

      if (isTransient) {
        setRetrying(true);
        const retryAfterSec = parseInt(err.response?.headers?.['retry-after'], 10);
        const jitterMs = 800 + Math.floor(Math.random() * 1600);
        const delayMs = status === 429 && !Number.isNaN(retryAfterSec)
          ? Math.min(6000, retryAfterSec * 1000 + Math.floor(Math.random() * 900))
          : jitterMs;

        try {
          await new Promise((r) => setTimeout(r, delayMs));
          await attemptLogin({ email, password });
          return;
        } catch (retryErr) {
          const retryStatus = retryErr.response?.status;
          if (retryStatus === 401) {
            setError(retryErr.response?.data?.message || t('login.invalidCreds'));
          } else if (retryStatus === 429) {
            setError(retryErr.response?.data?.message || t('login.highTraffic'));
          } else if (!retryErr.response || retryStatus >= 500) {
            setError(t('login.connectionFailed'));
          } else {
            setError(retryErr.response?.data?.message || t('login.loginFailed'));
          }
        } finally {
          setRetrying(false);
        }
      } else {
        setError(err.response?.data?.message || t('login.loginFailed'));
      }
    } finally {
      setLoading(false);
    }
  };

  const btnLabel = () => {
    if (retrying) {
      return (
        <span className="login-btn-content">
          <span className="login-spinner" /> {t('login.retrying')}
        </span>
      );
    }
    if (loading) {
      return (
        <span className="login-btn-content">
          <span className="login-spinner" /> {t('login.loading')}
        </span>
      );
    }
    return t('login.submit');
  };

  return (
    <div className="login-container">
      <div className="auth-floating-controls">
        <LanguageSwitcher compact />
        <button
          type="button"
          className="auth-theme-btn"
          onClick={toggleDarkMode}
          aria-label={darkMode ? t('theme.light') : t('theme.dark')}
          title={darkMode ? t('theme.light') : t('theme.dark')}
        >
          {darkMode ? (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="5" />
              <line x1="12" y1="1" x2="12" y2="3" />
              <line x1="12" y1="21" x2="12" y2="23" />
              <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
              <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
              <line x1="1" y1="12" x2="3" y2="12" />
              <line x1="21" y1="12" x2="23" y2="12" />
              <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
              <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
          )}
        </button>
      </div>

      <div className="login-box">
        <div className="login-header">
          <div className="login-icon">
            <img src="/logo.jpg" alt="HNU Logo" className="login-logo-img" />
          </div>
          <h2>{t('login.title')}</h2>
          <p className="login-subtitle">{t('login.subtitle')}</p>
        </div>
        {error && <div className="error-message" role="alert">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="email">{t('login.email')}</label>
            <input
              type="email"
              id="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder={t('login.emailPlaceholder')}
              autoComplete="email"
            />
          </div>
          <div className="form-group">
            <label htmlFor="password">{t('login.password')}</label>
            <div className="password-field-wrap">
              <input
                type={showPassword ? 'text' : 'password'}
                id="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder={t('login.passwordPlaceholder')}
                autoComplete="current-password"
              />
              <button
                type="button"
                className="password-toggle-btn"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? t('login.hidePassword') : t('login.showPassword')}
                title={showPassword ? t('login.hidePassword') : t('login.showPassword')}
              >
                {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
              </button>
            </div>
          </div>
          <button type="submit" disabled={loading || retrying} className="btn-primary login-submit-btn">
            {btnLabel()}
          </button>
        </form>
        <p className="register-link">
          <Link to="/forgot-password">{t('login.forgotPassword')}</Link>
        </p>
        <p className="register-link">
          {t('login.noAccount')} <Link to="/register">{t('login.register')}</Link>
        </p>
      </div>
    </div>
  );
};

export default Login;
