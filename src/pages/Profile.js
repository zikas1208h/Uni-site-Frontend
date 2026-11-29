import React, { useState, useEffect, useRef } from 'react';
import { studentAPI, gradeAPI, API_URL } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import Icon from '../components/Icon';
import './Profile.css';

const gradeClass = (g) => {
  if (!g) return '';
  const map = { 'A+': 'a-plus', 'A': 'a', 'A-': 'a-minus', 'B+': 'b-plus', 'B': 'b', 'B-': 'b-minus', 'C+': 'c-plus', 'C': 'c', 'C-': 'c-minus', 'D+': 'd-plus', 'D': 'd', 'F': 'f' };
  return 'grade-' + (map[g] || g.toLowerCase());
};

const Profile = () => {
  useAuth();
  const { t } = useLanguage();
  const [profile, setProfile] = useState(null);
  const [gpaData, setGpaData] = useState({ gpa: 0, totalCredits: 0 });
  const [grades, setGrades] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState('');
  const [pwdForm, setPwdForm] = useState({ current: '', next: '', confirm: '' });
  const [pwdMsg, setPwdMsg]   = useState({ text: '', ok: true });
  const [pwdSaving, setPwdSaving] = useState(false);
  const fileRef = useRef();

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [profileRes, gpaRes, gradesRes] = await Promise.all([
          studentAPI.getProfile(),
          gradeAPI.getGPA().catch(() => ({ data: { gpa: 0, totalCredits: 0 } })),
          gradeAPI.getStudentGrades().catch(() => ({ data: [] })),
        ]);
        setProfile(profileRes.data);
        setGpaData(gpaRes.data || { gpa: 0, totalCredits: 0 });
        setGrades(gradesRes.data || []);
      } catch (err) {
        console.error(err);
        setFetchError(err.response?.data?.message || err.message || 'Failed to load profile');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const handlePictureUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    setUploadMsg('');
    try {
      const formData = new FormData();
      formData.append('profilePicture', file);
      const res = await studentAPI.uploadProfilePicture(formData);
      setProfile(res.data.user);
      setUploadMsg(t('profile.uploadOk'));
    } catch {
      setUploadMsg(t('profile.uploadFail'));
    } finally {
      setUploading(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (pwdForm.next !== pwdForm.confirm) {
      setPwdMsg({ text: t('profile.pwMismatch'), ok: false }); return;
    }
    if (pwdForm.next.length < 8) {
      setPwdMsg({ text: t('profile.pwTooShort'), ok: false }); return;
    }
    setPwdSaving(true);
    try {
      const res = await studentAPI.changePassword({ currentPassword: pwdForm.current, newPassword: pwdForm.next });
      if (res.data?.token) {
        localStorage.setItem('token', res.data.token);
      }
      setPwdMsg({ text: '✅ ' + res.data.message, ok: true });
      setPwdForm({ current: '', next: '', confirm: '' });
    } catch (err) {
      setPwdMsg({ text: '❌ ' + (err.response?.data?.message || 'Failed'), ok: false });
    }
    setPwdSaving(false);
    setTimeout(() => setPwdMsg({ text: '', ok: true }), 4000);
  };

  const getGpaColor = (gpa) => {
    if (gpa >= 3.4) return '#10b981';
    if (gpa >= 3.0) return '#3b82f6';
    if (gpa >= 2.0) return '#f59e0b';
    if (gpa >= 1.0) return '#e67e22';
    return '#ef4444';
  };

  const getGpaLabel = (gpa) => {
    if (gpa >= 3.4) return t('profile.standingGood');
    if (gpa >= 3.0) return t('profile.standingSatisfactory');
    if (gpa >= 2.0) return t('profile.standingPass');
    if (gpa >= 1.0) return t('profile.standingBelow');
    return t('profile.standingProbation');
  };

  const getSemesterLabel = (year) => {
    const keys = { 1: 'register.year1', 2: 'register.year2', 3: 'register.year3', 4: 'register.year4' };
    return keys[year] ? t(keys[year]) : t('common.yearN', { n: year });
  };

  if (loading) return <div className="loading">{t('common.loading')}</div>;
  if (fetchError) return <div className="loading">⚠️ {fetchError}</div>;
  if (!profile) return <div className="loading">{t('common.noData')}</div>;

  const pfpSrc = profile.profilePicture
    ? (profile.profilePicture.startsWith('data:') || profile.profilePicture.startsWith('http://') || profile.profilePicture.startsWith('https://')
        ? profile.profilePicture
        : `${API_URL}/${profile.profilePicture}`)
    : null;

  const initials = `${profile.firstName?.[0] || ''}${profile.lastName?.[0] || ''}`.toUpperCase();

  return (
    <div className="profile-page">
      <div className="profile-card">

        {/* Avatar */}
        <div className="profile-avatar-section">
          <button
            type="button"
            className="profile-avatar-wrapper"
            onClick={() => fileRef.current.click()}
            title={t('profile.clickToChange')}
            aria-label={t('profile.clickToChange')}
          >
            {pfpSrc ? (
              <img src={pfpSrc} alt={t('profile.title')} className="profile-avatar-img" />
            ) : (
              <div className="profile-avatar-initials">{initials}</div>
            )}
            <div className="profile-avatar-overlay"><Icon name="camera" size={20} /></div>
          </button>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" style={{ display: 'none' }} onChange={handlePictureUpload} />
          {uploading && <p className="upload-status uploading">{t('profile.uploading')}</p>}
          {uploadMsg && !uploading && (
            <p className={`upload-status ${uploadMsg === t('profile.uploadFail') ? 'error' : 'success'}`}>{uploadMsg}</p>
          )}
          <p className="avatar-hint">{t('profile.clickHint')}</p>
        </div>

        {/* Name & Role */}
        <div className="profile-name-section">
          <h1>{profile.firstName} {profile.lastName}</h1>
          <span className="profile-role-badge">{profile.role === 'admin' ? t('profile.roleAdmin') : t('profile.roleStudent')}</span>
        </div>

        {/* Info Grid */}
        <div className="profile-info-grid">
          <div className="profile-info-item">
            <span className="profile-info-icon">🪪</span>
            <div>
              <p className="profile-info-label">{t('profile.studentId')}</p>
              <p className="profile-info-value">{profile.studentId}</p>
            </div>
          </div>
          <div className="profile-info-item">
            <span className="profile-info-icon">✉️</span>
            <div>
              <p className="profile-info-label">{t('profile.email')}</p>
              <p className="profile-info-value">{profile.email}</p>
            </div>
          </div>
          <div className="profile-info-item">
            <span className="profile-info-icon">📚</span>
            <div>
              <p className="profile-info-label">{t('profile.major')}</p>
              <p className="profile-info-value">{profile.major}</p>
            </div>
          </div>
          <div className="profile-info-item">
            <span className="profile-info-icon">📅</span>
            <div>
              <p className="profile-info-label">{t('profile.year')}</p>
              <p className="profile-info-value">{getSemesterLabel(profile.year)}</p>
            </div>
          </div>
          {profile.lectureGroup && (
            <div className="profile-info-item">
              <span className="profile-info-icon">👥</span>
              <div>
                <p className="profile-info-label">{t('profile.group')}</p>
                <p className="profile-info-value">{t('common.groupN', { n: profile.lectureGroup })}</p>
              </div>
            </div>
          )}
          {profile.section && (
            <div className="profile-info-item">
              <span className="profile-info-icon">🔬</span>
              <div>
                <p className="profile-info-label">{t('profile.section')}</p>
                <p className="profile-info-value">{t('common.sectionN', { n: profile.section })}</p>
              </div>
            </div>
          )}
          <div className="profile-info-item">
            <span className="profile-info-icon">📖</span>
            <div>
              <p className="profile-info-label">{t('dashboard.enrolledCourses')}</p>
              <p className="profile-info-value">{profile.enrolledCourses?.length || 0} {t('common.courses')}</p>
            </div>
          </div>
          <div className="profile-info-item">
            <span className="profile-info-icon">✅</span>
            <div>
              <p className="profile-info-label">{t('dashboard.completedCourses')}</p>
              <p className="profile-info-value">{grades.length} {t('common.courses')}</p>
            </div>
          </div>
          <div className="profile-info-item">
            <span className="profile-info-icon">🎓</span>
            <div>
              <p className="profile-info-label">{t('dashboard.totalCredits')}</p>
              <p className="profile-info-value">{gpaData.totalCredits} {t('common.credits')}</p>
            </div>
          </div>
          <div className="profile-info-item">
            <span className="profile-info-icon">⭐</span>
            <div>
              <p className="profile-info-label">{t('profile.role') === 'Role' ? 'CGPA' : t('dashboard.cgpa')}</p>
              <p className="profile-info-value" style={{ color: getGpaColor(gpaData.gpa) }}>{(gpaData.gpa ?? 0).toFixed(2)} / 4.0</p>
            </div>
          </div>
        </div>

        {/* GPA Display */}
        <div className="profile-gpa-section">
          <div className="profile-gpa-circle" style={{ '--gpa-color': getGpaColor(gpaData.gpa) }}>
            <span className="profile-gpa-value">{(gpaData.gpa ?? 0).toFixed(2)}</span>
            <span className="profile-gpa-label">{t('dashboard.cgpa')}</span>
          </div>
          <div className="profile-gpa-info">
            <p className="profile-gpa-status" style={{ color: getGpaColor(gpaData.gpa) }}>
              {getGpaLabel(gpaData.gpa)}
            </p>
            <p className="profile-gpa-scale">{t('profile.outOfScale')}</p>
            <p className="profile-gpa-courses">{t('profile.coursesCompletedCount', { count: grades.length })}</p>
          </div>
        </div>

        {/* Completed Courses */}
        {grades.length > 0 && (
          <div className="profile-completed-section">
            <h3 className="profile-section-title">✅ {t('studentProfile.grades')}</h3>
            <div className="profile-completed-list">
              {grades.map((g) => {
                const letter = g.semesterGrade?.grade ?? g.grade;
                return (
                <div key={g._id} className="profile-completed-item">
                  <div className="profile-completed-info">
                    <span className="profile-completed-code">{g.course?.courseCode}</span>
                    <span className="profile-completed-name">{g.course?.courseName}</span>
                    <span className="profile-completed-meta">{g.semester} {g.year} · {g.course?.credits} cr</span>
                  </div>
                  <span className={`grade-badge ${gradeClass(letter)}`}>{letter || t('grades.pending')}</span>
                </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Active Enrolled Courses */}
        {profile.enrolledCourses?.length > 0 && (
          <div className="profile-completed-section">
            <h3 className="profile-section-title">📖 {t('studentProfile.enrolledCourses')}</h3>
            <div className="profile-completed-list">
              {profile.enrolledCourses.map((c) => (
                <div key={c._id} className="profile-completed-item">
                  <div className="profile-completed-info">
                    <span className="profile-completed-code">{c.courseCode}</span>
                    <span className="profile-completed-name">{c.courseName}</span>
                    <span className="profile-completed-meta">{c.semester} · {c.credits} {t('adminDash.creditsShort')}</span>
                  </div>
                  <span className="profile-active-badge">{t('profile.inProgress')}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Change Password */}
        <div className="profile-pwd-section">
          <h3 className="profile-section-title">🔑 {t('profile.changePassword')}</h3>
          <form className="profile-pwd-form" onSubmit={handleChangePassword}>
            <input type="password" placeholder={t('profile.currentPassword')} value={pwdForm.current} onChange={e => setPwdForm({...pwdForm, current: e.target.value})} required />
            <input type="password" placeholder={t('profile.newPassword')} value={pwdForm.next} onChange={e => setPwdForm({...pwdForm, next: e.target.value})} required />
            <input type="password" placeholder={t('profile.confirmPassword')} value={pwdForm.confirm} onChange={e => setPwdForm({...pwdForm, confirm: e.target.value})} required />
            {pwdMsg.text && <p className={`pwd-msg ${pwdMsg.ok ? 'pwd-msg--ok' : 'pwd-msg--err'}`}>{pwdMsg.text}</p>}
            <button type="submit" className="btn-change-pwd" disabled={pwdSaving}>
              {pwdSaving ? t('profile.saving') : <><Icon name="password" size={16} /> <span>{t('profile.changePassword')}</span></>}
            </button>
          </form>
        </div>

      </div>
    </div>
  );
};

export default Profile;
