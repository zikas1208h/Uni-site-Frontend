import React, { useState, useRef } from 'react';
import { authAPI } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import './SetupCredentials.css';

const SetupCredentials = ({ user, onComplete }) => {
  const { t, isRTL } = useLanguage();
  const [step, setStep] = useState(1); // 1 | 2 | 3 | 'done'
  const [newEmail, setNewEmail] = useState('');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [verifyToken, setVerifyToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [resendTimer, setResendTimer] = useState(0);
  const otpRefs = useRef([]);

  const pwStrength = (() => {
    if (!newPassword) return { score: 0, label: '' };
    let s = 0;
    if (newPassword.length >= 8) s++;
    if (newPassword.length >= 12) s++;
    if (/[A-Z]/.test(newPassword)) s++;
    if (/[0-9]/.test(newPassword)) s++;
    if (/[^A-Za-z0-9]/.test(newPassword)) s++;
    if (s <= 1) return { score: s, label: t('setup.strengthWeak'), color: '#ef4444' };
    if (s <= 3) return { score: s, label: t('setup.strengthFair'), color: '#f59e0b' };
    if (s <= 4) return { score: s, label: t('setup.strengthGood'), color: '#22c55e' };
    return { score: s, label: t('setup.strengthStrong'), color: '#71717a' };
  })();

  const startResendTimer = () => {
    setResendTimer(60);
    const iv = setInterval(() => {
      setResendTimer((tSec) => {
        if (tSec <= 1) {
          clearInterval(iv);
          return 0;
        }
        return tSec - 1;
      });
    }, 1000);
  };

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (!newEmail) return setError(t('setup.errEmail'));
    setLoading(true);
    try {
      const r = await authAPI.sendOtp(newEmail);
      setInfo(r.data.message);
      setStep(2);
      startResendTimer();
    } catch (err) {
      setError(err.response?.data?.message || t('setup.errSend'));
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (resendTimer > 0) return;
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const r = await authAPI.sendOtp(newEmail);
      setInfo(r.data.message);
      setOtp(['', '', '', '', '', '']);
      startResendTimer();
    } catch (err) {
      setError(err.response?.data?.message || t('setup.errResend'));
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (idx, val) => {
    if (!/^\d?$/.test(val)) return;
    const next = [...otp];
    next[idx] = val;
    setOtp(next);
    if (val && idx < 5) otpRefs.current[idx + 1]?.focus();
  };

  const handleOtpKeyDown = (idx, e) => {
    if (e.key === 'Backspace' && !otp[idx] && idx > 0) {
      otpRefs.current[idx - 1]?.focus();
    }
  };

  const handleOtpPaste = (e) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted.length === 6) {
      setOtp(pasted.split(''));
      otpRefs.current[5]?.focus();
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    const code = otp.join('');
    if (code.length < 6) return setError(t('setup.errCodeLength'));
    setError('');
    setLoading(true);
    try {
      const r = await authAPI.verifyOtp(code);
      setVerifyToken(r.data.verifyToken);
      setInfo('');
      setStep(3);
    } catch (err) {
      setError(err.response?.data?.message || t('setup.errInvalidCode'));
    } finally {
      setLoading(false);
    }
  };

  const handleSetPassword = async (e) => {
    e.preventDefault();
    setError('');
    if (newPassword.length < 8) return setError(t('setup.errPwShort'));
    if (newPassword !== confirmPass) return setError(t('setup.errPwMismatch'));
    setLoading(true);
    try {
      const r = await authAPI.setupCredentials({ newEmail, newPassword, verifyToken });
      setStep('done');
      setTimeout(() => onComplete(r.data.token, r.data.user), 1800);
    } catch (err) {
      setError(err.response?.data?.message || t('setup.errUpdate'));
    } finally {
      setLoading(false);
    }
  };

  const STEPS = [
    { n: 1, label: t('setup.stepEmail') },
    { n: 2, label: t('setup.stepVerify') },
    { n: 3, label: t('setup.stepPassword') },
  ];
  const backArrow = isRTL ? '→' : '←';

  return (
    <div className="sc-overlay">
      <div className="sc-modal">
        <div className="sc-header">
          <div className="sc-logo">🎓</div>
          <h1>{t('setup.title')}</h1>
          <p>{t('setup.welcomePrefix')} <strong>{user?.firstName}</strong>! {t('setup.welcomeSuffix')}</p>
        </div>

        {step !== 'done' && (
          <div className="sc-progress">
            {STEPS.map((s, i) => (
              <React.Fragment key={s.n}>
                <div className={`sc-step ${step >= s.n ? 'active' : ''} ${step > s.n ? 'done' : ''}`}>
                  <div className="sc-step-dot">{step > s.n ? '✓' : s.n}</div>
                  <span>{s.label}</span>
                </div>
                {i < STEPS.length - 1 && <div className={`sc-step-line ${step > s.n ? 'done' : ''}`} />}
              </React.Fragment>
            ))}
          </div>
        )}

        {error && <div className="sc-alert sc-alert--err">⚠️ {error}</div>}
        {info && <div className="sc-alert sc-alert--ok">✅ {info}</div>}

        {step === 1 && (
          <form className="sc-form" onSubmit={handleSendOtp}>
            <div className="sc-field">
              <label>{t('setup.newEmailLabel')}</label>
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder={t('setup.newEmailPlaceholder')}
                required
                autoFocus
              />
              <span className="sc-hint">{t('setup.newEmailHint')}</span>
            </div>
            <button type="submit" className="sc-btn" disabled={loading}>
              {loading ? <span className="sc-spinner" /> : t('setup.sendCode')}
            </button>
          </form>
        )}

        {step === 2 && (
          <form className="sc-form" onSubmit={handleVerifyOtp}>
            <div className="sc-field">
              <label>{t('setup.enterCodeLabel')} <strong>{newEmail}</strong></label>
              <div className="sc-otp-row" onPaste={handleOtpPaste}>
                {otp.map((d, i) => (
                  <input
                    key={i}
                    ref={(el) => { otpRefs.current[i] = el; }}
                    className="sc-otp-box"
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={d}
                    onChange={(e) => handleOtpChange(i, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(i, e)}
                    autoFocus={i === 0}
                  />
                ))}
              </div>
              <button
                type="button"
                className="sc-resend"
                onClick={handleResend}
                disabled={resendTimer > 0 || loading}
              >
                {resendTimer > 0 ? t('setup.resendIn', { count: resendTimer }) : t('setup.resendCode')}
              </button>
            </div>
            <div className="sc-form-row">
              <button type="button" className="sc-btn sc-btn--ghost" onClick={() => { setStep(1); setOtp(['', '', '', '', '', '']); setError(''); }}>
                {backArrow} {t('common.back')}
              </button>
              <button type="submit" className="sc-btn" disabled={loading || otp.join('').length < 6}>
                {loading ? <span className="sc-spinner" /> : t('setup.verifyCode')}
              </button>
            </div>
          </form>
        )}

        {step === 3 && (
          <form className="sc-form" onSubmit={handleSetPassword}>
            <div className="sc-field">
              <label>{t('setup.newPassword')}</label>
              <div className="sc-pwd-wrap">
                <input
                  type={showPwd ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={t('setup.min8Chars')}
                  required
                  autoFocus
                />
                <button type="button" className="sc-pwd-eye" onClick={() => setShowPwd((p) => !p)}>
                  {showPwd ? '🙈' : '👁️'}
                </button>
              </div>
              {newPassword && (
                <div className="sc-strength">
                  <div className="sc-strength-bar">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <div key={n} className="sc-strength-seg" style={{ background: n <= pwStrength.score ? pwStrength.color : '#e2e8f0' }} />
                    ))}
                  </div>
                  <span style={{ color: pwStrength.color, fontSize: 12, fontWeight: 700 }}>{pwStrength.label}</span>
                </div>
              )}
            </div>
            <div className="sc-field">
              <label>{t('setup.confirmPassword')}</label>
              <input
                type={showPwd ? 'text' : 'password'}
                value={confirmPass}
                onChange={(e) => setConfirmPass(e.target.value)}
                placeholder={t('setup.reenterPassword')}
                required
              />
              {confirmPass && newPassword !== confirmPass && (
                <span className="sc-mismatch">{t('setup.errPwMismatch')}</span>
              )}
            </div>
            <div className="sc-form-row">
              <button type="button" className="sc-btn sc-btn--ghost" onClick={() => { setStep(2); setError(''); }}>
                {backArrow} {t('common.back')}
              </button>
              <button type="submit" className="sc-btn" disabled={loading || newPassword !== confirmPass || newPassword.length < 8}>
                {loading ? <span className="sc-spinner" /> : t('setup.saveContinue')}
              </button>
            </div>
          </form>
        )}

        {step === 'done' && (
          <div className="sc-done">
            <div className="sc-done-icon">🎉</div>
            <h2>{t('setup.doneTitle')}</h2>
            <p>{t('setup.doneDesc')}</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default SetupCredentials;
