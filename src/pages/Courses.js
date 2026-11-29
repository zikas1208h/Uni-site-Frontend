import React, { useState, useEffect, useCallback } from 'react';
import { courseAPI, gradeAPI, registrationAPI, pageCache } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useFeedback } from '../context/FeedbackContext';
import Icon from '../components/Icon';
import './Courses.css';

const Courses = () => {
  const [allCourses, setAllCourses]           = useState([]);
  const [enrolledCourses, setEnrolledCourses] = useState([]);
  const [passedIdentifiers, setPassedIdentifiers] = useState([]);
  const [activePeriod, setActivePeriod]       = useState(undefined); // undefined=loading, null=closed, obj=open
  const [loading, setLoading]   = useState(true);
  const [enrolling, setEnrolling] = useState(null);
  const { user } = useAuth();
  const { t } = useLanguage();
  const { toast } = useFeedback();

  const isAdmin = user?.role === 'admin' || user?.role === 'superadmin' ||
                  user?.role === 'doctor' || user?.role === 'assistant';

  const fetchCourses = useCallback(async () => {
    const uid = user?._id || user?.id;
    await pageCache(`courses:${uid}:${isAdmin}`, async () => {
      const [allRes, enrolledRes, gradesRes, periodRes] = await Promise.all([
        courseAPI.getAllCourses().catch(() => ({ data: [] })),
        courseAPI.getEnrolledCourses().catch(() => ({ data: [] })),
        gradeAPI.getStudentGrades().catch(() => ({ data: [] })),
        registrationAPI.getActivePeriod().catch(() => ({ data: { data: null } })),
      ]);
      let courses = allRes.data || [];
      if (!isAdmin && user?.major) {
        courses = courses.filter(course => {
          const isShared = !course.major || course.major === 'Shared' || course.major === 'shared';
          return (isShared || course.major === user.major) && course.status !== 'completed';
        });
      }

      const passed = [];
      (gradesRes.data || []).forEach(g => {
        const isFinalized = g.semesterGrade?.isFinalized ?? (g.grade != null && g.semesterGrade?.grade == null);
        const gp = g.semesterGrade?.isFinalized ? g.semesterGrade.gradePoint : g.gradePoint;
        if (isFinalized && Number(gp ?? 0) >= 1.0) {
          if (g.course?.courseName) passed.push(g.course.courseName.toLowerCase().trim());
          if (g.course?.courseCode) passed.push(g.course.courseCode.toLowerCase().trim());
        }
      });

      return {
        courses,
        enrolled: enrolledRes.data || [],
        passed,
        period: periodRes.data?.data ?? null,
      };
    }, (data) => {
      setAllCourses(data.courses);
      setEnrolledCourses(data.enrolled);
      setPassedIdentifiers(data.passed || []);
      setActivePeriod(data.period ?? null);
      setLoading(false);
    });
  }, [isAdmin, user?._id, user?.id, user?.major]);

  useEffect(() => { fetchCourses(); }, [fetchCourses]);

  const getUnmetPrereqs = useCallback((course) => {
    if (!course.prerequisites || course.prerequisites.length === 0) return [];
    return course.prerequisites.filter(p => {
      const lower = p.toLowerCase().trim();
      if (lower.includes('level') || lower.includes('credit') || lower.includes('completed')) return false;
      return !passedIdentifiers.includes(lower);
    });
  }, [passedIdentifiers]);

  const registrationClosedReason = (() => {
    if (isAdmin || activePeriod === undefined) return null;
    if (!activePeriod) return t('courses.regClosed');
    if (
      Array.isArray(activePeriod.allowedYears) &&
      activePeriod.allowedYears.length > 0 &&
      !activePeriod.allowedYears.includes(Number(user?.year))
    ) {
      return t('courses.regClosedYear', { name: activePeriod.name, year: user?.year });
    }
    return null;
  })();

  const handleEnroll = async (courseId) => {
    setEnrolling(courseId);
    try {
      const response = await courseAPI.enrollInCourse(courseId);
      if (response.data.creditStatus) {
        const { creditStatus, courseDetails } = response.data;
        toast(
          t('courses.enrollOkWithDetails', {
            course: courseDetails.courseName,
            credits: courseDetails.credits,
            cgpa: (creditStatus.cgpa ?? 0).toFixed(2),
            limit: creditStatus.creditLimit,
            current: creditStatus.currentCredits,
            remaining: creditStatus.remaining,
          }),
          'success'
        );
      } else {
        toast(t('courses.enrollOkSimple'), 'success');
      }
      fetchCourses();
    } catch (error) {
      console.error('Error enrolling:', error);
      if (error.response?.data?.unmetPrerequisites) {
        toast(
          `${t('courses.prereqAlertTitle')}\n` +
            error.response.data.unmetPrerequisites.map(p => `• ${p}`).join('\n'),
          'error'
        );
      } else if (error.response?.data?.details) {
        const d = error.response.data.details;
        toast(
          `${error.response.data.message}\n` +
            t('courses.creditAlertDetails', {
              cgpa: (d.cgpa ?? 0).toFixed(2),
              limit: d.creditLimit,
              current: d.currentCredits,
              course: d.courseCredits,
              available: d.available,
            }),
          'error'
        );
      } else {
        toast(error.response?.data?.message || t('courses.enrollFailed'), 'error');
      }
    } finally {
      setEnrolling(null);
    }
  };

  const isEnrolled = useCallback((courseId) =>
    enrolledCourses.some(course => course._id === courseId), [enrolledCourses]);

  if (loading) return <div className="loading">{t('courses.loading')}</div>;

  return (
    <div className="courses-page">
      <h1>{t('courses.availableCourses')}</h1>
      {!isAdmin && registrationClosedReason && (
        <div className="reg-banner reg-banner--closed">
          <Icon name="lock" size={16} />
          <span>{registrationClosedReason}</span>
        </div>
      )}
      {!isAdmin && activePeriod && !registrationClosedReason && (
        <div className="reg-banner reg-banner--open">
          <Icon name="success" size={16} />
          <span>{t('courses.regOpenBanner')} <strong>{activePeriod.name}</strong> ({activePeriod.semester} · {t('courses.closesOn', { date: new Date(activePeriod.endDate).toLocaleDateString() })})</span>
        </div>
      )}
      <div className="courses-list">
        {allCourses.filter(course => isAdmin || !isEnrolled(course._id)).map((course) => {
          const enrolled = isEnrolled(course._id);
          const unmet    = isAdmin ? [] : getUnmetPrereqs(course);
          const blocked  = unmet.length > 0;
          return (
            <div key={course._id} className={`course-item ${enrolled ? 'enrolled' : ''} ${blocked ? 'prereq-blocked' : ''}`}>
              <div className="course-header">
                <div>
                  <h3>{course.courseName}</h3>
                  <p className="course-code">{course.courseCode}</p>
                </div>
                <div className="course-credits-badge">{course.credits} {t('courses.credits')}</div>
              </div>
              <p className="course-description">{course.description}</p>
              <div className="course-details">
                <div className="detail-item"><strong>{t('courses.semester')}:</strong> {course.semester} {course.year}</div>
                <div className="detail-item"><strong>{t('courses.major')}:</strong> {course.major || t('courses.shared')}</div>
              </div>
              {course.prerequisites && course.prerequisites.length > 0 && (
                <div className="course-prerequisites">
                  <strong>{t('courses.prerequisites')}:</strong>
                  <div className="prereq-tags">
                    {course.prerequisites.map((p, i) => {
                      const met = passedIdentifiers.includes(p.toLowerCase().trim()) ||
                        p.toLowerCase().includes('level') || p.toLowerCase().includes('credit') ||
                        p.toLowerCase().includes('completed');
                      return (
                        <span key={i} className={`prereq-tag ${isAdmin ? '' : met ? 'prereq-met' : 'prereq-unmet'}`}>
                          {!isAdmin && (met ? '✓ ' : '✗ ')}{p}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
              {blocked && <div className="prereq-warning">🔒 {t('courses.prereqNotMet')}</div>}
              <div className="course-actions">
                {isAdmin ? (
                  <button className="btn-admin-info" disabled>👨‍💼 {t('courses.adminViewOnly')}</button>
                ) : enrolled ? (
                  <button className="btn-enrolled" disabled>✓ {t('courses.enrolled')}</button>
                ) : blocked ? (
                  <button className="btn-blocked" disabled>🔒 {t('courses.prerequisites')}</button>
                ) : registrationClosedReason ? (
                  <button className="btn-blocked" disabled title={registrationClosedReason}>🔒 {t('courses.regClosedBtn')}</button>
                ) : (
                  <button className="btn-enroll" onClick={() => handleEnroll(course._id)} disabled={enrolling === course._id}>
                    {enrolling === course._id ? t('courses.enrolling') : t('courses.enroll')}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default Courses;
