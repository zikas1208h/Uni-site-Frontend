import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sun, Moon, Eye, EyeOff } from 'lucide-react';
import { authAPI } from '../services/api';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { useFeedback } from '../context/FeedbackContext';
import LanguageSwitcher from '../components/LanguageSwitcher';
import './Login.css';

const ForgotPassword = () => {
  const { darkMode, toggleDarkMode } = useTheme();
  const { t } = useLanguage();
  const { toast } = useFeedback();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const res = await authAPI.forgotPassword({ email: email.trim() });
      setInfo(res.data?.message || t('forgotPw.codeSent'));
      setStep(2);
    } catch (err) {
      setError(err.response?.data?.message || t('forgotPw.requestFailed'));
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setError('');
    if (newPassword.length < 8) {
      setError(t('register.pwTooShort'));
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(t('register.pwMismatch'));
      return;
    }
    setLoading(true);
    try {
      const res = await authAPI.resetPassword({
        email: email.trim(),
        otp: otp.trim(),
        newPassword,
      });
      toast(res.data?.message || t('forgotPw.resetSuccess'), 'success');
      navigate('/login');
    } catch (err) {
      setError(err.response?.data?.message || t('forgotPw.resetFailed'));
    } finally {
      setLoading(false);
    }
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
          {darkMode ? <Sun size={16} /> : <Moon size={16} />}
        </button>
      </div>

      <div className="login-box">
        <div className="login-header">
          <div className="login-icon">
            <img src="/logo.jpg" alt="HNU Logo" className="login-logo-img" />
          </div>
          <h2>{t('forgotPw.title')}</h2>
          <p className="login-subtitle">
            {step === 1 ? t('forgotPw.subtitleStep1') : t('forgotPw.subtitleStep2')}
          </p>
        </div>

        {error && <div className="error-message" role="alert">{error}</div>}
        {info && <div className="reg-banner reg-banner--open">{info}</div>}

        {step === 1 ? (
          <form onSubmit={handleRequestOtp}>
            <div className="form-group">
              <label htmlFor="fp-email">{t('login.email')}</label>
              <input
                id="fp-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder={t('login.emailPlaceholder')}
                autoComplete="email"
              />
            </div>
            <button type="submit" className="login-submit-btn" disabled={loading}>
              {loading ? t('forgotPw.sending') : t('forgotPw.sendCode')}
            </button>
          </form>
        ) : (
          <form onSubmit={handleReset}>
            <div className="form-group">
              <label htmlFor="fp-otp">{t('forgotPw.otpLabel')}</label>
              <input
                id="fp-otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                required
                placeholder="123456"
              />
            </div>
            <div className="form-group">
              <label htmlFor="fp-pass">{t('forgotPw.newPassword')}</label>
              <div className="password-field-wrap">
                <input
                  id="fp-pass"
                  type={showPass ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  placeholder={t('login.passwordPlaceholder')}
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowPass((s) => !s)}
                  aria-label={showPass ? t('login.hidePassword') : t('login.showPassword')}
                >
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            <div className="form-group">
              <label htmlFor="fp-confirm">{t('register.confirmPassword')}</label>
              <input
                id="fp-confirm"
                type={showPass ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                placeholder={t('register.confirmPassword')}
                autoComplete="new-password"
              />
            </div>
            <button type="submit" className="login-submit-btn" disabled={loading}>
              {loading ? t('forgotPw.resetting') : t('forgotPw.resetBtn')}
            </button>
          </form>
        )}

        <p className="register-link">
          <Link to="/login">{t('forgotPw.backToLogin')}</Link>
        </p>
      </div>
    </div>
  );
};

export default ForgotPassword;
