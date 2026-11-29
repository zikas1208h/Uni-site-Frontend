/**
 * HNU Portal — Admin Dashboard (role-aware: superadmin / doctor / assistant)
 * Copyright (c) 2026 Mazen Hossam. All Rights Reserved.
 */
import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth, isSuperAdmin, isDoctor, isAssistant } from '../../context/AuthContext';
import { dashboardAPI } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import Icon from '../../components/Icon';
import './AdminDashboard.css';

const DashSkeleton = () => (
  <div className="adash" aria-busy="true" aria-label="Loading dashboard">
    <div className="skeleton" style={{ height: '116px', borderRadius: '20px', marginBottom: '26px' }} />
    <div className="adash-kpi-grid">
      <div className="skeleton" style={{ height: '86px', borderRadius: '16px' }} />
      <div className="skeleton" style={{ height: '86px', borderRadius: '16px' }} />
      <div className="skeleton" style={{ height: '86px', borderRadius: '16px' }} />
      <div className="skeleton" style={{ height: '86px', borderRadius: '16px' }} />
    </div>
    <div className="adash-bottom-grid">
      <div className="skeleton" style={{ height: '280px', borderRadius: '18px' }} />
      <div className="skeleton" style={{ height: '280px', borderRadius: '18px' }} />
    </div>
  </div>
);

const useAdminDashboardQuery = (enabled = true) => {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['admin-dashboard-stats', user?._id || user?.id, user?.role],
    queryFn: async () => (await dashboardAPI.getStats()).data,
    enabled: Boolean(user && enabled),
  });
};

