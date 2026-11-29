import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { courseAPI } from '../../services/api';
import { useAuth, isSuperAdmin } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import './CreateCourse.css';

const CreateCourse = () => {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { user } = useAuth();

  // Guard: only superadmins may create courses
  useEffect(() => {
    if (user && !isSuperAdmin(user)) {
      navigate('/admin/dashboard');
    }
  }, [user, navigate]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [formData, setFormData] = useState({
    courseCode: '',
    courseName: '',
    description: '',
    credits: 3,
    instructor: '',
    semester: 'Fall',
    year: 2026,
    scheduleDays: [],
    scheduleTime: '',
    hasPractical: false,
  });

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleDaysChange = (day) => {
    const days = [...formData.scheduleDays];
    const index = days.indexOf(day);

    if (index > -1) {
      days.splice(index, 1);
    } else {
      days.push(day);
    }

    setFormData({ ...formData, scheduleDays: days });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      const courseData = {
        courseCode: formData.courseCode,
        courseName: formData.courseName,
        description: formData.description,
        credits: parseInt(formData.credits),
        instructor: formData.instructor,
        semester: formData.semester,
        year: parseInt(formData.year),
        hasPractical: formData.hasPractical,
        schedule: {
          days: formData.scheduleDays,
          time: formData.scheduleTime
        }
      };

      await courseAPI.createCourse(courseData);
      setSuccess(t('createCourse.success'));

      setTimeout(() => {
        navigate('/admin/dashboard');
      }, 2000);
    } catch (err) {
      setError(err.response?.data?.message || t('createCourse.error'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="create-course">
      <div className="create-course-header">
        <h1>➕ {t('createCourse.title')}</h1>
        <p>{t('createCourse.subtitle')}</p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <form onSubmit={handleSubmit} className="course-form">
        <div className="form-section">
          <h2>{t('createCourse.infoSection')}</h2>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="courseCode">{t('createCourse.courseCode')} *</label>
              <input
                type="text"
                id="courseCode"
                name="courseCode"
                value={formData.courseCode}
                onChange={handleChange}
                required
                placeholder="e.g., CS101"
              />
            </div>

            <div className="form-group">
              <label htmlFor="courseName">{t('createCourse.courseName')} *</label>
              <input
                type="text"
                id="courseName"
                name="courseName"
                value={formData.courseName}
                onChange={handleChange}
                required
                placeholder="e.g., Introduction to Programming"
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="description">{t('createCourse.description')} *</label>
            <textarea
              id="description"
              name="description"
              value={formData.description}
              onChange={handleChange}
              required
              rows="4"
              placeholder={t('createCourse.description')}
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="credits">{t('createCourse.credits')} *</label>
              <input
                type="number"
                id="credits"
                name="credits"
                value={formData.credits}
                onChange={handleChange}
                required
                min="1"
                max="6"
              />
            </div>

            <div className="form-group">
              <label htmlFor="instructor">{t('createCourse.instructor')} *</label>
              <input
                type="text"
                id="instructor"
                name="instructor"
                value={formData.instructor}
                onChange={handleChange}
                required
                placeholder="Dr. ..."
              />
            </div>
          </div>
          <div className="form-group" style={{ marginTop: 8 }}>
            <label style={{ display:'flex', alignItems:'center', gap:10, cursor:'pointer', userSelect:'none' }}>
              <input
                type="checkbox"
                checked={formData.hasPractical}
                onChange={e => setFormData({ ...formData, hasPractical: e.target.checked })}
                style={{ width:18, height:18, cursor:'pointer' }}
              />
              <span>🔬 <strong>{t('createCourse.hasPractical')}</strong></span>
            </label>
            <small style={{ color:'#64748b', marginTop:4, display:'block', paddingLeft:28 }}>
              {t('createCourse.hasPracticalHint')}
            </small>
          </div>
        </div>

        <div className="form-section">
          <h2>{t('createCourse.scheduleSection')}</h2>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="semester">{t('createCourse.semester')} *</label>
              <select
                id="semester"
                name="semester"
                value={formData.semester}
                onChange={handleChange}
                required
              >
                <option value="Fall">{t('common.fall')}</option>
                <option value="Spring">{t('common.spring')}</option>
                <option value="Summer">{t('common.summer')}</option>
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="year">{t('createCourse.year')} *</label>
              <input
                type="number"
                id="year"
                name="year"
                value={formData.year}
                onChange={handleChange}
                required
                min="2024"
                max="2030"
              />
            </div>
          </div>

          <div className="form-group">
            <label>{t('createCourse.daysOfWeek')}</label>
            <div className="days-selector">
              {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(day => (
                <label key={day} className="day-checkbox">
                  <input
                    type="checkbox"
                    checked={formData.scheduleDays.includes(day)}
                    onChange={() => handleDaysChange(day)}
                  />
                  <span>{t(`schedule.${day.toLowerCase()}`)}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="scheduleTime">{t('createCourse.timeLabel')}</label>
            <input
              type="text"
              id="scheduleTime"
              name="scheduleTime"
              value={formData.scheduleTime}
              onChange={handleChange}
              required
              placeholder="10:00 AM - 11:30 AM"
            />
          </div>
        </div>

        <div className="form-actions">
          <button type="button" onClick={() => navigate('/admin/dashboard')} className="btn-secondary">
            {t('common.cancel')}
          </button>
          <button type="submit" disabled={loading} className="btn-primary">
            {loading ? t('createCourse.saving') : t('createCourse.save')}
          </button>
        </div>
      </form>
    </div>
  );
};

export default CreateCourse;

