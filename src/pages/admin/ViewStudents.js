import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { studentAPI, courseAPI } from '../../services/api';
import { useAuth, isSuperAdmin } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import Icon from '../../components/Icon';
import './ViewStudents.css';

const PAGE_LIMIT = 24;

const ViewStudents = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t } = useLanguage();
  const [page, setPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [filterMajor, setFilterMajor] = useState('all');
  const [filterYear, setFilterYear] = useState('all');
  const [filterGroup, setFilterGroup] = useState('all');
  const [filterCourse, setFilterCourse] = useState('all');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQ(searchTerm);
      setPage(1);
    }, 220);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const { data: courseOptions = [] } = useQuery({
    queryKey: ['vs-course-options', user?._id || user?.id],
    queryFn: async () => {
      if (isSuperAdmin(user)) {
        const res = await courseAPI.getAllCourses();
        return res.data || [];
      }
      return (user?.assignedCourses || []).map((c) =>
        typeof c === 'object' ? c : { _id: c, courseCode: '', courseName: '' }
      );
    },
    enabled: Boolean(user),
  });

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: [
      'students-paginated',
      user?._id || user?.id,
      page,
      debouncedQ,
      filterMajor,
      filterYear,
      filterGroup,
      filterCourse,
    ],
    queryFn: async () => {
      const res = await studentAPI.getAllStudents({
        paginated: '1',
        page,
        limit: PAGE_LIMIT,
        ...(debouncedQ.trim() ? { q: debouncedQ.trim() } : {}),
        ...(filterMajor !== 'all' ? { major: filterMajor } : {}),
        ...(filterYear !== 'all' ? { year: filterYear } : {}),
        ...(filterGroup !== 'all' ? { group: filterGroup } : {}),
        ...(filterCourse !== 'all' ? { courseId: filterCourse } : {}),
      });
      return res.data;
    },
    enabled: Boolean(user),
    placeholderData: (prev) => prev,
  });

  const students = data?.items || [];
  const total = data?.total ?? students.length;
  const totalPages = data?.totalPages ?? 1;

  const getMajors = () => ['Data Science', 'Multimedia', 'Robotics & AI'];

  if (isLoading && !data) return <div className="loading">{t('viewStudents.loading')}</div>;

  if (error) {
    return (
      <div className="view-students">
        <div className="view-students-header">
          <h1><Icon name="students" size={22} /> {t('viewStudents.title')}</h1>
        </div>
        <div className="vs-error-box">
          <p className="vs-error-title"><Icon name="warning" size={18} /> {t('gradeStats.failedLoad')}</p>
          <p className="vs-error-msg">{error?.response?.data?.message || error?.message || t('adminDash.unknownError')}</p>
          <button type="button" onClick={() => refetch()} className="vs-retry-btn">
            <Icon name="refresh" size={16} />
            <span>{t('gradeStats.retry')}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="view-students">
      <div className="view-students-header">
        <h1><Icon name="students" size={22} /> {t('viewStudents.title')}</h1>
        <p>{t('viewStudents.totalCount', { count: total })}</p>
      </div>

      <div className="filters-section">
        <div className="search-box">
          <input
            type="text"
            placeholder={t('viewStudents.searchPlaceholder')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="filters">
          <select value={filterMajor} onChange={(e) => { setFilterMajor(e.target.value); setPage(1); }}>
            <option value="all">{t('viewStudents.allMajors')}</option>
            {getMajors().map((major) => <option key={major} value={major}>{major}</option>)}
          </select>
          {courseOptions.length > 0 && (
            <select value={filterCourse} onChange={(e) => { setFilterCourse(e.target.value); setPage(1); }}>
              <option value="all">{t('viewStudents.filterBySubject')}</option>
              {courseOptions.map((c) => (
                <option key={(c._id || c).toString()} value={(c._id || c).toString()}>
                  {c.courseCode ? `${c.courseCode} — ${c.courseName}` : c.courseName || c.toString()}
                </option>
              ))}
            </select>
          )}
          <select value={filterGroup} onChange={(e) => { setFilterGroup(e.target.value); setPage(1); }}>
            <option value="all">{t('viewStudents.allGroups')}</option>
            {[1, 2, 3, 4, 5, 6].map((g) =>
              [1, 2].map((s) => (
                <option key={`${g}-${s}`} value={`${g}-${s}`}>
                  {t('common.groupN', { n: g })} — {t('common.sectionN', { n: s })}
                </option>
              ))
            )}
          </select>
          <select value={filterYear} onChange={(e) => { setFilterYear(e.target.value); setPage(1); }}>
            <option value="all">{t('viewStudents.allYears')}</option>
            <option value="1">{t('register.year1')}</option>
            <option value="2">{t('register.year2')}</option>
            <option value="3">{t('register.year3')}</option>
            <option value="4">{t('register.year4')}</option>
          </select>
        </div>
      </div>

      {students.length === 0 ? (
        <div className="no-results">
          <div className="no-results-icon"><Icon name="search" size={28} /></div>
          <h3>{t('viewStudents.noStudents')}</h3>
          <p>{t('viewStudents.adjustHint')}</p>
        </div>
      ) : (
        <>
          <div className="students-grid">
            {students.map((student, index) => (
              <div
                key={student._id}
                className="student-card"
                style={{ animationDelay: `${index * 0.03}s`, cursor: 'pointer' }}
                onClick={() => navigate(`/admin/student/${student._id}`)}
              >
                <div className="student-avatar">{student.firstName?.[0]}{student.lastName?.[0]}</div>
                <div className="student-details">
                  <h3>{student.firstName} {student.lastName}</h3>
                  <p className="student-id">{student.studentId}</p>
                  <p className="student-email">{student.email}</p>
                  <div className="student-info">
                    <div className="info-item"><span className="info-label">{t('viewStudents.major')}:</span><span className="info-value">{student.major}</span></div>
                    <div className="info-item"><span className="info-label">{t('viewStudents.year')}:</span><span className="info-value">{t('common.yearN', { n: student.year })}</span></div>
                    {student.lectureGroup && (
                      <div className="info-item"><span className="info-label">{t('profile.group')}:</span><span className="info-value">{t('common.groupN', { n: student.lectureGroup })} — {t('common.sectionN', { n: student.section })}</span></div>
                    )}
                    <div className="info-item"><span className="info-label">{t('viewStudents.enrolledCourses')}:</span><span className="info-value">{student.enrolledCourses?.length || 0} {t('common.courses')}</span></div>
                  </div>
                  <div className="student-badges">
                    <span className="badge badge-major">{student.major}</span>
                    <span className="badge badge-year">{t('common.yearN', { n: student.year })}</span>
                    {student.lectureGroup && <span className="badge badge-group">G{student.lectureGroup}-S{student.section}</span>}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="vs-pagination">
              <button
                type="button"
                className="vs-page-btn"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <Icon name="prev" size={15} />
                <span>{t('pagination.prev')}</span>
              </button>
              <span className="vs-page-info">{t('pagination.pageOf', { page, totalPages, total })}</span>
              <button
                type="button"
                className="vs-page-btn"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                <span>{t('pagination.next')}</span>
                <Icon name="next" size={15} />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default ViewStudents;
