import React, { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { dashboardAPI, downloadFile } from '../services/api';
import { useAuth, isAnyAdmin } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useFeedback } from '../context/FeedbackContext';
import Icon from '../components/Icon';
import { useNavigate } from 'react-router-dom';
import './Dashboard.css';

const DashboardSkeleton = () => (
  <div className="dashboard" aria-busy="true" aria-label="Loading dashboard">
    <div className="dashboard-header">
      <div className="skeleton skeleton-title" style={{ width: '280px', marginBottom: '12px' }} />
      <div className="skeleton skeleton-line" style={{ width: '210px' }} />
    </div>
    <div className="stats-grid">
      <div className="skeleton skeleton-card" />
      <div className="skeleton skeleton-card" />
      <div className="skeleton skeleton-card" />
      <div className="skeleton skeleton-card" />
    </div>
    <div className="dashboard-sections">
      <div className="skeleton" style={{ height: '210px', borderRadius: '18px' }} />
      <div className="skeleton" style={{ height: '210px', borderRadius: '18px' }} />
    </div>
  </div>
);

const Dashboard = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const { toast } = useFeedback();
  const navigate = useNavigate();

  useEffect(() => {
    if (user && isAnyAdmin(user)) {
      navigate('/admin/dashboard', { replace: true });
    }
  }, [user, navigate]);

  const { data, isLoading: loading } = useQuery({
    queryKey: ['student-dashboard-stats', user?._id || user?.id],
    queryFn: async () => (await dashboardAPI.getStudentStats()).data,
    enabled: Boolean(user && !isAnyAdmin(user)),
  });

  const gpaData = data?.gpaData || { gpa: 0, totalCredits: 0 };
  const grades = data?.grades || [];
  const enrolledCourses = data?.enrolledCourses || [];
  const materials = data?.materials || [];
  const creditEligibility = data?.creditEligibility || null;

  const gradeClass = (g) => {
    if (!g) return '';
    const map = { 'A+':'a-plus','A':'a','A-':'a-minus','B+':'b-plus','B':'b','B-':'b-minus','C+':'c-plus','C':'c','C-':'c-minus','D+':'d-plus','D':'d','D-':'d-minus','F':'f' };
    return 'grade-' + (map[g] || g.toLowerCase());
  };

  if (loading) return <DashboardSkeleton />;

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <h1>{t('dashboard.studentWelcome')}, {user?.firstName}</h1>
        <p className="dashboard-subtitle">{t('dashboard.academicOverview')}</p>
      </div>

      <div className="stats-grid">
        <div className="stat-card gpa-card">
          <h3>{t('dashboard.currentCGPA')}</h3>
          <div className="stat-value">{(gpaData.gpa ?? 0).toFixed(2)}</div>
          <p className="stat-label">{t('dashboard.outOf')}</p>
        </div>
        <div className="stat-card">
          <h3>{t('dashboard.totalCredits')}</h3>
          <div className="stat-value">{gpaData.totalCredits}</div>
          <p className="stat-label">{t('dashboard.creditsEarned')}</p>
        </div>
        <div className="stat-card">
          <h3>{t('dashboard.enrolledCourses')}</h3>
          <div className="stat-value">{enrolledCourses.length}</div>
          <p className="stat-label">{t('dashboard.thisSemester')}</p>
        </div>
        <div className="stat-card">
          <h3>{t('dashboard.completedCourses')}</h3>
          <div className="stat-value">{grades.length}</div>
          <p className="stat-label">{t('dashboard.total')}</p>
        </div>
        {creditEligibility && (
          <div className="stat-card credit-eligibility-card">
            <h3>{t('dashboard.creditStatus')}</h3>
            <div className="credit-info">
              <div className="credit-row">
                <span className="credit-label">{t('dashboard.creditLimit')}</span>
                <span className="credit-value">{creditEligibility.creditLimit} {t('dashboard.hrsUnit')}</span>
              </div>
              <div className="credit-row">
                <span className="credit-label">{t('dashboard.currentEnrolled')}</span>
                <span className="credit-value">{creditEligibility.currentCredits} {t('dashboard.hrsUnit')}</span>
              </div>
              <div className="credit-row">
                <span className="credit-label">{t('dashboard.remaining')}</span>
                <span className="credit-value available">{creditEligibility.availableCredits} {t('dashboard.hrsUnit')}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="dashboard-sections">
        <div className="section">
          <h2><Icon name="materials" size={18} /> {t('dashboard.recentMaterials')}</h2>
          {materials.length === 0 ? <p className="empty-message">{t('dashboard.noMaterials')}</p> : (
            <div className="materials-list">
              {materials.slice(0, 5).map((m) => (
                <div key={m._id} className="material-item">
                  <div className="material-icon"><Icon name={m.type === 'lecture' ? 'courses' : m.type === 'assignment' ? 'assignments' : 'materials'} size={18} /></div>
                  <div className="material-details">
                    <h4>{m.title}</h4>
                    <p className="material-course">{m.course?.courseCode} - {m.course?.courseName}</p>
                    <div className="material-meta">
                      <span className="material-type">{m.type}</span>
                      <span className="material-date">{new Date(m.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadFile(`/materials/download/${m._id}`, m.fileName).catch(() => toast(t('dashboard.downloadFailed'), 'error'))}
                    className="btn-download-small"
                    title={t('dashboard.download')}
                    aria-label={`${t('dashboard.download')} ${m.title}`}
                  >
                    <Icon name="download" size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="section">
          <h2>{t('dashboard.currentCourses')}</h2>
          {enrolledCourses.length === 0 ? <p className="empty-message">{t('dashboard.noCoursesEnrolled')}</p> : (
            <div className="courses-grid">
              {enrolledCourses.map((c) => (
                <div key={c._id} className="course-card">
                  <h3>{c.courseName}</h3>
                  <p className="course-code">{c.courseCode}</p>
                  <div className="course-credits">{c.credits} {t('courses.credits')}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="section">
          <h2>{t('dashboard.recentGrades')}</h2>
          {grades.length === 0 ? <p className="empty-message">{t('dashboard.noGradesYet')}</p> : (
            <div className="grades-table">
              <table>
                <thead>
                  <tr>
                    <th>{t('dashboard.courseCode')}</th>
                    <th>{t('common.code')}</th>
                    <th>{t('dashboard.grade')}</th>
                    <th>{t('common.credits')}</th>
                    <th>{t('common.semester')}</th>
                  </tr>
                </thead>
                <tbody>
                  {grades.slice(0, 5).map((g) => {
                    const letter = g.semesterGrade?.grade ?? g.grade;
                    return (
                      <tr key={g._id}>
                        <td>{g.course?.courseName || '—'}</td>
                        <td>{g.course?.courseCode || '—'}</td>
                        <td><span className={`grade-badge ${gradeClass(letter)}`}>{letter || '—'}</span></td>
                        <td>{g.course?.credits ?? '—'}</td>
                        <td>{g.semester} {g.year}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
