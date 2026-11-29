import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Sun, Moon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { useFeedback } from '../context/FeedbackContext';
import LanguageSwitcher from '../components/LanguageSwitcher';
import './Register.css';

const getCurrentSemester = () => {
  const month = new Date().getMonth() + 1;
  if (month >= 2 && month <= 7) return 'Spring';
  return 'Fall';
};

const getCurrentYear = () => new Date().getFullYear();

const MAJORS = ['Data Science', 'Multimedia', 'Robotics & AI'];

const Register = () => {
  const [formData, setFormData] = useState({
    studentId: '',
    email: '',
    password: '',
    confirmPassword: '',
    firstName: '',
    lastName: '',
    department: 'Computer Science',
    major: '',
    semester: getCurrentSemester(),
    academicYear: getCurrentYear(),
    year: 1,
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { register } = useAuth();
  const { darkMode, toggleDarkMode } = useTheme();
  const { t } = useLanguage();
  const { toast } = useFeedback();
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (formData.password.length < 8) {
      setError(t('register.pwTooShort'));
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError(t('register.pwMismatch'));
      return;
    }

    setLoading(true);
    try {
      const { confirmPassword: _confirmPassword, ...dataToSend } = formData;
      await register(dataToSend);
      toast(t('register.success'), 'success');
      navigate('/login');
    } catch (err) {
      setError(err.response?.data?.message || t('register.failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="register-container">
      <div className="auth-floating-controls">
        <LanguageSwitcher compact />
        <button
          type="button"
          className="auth-theme-btn"
          onClick={toggleDarkMode}
          aria-label={darkMode ? t('theme.light') : t('theme.dark')}
          title={darkMode ? t('theme.light') : t('theme.dark')}
        >
          {darkMode ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
        </button>
      </div>

      <div className="register-box">
        <div className="register-header">
          <div className="register-icon">
            <img src="/logo.jpg" alt="HNU Logo" className="register-logo-img" />
          </div>
          <h2>{t('register.title')}</h2>
          <p className="register-subtitle">{t('register.subtitle')}</p>
        </div>

        {error && <div className="error-message" role="alert">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="studentId">{t('register.studentId')}</label>
              <input
                type="text"
                id="studentId"
                name="studentId"
                value={formData.studentId}
                onChange={handleChange}
                required
                placeholder={t('register.studentIdPlaceholder')}
              />
            </div>
            <div className="form-group">
              <label htmlFor="email">{t('register.email')}</label>
              <input
                type="email"
                id="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                required
                placeholder={t('register.emailPlaceholder')}
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="firstName">{t('register.firstName')}</label>
              <input
                type="text"
                id="firstName"
                name="firstName"
                value={formData.firstName}
                onChange={handleChange}
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="lastName">{t('register.lastName')}</label>
              <input
                type="text"
                id="lastName"
                name="lastName"
                value={formData.lastName}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="department">{t('register.department')}</label>
              <input
                type="text"
                id="department"
                name="department"
                value={formData.department}
                readOnly
                className="input-readonly"
              />
            </div>
            <div className="form-group">
              <label htmlFor="semester">{t('register.semester')}</label>
              <input
                type="text"
                id="semester"
                name="semester"
                value={`${formData.semester} ${formData.academicYear}`}
                readOnly
                className="input-readonly"
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="major">{t('register.major')}</label>
              <select
                id="major"
                name="major"
                value={formData.major}
                onChange={handleChange}
                required
              >
                <option value="">{t('register.selectMajor')}</option>
                {MAJORS.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="year">{t('register.year')}</label>
              <select
                id="year"
                name="year"
                value={formData.year}
                onChange={handleChange}
                required
              >
                <option value={1}>{t('register.year1')}</option>
                <option value={2}>{t('register.year2')}</option>
                <option value={3}>{t('register.year3')}</option>
                <option value={4}>{t('register.year4')}</option>
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="password">{t('register.password')}</label>
              <input
                type="password"
                id="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                required
                minLength={8}
              />
            </div>
            <div className="form-group">
              <label htmlFor="confirmPassword">{t('register.confirmPassword')}</label>
              <input
                type="password"
                id="confirmPassword"
                name="confirmPassword"
                value={formData.confirmPassword}
                onChange={handleChange}
                required
                minLength={8}
              />
            </div>
          </div>

          <button type="submit" disabled={loading} className="btn-primary register-submit-btn">
            {loading ? t('register.loading') : t('register.submit')}
          </button>
        </form>

        <p className="login-link">
          {t('register.haveAccount')} <Link to="/login">{t('register.login')}</Link>
        </p>
      </div>
    </div>
  );
};

export default Register;