const SuperAdminDashboard = ({ user }) => {
  const { t } = useLanguage();
  const { data, isLoading, error, refetch } = useAdminDashboardQuery(true);

  if (isLoading) return <DashSkeleton />;
  if (error || !data) {
    return (
      <div className="adash">
        <div className="adash-header">
          <div>
            <h1><Icon name="staff" size={22} /> {t('adminDash.superAdminTitle')}</h1>
            <p>{t('adminDash.welcome')}, <strong>{user.firstName}</strong>.</p>
          </div>
        </div>
        <div className="adash-error-box">
          <p className="adash-error-title"><Icon name="warning" size={18} /> {t('adminDash.failedLoad')}</p>
          <p className="adash-error-msg">{error?.response?.data?.message || error?.message || t('adminDash.unknownError')}</p>
          <button type="button" onClick={() => refetch()} className="btn-modern btn-primary">
            {t('gradeStats.retry')}
          </button>
        </div>
      </div>
    );
  }

  const { studentCount, recentStudents, courseCounts, matCount, staffPreview, staffByRole, totalEnrollments } = data;

  return (
    <div className="adash">
      <div className="adash-header">
        <div>
          <h1><Icon name="staff" size={22} /> {t('adminDash.superAdminTitle')}</h1>
          <p>{t('adminDash.welcome')}, <strong>{user.firstName}</strong>. {t('adminDash.universityOverview')}</p>
        </div>
        <div className="adash-header-actions">
          <Link to="/admin/create-course" className="adash-btn adash-btn--primary">+ {t('adminDash.createCourse')}</Link>
          <Link to="/admin/staff" className="adash-btn adash-btn--highlight"><Icon name="settings" size={16} /> {t('adminDash.manageStaff')}</Link>
        </div>
      </div>

      <div className="adash-kpi-grid">
        <KPI icon={<Icon name="students" size={20} />} label={t('adminDash.totalStudents')} value={studentCount} link="/admin/view-students" />
        <KPI icon={<Icon name="courses" size={20} />} label={t('adminDash.totalCourses')} value={courseCounts.total} link="/courses" />
        <KPI icon={<Icon name="success" size={20} />} label={t('adminDash.activeCourses')} value={courseCounts.active || 0} />
        <KPI icon={<Icon name="assignments" size={20} />} label={t('adminDash.enrollments')} value={totalEnrollments} />
        <KPI icon={<Icon name="materials" size={20} />} label={t('adminDash.materials')} value={matCount} link="/admin/view-materials" />
        <KPI icon={<Icon name="doctor" size={20} />} label={t('adminDash.doctors')} value={staffByRole?.doctor || 0} link="/admin/staff" />
        <KPI icon={<Icon name="assistant" size={20} />} label={t('adminDash.assistants')} value={staffByRole?.assistant || 0} link="/admin/staff" />
        <KPI icon={<Icon name="staff" size={20} />} label={t('adminDash.staffTotal')} value={Object.values(staffByRole || {}).reduce((a, b) => a + b, 0)} link="/admin/staff" />
      </div>

      <div className="adash-section">
        <h2 className="adash-section-title">{t('adminDash.quickActions')}</h2>
        <div className="adash-actions-grid">
          <QuickAction to="/admin/view-students" icon={<Icon name="students" size={18} />} label={t('adminDash.viewStudents')} />
          <QuickAction to="/admin/assignments" icon={<Icon name="assignments" size={18} />} label={t('adminDash.assignments')} />
          <QuickAction to="/admin/manage-grades" icon={<Icon name="grades" size={18} />} label={t('adminDash.manageGrades')} />
          <QuickAction to="/admin/view-materials" icon={<Icon name="materials" size={18} />} label={t('adminDash.viewMaterials')} />
          <QuickAction to="/admin/create-course" icon={<Icon name="add" size={18} />} label={t('adminDash.createCourse')} />
          <QuickAction to="/admin/upload-material" icon={<Icon name="upload" size={18} />} label={t('adminDash.uploadMaterial')} />
          <QuickAction to="/admin/schedule-config" icon={<Icon name="schedule" size={18} />} label={t('adminDash.scheduleConfig')} />
          <QuickAction to="/admin/grade-statistics" icon={<Icon name="stats" size={18} />} label={t('adminDash.gradeStatistics')} />
          <QuickAction to="/admin/registration" icon={<Icon name="registration" size={18} />} label={t('adminDash.registrationPeriods')} />
          <QuickAction to="/admin/export" icon={<Icon name="download" size={18} />} label={t('adminDash.exportData')} />
          <QuickAction to="/admin/audit-logs" icon={<Icon name="staff" size={18} />} label={t('adminDash.auditLogs')} />
          <QuickAction to="/admin/staff" icon={<Icon name="settings" size={18} />} label={t('adminDash.manageStaff')} highlight />
        </div>
      </div>

      <div className="adash-bottom-grid">
        <div className="adash-card">
          <div className="adash-card-header">
            <h3><Icon name="students" size={18} /> {t('adminDash.recentStudents')}</h3>
            <Link to="/admin/view-students">{t('adminDash.viewAll')} →</Link>
          </div>
          <div className="adash-list">
            {(recentStudents || []).map((s) => (
              <Link to={`/admin/student/${s._id}`} key={s._id} className="adash-list-item">
                <div className="adash-item-avatar">{s.firstName[0]}{s.lastName[0]}</div>
                <div className="adash-item-info">
                  <p className="adash-item-name">{s.firstName} {s.lastName}</p>
                  <p className="adash-item-sub">{s.major} · {t('common.yearN', { n: s.year })}</p>
                </div>
                <span className="adash-item-badge">{s.enrolledCourses?.length || 0} {t('common.courses')}</span>
              </Link>
            ))}
          </div>
        </div>

        <div className="adash-card">
          <div className="adash-card-header">
            <h3><Icon name="settings" size={18} /> {t('adminDash.staff')}</h3>
            <Link to="/admin/staff">{t('adminDash.manage')} →</Link>
          </div>
          <div className="adash-list">
            {(staffPreview || []).map((s) => (
              <div key={s._id} className="adash-list-item">
                <div className="adash-item-avatar">
                  {s.firstName?.[0]}{s.lastName?.[0]}
                </div>
                <div className="adash-item-info">
                  <p className="adash-item-name">{s.firstName} {s.lastName}</p>
                  <p className="adash-item-sub">{s.email}</p>
                </div>
                <span className="adash-item-badge">
                  {t(`common.${s.role}`) || s.role}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const DoctorDashboard = ({ user }) => {
  const { t } = useLanguage();
  const { userReady } = useAuth();
  const { data, isLoading, error, refetch } = useAdminDashboardQuery(userReady);

  if (isLoading) return <DashSkeleton />;
  if (error || !data) {
    return (
      <div className="adash">
        <div className="adash-header"><div><h1><Icon name="doctor" size={22} /> {t('adminDash.doctorTitle')}</h1></div></div>
        <div className="adash-error-box">
          <p className="adash-error-title"><Icon name="warning" size={18} /> {t('adminDash.failedLoad')}</p>
          <p className="adash-error-msg">{error?.response?.data?.message || error?.message || t('adminDash.unknownError')}</p>
          <button type="button" onClick={() => refetch()} className="btn-modern btn-primary">{t('gradeStats.retry')}</button>
        </div>
      </div>
    );
  }

  const myCourses = data.myCourses || [];
  const myStudents = data.recentStudents || [];
  const myMatsCount = data.matCount || 0;
  const activeCourses = myCourses.filter((c) => c.status === 'active');

  return (
    <div className="adash">
      <div className="adash-header">
        <div>
          <h1><Icon name="doctor" size={22} /> {t('adminDash.doctorTitle')}</h1>
          <p>{t('adminDash.welcome')}, <strong>Dr. {user.lastName}</strong>.</p>
        </div>
        <div className="adash-header-actions">
          <Link to="/admin/manage-grades" className="adash-btn adash-btn--primary"><Icon name="grades" size={16} /> {t('adminDash.manageGrades')}</Link>
          <Link to="/admin/upload-material" className="adash-btn adash-btn--secondary"><Icon name="upload" size={16} /> {t('adminDash.uploadMaterial')}</Link>
        </div>
      </div>

      <div className="adash-kpi-grid">
        <KPI icon={<Icon name="courses" size={20} />} label={t('adminDash.myCourses')} value={myCourses.length} />
        <KPI icon={<Icon name="success" size={20} />} label={t('adminDash.active')} value={activeCourses.length} />
        <KPI icon={<Icon name="students" size={20} />} label={t('adminDash.myStudents')} value={data.studentCount ?? myStudents.length} />
        <KPI icon={<Icon name="materials" size={20} />} label={t('adminDash.materials')} value={myMatsCount} />
      </div>

      <div className="adash-section">
        <h2 className="adash-section-title">{t('adminDash.quickActions')}</h2>
        <div className="adash-actions-grid">
          <QuickAction to="/admin/view-students" icon={<Icon name="students" size={18} />} label={t('adminDash.viewStudents')} />
          <QuickAction to="/admin/assignments" icon={<Icon name="assignments" size={18} />} label={t('adminDash.assignments')} />
          <QuickAction to="/admin/manage-grades" icon={<Icon name="grades" size={18} />} label={t('adminDash.manageGrades')} />
          <QuickAction to="/admin/view-materials" icon={<Icon name="materials" size={18} />} label={t('adminDash.viewMaterials')} />
          <QuickAction to="/admin/upload-material" icon={<Icon name="upload" size={18} />} label={t('adminDash.uploadMaterial')} />
          <QuickAction to="/admin/grade-statistics" icon={<Icon name="stats" size={18} />} label={t('adminDash.gradeStatistics')} />
          <QuickAction to="/admin/export" icon={<Icon name="download" size={18} />} label={t('adminDash.exportData')} />
        </div>
      </div>

      <div className="adash-bottom-grid">
        <div className="adash-card">
          <div className="adash-card-header"><h3><Icon name="courses" size={18} /> {t('adminDash.myCourses')}</h3></div>
          <div className="adash-list">
            {myCourses.length === 0 ? <EmptyState msg={t('adminDash.noAssignedCourses')} /> : myCourses.map((c) => (
              <div key={c._id} className="adash-list-item">
                <div className="adash-item-avatar adash-item-avatar--code">{c.courseCode?.slice(-3)}</div>
                <div className="adash-item-info">
                  <p className="adash-item-name">{c.courseName}</p>
                  <p className="adash-item-sub">{c.courseCode} · {c.credits} {t('adminDash.creditsShort')}</p>
                </div>
                <span className={`adash-status-chip ${c.status}`}>{c.status === 'completed' ? t('courses.completed') : t('common.active')}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="adash-card">
          <div className="adash-card-header">
            <h3><Icon name="students" size={18} /> {t('adminDash.myStudents')}</h3>
            <Link to="/admin/view-students">{t('adminDash.viewAll')} →</Link>
          </div>
          <div className="adash-list">
            {myStudents.length === 0 ? <EmptyState msg={t('adminDash.noStudents')} /> :
              myStudents.slice(0, 6).map((s) => (
                <Link to={`/admin/student/${s._id}`} key={s._id} className="adash-list-item">
                  <div className="adash-item-avatar">{s.firstName[0]}{s.lastName[0]}</div>
                  <div className="adash-item-info">
                    <p className="adash-item-name">{s.firstName} {s.lastName}</p>
                    <p className="adash-item-sub">{s.major} · {t('common.yearN', { n: s.year })}</p>
                  </div>
                </Link>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const AssistantDashboard = ({ user }) => {
  const { t } = useLanguage();
  const { userReady } = useAuth();
  const { data, isLoading, error, refetch } = useAdminDashboardQuery(userReady);

  if (isLoading) return <DashSkeleton />;
  if (error || !data) {
    return (
      <div className="adash">
        <div className="adash-header"><div><h1><Icon name="assistant" size={22} /> {t('adminDash.assistantTitle')}</h1></div></div>
        <div className="adash-error-box">
          <p className="adash-error-title"><Icon name="warning" size={18} /> {t('adminDash.failedLoad')}</p>
          <p className="adash-error-msg">{error?.response?.data?.message || error?.message || t('adminDash.unknownError')}</p>
          <button type="button" onClick={() => refetch()} className="btn-modern btn-primary">{t('gradeStats.retry')}</button>
        </div>
      </div>
    );
  }

  const myCourses = data.myCourses || [];
  const myStudents = data.recentStudents || [];
  const myMatsCount = data.matCount || 0;

  return (
    <div className="adash">
      <div className="adash-header">
        <div>
          <h1><Icon name="assistant" size={22} /> {t('adminDash.assistantTitle')}</h1>
          <p>{t('adminDash.welcome')}, <strong>{user.firstName}</strong>.</p>
        </div>
        <div className="adash-header-actions">
          <Link to="/admin/manage-grades" className="adash-btn adash-btn--primary"><Icon name="grades" size={16} /> {t('adminDash.manageGrades')}</Link>
          <Link to="/admin/upload-material" className="adash-btn adash-btn--secondary"><Icon name="upload" size={16} /> {t('adminDash.uploadMaterial')}</Link>
        </div>
      </div>

      <div className="adash-kpi-grid">
        <KPI icon={<Icon name="courses" size={20} />} label={t('adminDash.assignedCourses')} value={myCourses.length} />
        <KPI icon={<Icon name="students" size={20} />} label={t('adminDash.myStudents')} value={data.studentCount ?? myStudents.length} />
        <KPI icon={<Icon name="materials" size={20} />} label={t('adminDash.materials')} value={myMatsCount} />
      </div>

      <div className="adash-section">
        <h2 className="adash-section-title">{t('adminDash.quickActions')}</h2>
        <div className="adash-actions-grid">
          <QuickAction to="/admin/view-students" icon={<Icon name="students" size={18} />} label={t('adminDash.viewStudents')} />
          <QuickAction to="/admin/assignments" icon={<Icon name="assignments" size={18} />} label={t('adminDash.assignments')} />
          <QuickAction to="/admin/manage-grades" icon={<Icon name="grades" size={18} />} label={t('adminDash.manageGrades')} />
          <QuickAction to="/admin/view-materials" icon={<Icon name="materials" size={18} />} label={t('adminDash.viewMaterials')} />
          <QuickAction to="/admin/upload-material" icon={<Icon name="upload" size={18} />} label={t('adminDash.uploadMaterial')} />
          <QuickAction to="/admin/grade-statistics" icon={<Icon name="stats" size={18} />} label={t('adminDash.gradeStatistics')} />
          <QuickAction to="/admin/export" icon={<Icon name="download" size={18} />} label={t('adminDash.exportData')} />
        </div>
      </div>

      <div className="adash-bottom-grid">
        <div className="adash-card">
          <div className="adash-card-header"><h3><Icon name="courses" size={18} /> {t('adminDash.assignedCourses')}</h3></div>
          <div className="adash-list">
            {myCourses.length === 0 ? <EmptyState msg={t('adminDash.noAssignedCourses')} /> : myCourses.map((c) => (
              <div key={c._id} className="adash-list-item">
                <div className="adash-item-avatar adash-item-avatar--code">{c.courseCode?.slice(-3)}</div>
                <div className="adash-item-info">
                  <p className="adash-item-name">{c.courseName}</p>
                  <p className="adash-item-sub">{c.courseCode} · {c.credits} {t('adminDash.creditsShort')}</p>
                </div>
                <span className={`adash-status-chip ${c.status}`}>{c.status === 'completed' ? t('courses.completed') : t('common.active')}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="adash-card">
          <div className="adash-card-header">
            <h3><Icon name="students" size={18} /> {t('adminDash.myStudents')}</h3>
            <Link to="/admin/view-students">{t('adminDash.viewAll')} →</Link>
          </div>
          <div className="adash-list">
            {myStudents.length === 0 ? <EmptyState msg={t('adminDash.noStudents')} /> :
              myStudents.slice(0, 6).map((s) => (
                <Link to={`/admin/student/${s._id}`} key={s._id} className="adash-list-item">
                  <div className="adash-item-avatar">{s.firstName[0]}{s.lastName[0]}</div>
                  <div className="adash-item-info">
                    <p className="adash-item-name">{s.firstName} {s.lastName}</p>
                    <p className="adash-item-sub">{s.major} · {t('common.yearN', { n: s.year })}</p>
                  </div>
                </Link>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const KPI = ({ icon, label, value, link }) => {
  const content = (
    <div className="adash-kpi">
      <div className="adash-kpi-icon">{icon}</div>
      <div>
        <p className="adash-kpi-value">{value ?? '—'}</p>
        <p className="adash-kpi-label">{label}</p>
      </div>
    </div>
  );
  return link ? <Link to={link} className="adash-kpi-link">{content}</Link> : content;
};

const QuickAction = ({ to, icon, label, highlight }) => (
  <Link to={to} className={`adash-qa ${highlight ? 'adash-qa--highlight' : ''}`}>
    <span className="adash-qa-icon">{icon}</span>
    <span className="adash-qa-label">{label}</span>
  </Link>
);

const EmptyState = ({ msg }) => <div className="adash-empty">{msg}</div>;

const AdminDashboard = () => {
  const { user, userReady } = useAuth();
  if (!user || !userReady) return <DashSkeleton />;
  if (isSuperAdmin(user))  return <SuperAdminDashboard user={user} />;
  if (isDoctor(user))      return <DoctorDashboard user={user} />;
  if (isAssistant(user))   return <AssistantDashboard user={user} />;
  return <SuperAdminDashboard user={user} />;
};

export default AdminDashboard;
