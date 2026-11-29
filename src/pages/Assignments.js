import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { assignmentAPI, submissionAPI, quizAPI, downloadFile } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { useFeedback } from '../context/FeedbackContext';
import './Assignments.css';

const SUBMISSION_ICONS = {
  link: '🔗', email: '📧', upload: '📤', inclass: '🏫', other: '📋', none: '🚫',
};
const SUBMISSION_LABEL_KEYS = {
  link: 'assignments.subLink',
  email: 'assignments.subEmail',
  upload: 'assignments.subUpload',
  inclass: 'assignments.subInclass',
  other: 'assignments.subOther',
  none: 'assignments.subNone',
};
const EXAM_TYPE_ICONS = { quiz: '📋', midterm: '📄', final: '🎓', none: '📅' };
const EXAM_TYPE_LABEL_KEYS = {
  quiz: 'assignments.quiz',
  midterm: 'assignments.midtermExam',
  final: 'assignments.finalExam',
  none: 'assignments.exam',
};
const isSafeHttpUrl = (u) => typeof u === 'string' && /^https?:\/\//i.test(u.trim());

const getDeadlineStatus = (deadline, t) => {
  const now = new Date();
  const d = new Date(deadline);
  const diffMs = d - now;
  const diffH = diffMs / (1000 * 60 * 60);
  if (diffMs < 0) return { label: t('assignments.overdue'), color: '#ef4444', bg: '#ef444415', urgent: true };
  if (diffH <= 24) return { label: t('assignments.hoursLeft', { count: Math.ceil(diffH) }), color: '#f97316', bg: '#f9731615', urgent: true };
  if (diffH <= 72) return { label: t('assignments.daysLeft', { count: Math.ceil(diffH / 24) }), color: '#f59e0b', bg: '#f59e0b15', urgent: false };
  return { label: t('assignments.daysLeft', { count: Math.ceil(diffH / 24) }), color: '#22c55e', bg: '#22c55e15', urgent: false };
};

const Assignments = () => {
  const { t } = useLanguage();
  const { toast } = useFeedback();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [assignments, setAssignments] = useState([]);
  const [onlineQuizzes, setOnlineQuizzes] = useState([]);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState(null);
  const [search, setSearch]           = useState('');
  const [courseFilter, setCourseFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [expanded, setExpanded]       = useState(null);
  const [activeTab, setActiveTab]     = useState(
    searchParams.get('tab') === 'quizzes' ? 'quizzes' : 'assignments'
  ); // 'assignments' | 'quizzes'

  // Per-assignment submission state: { [assignmentId]: { file, uploading, done, error, existing } }
  const [subState, setSubState] = useState({});

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam === 'quizzes' || tabParam === 'assignments') {
      setActiveTab(tabParam);
    }
  }, [searchParams]);

  const loadAssignments = useCallback(() => {
    setLoading(true);
    setError(null);
    Promise.all([
      assignmentAPI.getMyAssignments(),
      quizAPI.getMyQuizzes().catch(() => ({ data: { quizzes: [] } })),
    ])
      .then(([asgRes, quizRes]) => {
        setAssignments(asgRes.data || []);
        setOnlineQuizzes(quizRes.data?.quizzes || []);
      })
      .catch(e => setError(e.response?.data?.message || t('assignments.failedLoad')))
      .finally(() => setLoading(false));
  }, [t]);

  useEffect(() => { loadAssignments(); }, [loadAssignments]);

  // When an upload-type card is expanded, fetch existing submission status
  const handleExpand = useCallback(async (a) => {
    const id = a._id;
    setExpanded(prev => {
      const next = prev === id ? null : id;
      return next;
    });
    if (a.submissionType !== 'upload') return;
    if (subState[id]?.existing !== undefined) return; // already fetched
    setSubState(prev => ({ ...prev, [id]: { ...prev[id], loading: true } }));
    try {
      const r = await submissionAPI.getMySubmission(id);
      setSubState(prev => ({ ...prev, [id]: { ...prev[id], existing: r.data, loading: false } }));
    } catch {
      // 404 = not submitted yet — that's fine
      setSubState(prev => ({ ...prev, [id]: { ...prev[id], existing: null, loading: false } }));
    }
  }, [subState]);

  const handleFileSelect = (assignmentId, file) => {
    setSubState(prev => ({ ...prev, [assignmentId]: { ...prev[assignmentId], file, uploadError: null, done: false } }));
  };

  const handleUpload = async (assignmentId) => {
    const s = subState[assignmentId];
    if (!s?.file) return;
    setSubState(prev => ({ ...prev, [assignmentId]: { ...prev[assignmentId], uploading: true, uploadError: null } }));
    try {
      const r = await submissionAPI.submit(assignmentId, s.file);
      setSubState(prev => ({ ...prev, [assignmentId]: { ...prev[assignmentId], uploading: false, done: true, existing: r.data, file: null } }));
    } catch (e) {
      setSubState(prev => ({ ...prev, [assignmentId]: { ...prev[assignmentId], uploading: false, uploadError: e.response?.data?.message || t('assignments.uploadFailed') } }));
    }
  };

  const courses = useMemo(() => {
    const map = {};
    [...assignments, ...onlineQuizzes].forEach(a => {
      const id = a.course?._id || a.course;
      if (id && !map[id]) map[id] = a.course;
    });
    return Object.values(map);
  }, [assignments, onlineQuizzes]);

  const filteredOnlineQuizzes = useMemo(() => {
    if (activeTab !== 'quizzes') return [];
    const q = search.toLowerCase();
    return onlineQuizzes.filter((quiz) => {
      const matchSearch = !q ||
        quiz.title?.toLowerCase().includes(q) ||
        quiz.description?.toLowerCase().includes(q) ||
        quiz.course?.courseCode?.toLowerCase().includes(q) ||
        quiz.course?.courseName?.toLowerCase().includes(q);
      const matchCourse = courseFilter === 'all' || (quiz.course?._id || quiz.course) === courseFilter;
      const isOverdue = new Date(quiz.endTime) < new Date();
      const matchStatus = statusFilter === 'all' || (statusFilter === 'overdue' ? isOverdue : !isOverdue);
      return matchSearch && matchCourse && matchStatus;
    });
  }, [onlineQuizzes, search, courseFilter, statusFilter, activeTab]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return assignments.filter(a => {
      // Tab filter first
      const isQuiz = a.examType === 'quiz';
      if (activeTab === 'quizzes' && !isQuiz) return false;
      if (activeTab === 'assignments' && isQuiz) return false;

      const matchSearch = !q ||
        a.title?.toLowerCase().includes(q) ||
        a.description?.toLowerCase().includes(q) ||
        a.course?.courseCode?.toLowerCase().includes(q) ||
        a.course?.courseName?.toLowerCase().includes(q);
      const matchCourse = courseFilter === 'all' || (a.course?._id || a.course) === courseFilter;
      const isOverdue = new Date(a.deadline) < new Date();
      const matchStatus = statusFilter === 'all' || (statusFilter === 'overdue' ? isOverdue : !isOverdue);
      return matchSearch && matchCourse && matchStatus;
    });
  }, [assignments, search, courseFilter, statusFilter, activeTab]);

  if (loading) return (
    <div className="assignments-page">
      <div className="asgn-loader"><div className="asgn-spinner" /><p>{t('common.loading')}</p></div>
    </div>
  );

  if (error) return (
    <div className="assignments-page">
      <div className="asgn-error"><span>⚠️</span><p>{error}</p><button onClick={loadAssignments}>🔄 {t('gradeStats.retry')}</button></div>
    </div>
  );

  return (
    <div className="assignments-page">
      <div className="asgn-header">
        <div>
          <h1>{activeTab === 'quizzes' ? `📋 ${t('assignments.myQuizzes')}` : `📝 ${t('assignments.myAssignments')}`}</h1>
          <p>{t('assignments.title')}</p>
        </div>
        <div style={{ display:'flex', gap:12, alignItems:'center', flexWrap:'wrap' }}>
          <div className="asgn-stats">
            <div className="asgn-stat"><span className="asgn-stat-val">{assignments.filter(a => activeTab === 'quizzes' ? a.examType === 'quiz' : a.examType !== 'quiz').length + (activeTab === 'quizzes' ? onlineQuizzes.length : 0)}</span><span className="asgn-stat-lbl">{t('dashboard.total')}</span></div>
            <div className="asgn-stat upcoming"><span className="asgn-stat-val">{assignments.filter(a => (activeTab === 'quizzes' ? a.examType === 'quiz' : a.examType !== 'quiz') && new Date(a.deadline) >= new Date()).length + (activeTab === 'quizzes' ? onlineQuizzes.filter(q => new Date(q.endTime) >= new Date()).length : 0)}</span><span className="asgn-stat-lbl">{t('assignments.upcoming')}</span></div>
            <div className="asgn-stat overdue"><span className="asgn-stat-val">{assignments.filter(a => (activeTab === 'quizzes' ? a.examType === 'quiz' : a.examType !== 'quiz') && new Date(a.deadline) < new Date()).length}</span><span className="asgn-stat-lbl">{t('assignments.overdue')}</span></div>
          </div>
          <button onClick={loadAssignments} style={{ padding:'8px 16px', background:'var(--card-bg)', border:'1px solid var(--border-color)', borderRadius:10, cursor:'pointer', fontSize:13, fontWeight:700, color:'var(--text-secondary)' }}>🔄 {t('common.refresh')}</button>
        </div>
      </div>

      {/* ── Tabs ── */}
      <div className="grade-mode-toggle" style={{ marginBottom: 16 }}>
        <button className={`mode-btn ${activeTab === 'assignments' ? 'active' : ''}`}
          onClick={() => { setActiveTab('assignments'); setSearchParams({}); setSearch(''); setCourseFilter('all'); setStatusFilter('all'); }}>
          📝 {t('assignments.assignmentsTab')}
          <span style={{ marginLeft:6, fontSize:11, background:'rgba(255,255,255,0.15)', borderRadius:10, padding:'1px 7px' }}>
            {assignments.filter(a => a.examType !== 'quiz').length}
          </span>
        </button>
        <button className={`mode-btn ${activeTab === 'quizzes' ? 'active' : ''}`}
          onClick={() => { setActiveTab('quizzes'); setSearchParams({ tab: 'quizzes' }); setSearch(''); setCourseFilter('all'); setStatusFilter('all'); }}>
          📋 {t('assignments.quizzesTab')}
          <span style={{ marginLeft:6, fontSize:11, background:'rgba(255,255,255,0.15)', borderRadius:10, padding:'1px 7px' }}>
            {assignments.filter(a => a.examType === 'quiz').length + onlineQuizzes.length}
          </span>
        </button>
      </div>

      <div className="asgn-filters">
        <input className="asgn-search" placeholder={`🔍 ${t('viewStudents.searchPlaceholder')}`} value={search} onChange={e => setSearch(e.target.value)} />
        <select value={courseFilter} onChange={e => setCourseFilter(e.target.value)} className="asgn-select">
          <option value="all">{t('assignments.allCourses')}</option>
          {courses.map(c => (
            <option key={c?._id || c} value={c?._id || c}>{c?.courseCode} — {c?.courseName}</option>
          ))}
        </select>
        <div className="asgn-status-tabs">
          {[['all', t('assignments.all')], ['upcoming', t('assignments.upcoming')], ['overdue', t('assignments.overdue')]].map(([val, lbl]) => (
            <button key={val} className={`asgn-status-tab ${statusFilter === val ? 'active' : ''}`} onClick={() => setStatusFilter(val)}>{lbl}</button>
          ))}
        </div>
      </div>

      {activeTab === 'quizzes' && filteredOnlineQuizzes.length > 0 && (
        <div className="asgn-quiz-section">
          <h2 className="asgn-quiz-heading">⏱️ {t('assignments.liveQuizzesHeading')}</h2>
          <div className="asgn-quiz-grid">
            {filteredOnlineQuizzes.map((quiz) => {
              const ds = getDeadlineStatus(quiz.endTime, t);
              return (
                <div key={quiz._id} className="asgn-quiz-card">
                  <div className="asgn-quiz-top">
                    <span className="asgn-course-badge exam-badge">{quiz.course?.courseCode || 'QUIZ'}</span>
                    <span className="asgn-quiz-limit">{quiz.timeLimitMinutes} {t('assignments.min')}</span>
                  </div>
                  <h3 className="asgn-quiz-title">{quiz.title}</h3>
                  {quiz.description && <p className="asgn-quiz-desc">{quiz.description}</p>}
                  <div className="asgn-quiz-meta">
                    <span>{t('assignments.questionsCount', { count: quiz.questionCount })} · {quiz.totalPoints} {t('assignments.pts')}</span>
                    <span>{t('assignments.attemptsLabel', { count: quiz.attemptCount, max: quiz.maxAttempts })}</span>
                    {quiz.bestScore != null && (
                      <span>{t('assignments.bestScoreLabel')} <strong>{quiz.bestScore}/{quiz.totalPoints}</strong></span>
                    )}
                    <span>{t('assignments.closesLabel')} {new Date(quiz.endTime).toLocaleDateString()} ({ds.label})</span>
                  </div>
                  <div className="asgn-quiz-flags">
                    {quiz.antiCheat?.requireFullscreen && <span>{t('assignments.flagFullscreen')}</span>}
                    {quiz.antiCheat?.trackTabSwitch && <span>{t('assignments.flagTabMonitor')}</span>}
                    {quiz.antiCheat?.blockCopyPaste && <span>{t('assignments.flagNoCopy')}</span>}
                    {quiz.lastFlagged && <span>{t('assignments.flagFlagged')}</span>}
                  </div>
                  <div className="asgn-quiz-actions">
                    {quiz.activeAttemptId ? (
                      <button
                        type="button"
                        className="asgn-upload-btn"
                        onClick={() => navigate(`/quizzes/${quiz._id}/take`)}
                      >
                        {t('assignments.resumeQuiz')}
                      </button>
                    ) : quiz.canStart ? (
                      <button
                        type="button"
                        className="asgn-upload-btn"
                        onClick={() => navigate(`/quizzes/${quiz._id}/take`)}
                      >
                        {t('assignments.startQuiz')}
                      </button>
                    ) : (
                      <button type="button" className="asgn-upload-btn" disabled>
                        {quiz.isOpen ? t('assignments.attemptsCompleted') : t('assignments.quizClosed')}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {filtered.length === 0 && (activeTab !== 'quizzes' || filteredOnlineQuizzes.length === 0) ? (
        <div className="asgn-empty">
          <span>{activeTab === 'quizzes' ? '📋' : '📭'}</span>
          <h3>{activeTab === 'quizzes' ? t('assignments.noQuizzes') : t('assignments.noAssignments')}</h3>
          <p>{activeTab === 'quizzes'
            ? (assignments.filter(a => a.examType === 'quiz').length === 0 && onlineQuizzes.length === 0
                ? t('assignments.noQuizzesYet')
                : t('assignments.adjustFilters'))
            : (assignments.length === 0
                ? t('assignments.noAssignmentsYet')
                : t('assignments.adjustFilters'))}
          </p>
        </div>
      ) : filtered.length > 0 ? (
        <div className="asgn-list">
          {filtered.map(a => {
            const ds      = getDeadlineStatus(a.deadline, t);
            const isOpen  = expanded === a._id;
            const isOverdue = new Date(a.deadline) < new Date();
            const sub     = subState[a._id];

            return (
              <div key={a._id} className={`asgn-card ${ds.urgent ? 'urgent' : ''} ${isOpen ? 'open' : ''} ${a.isAnnouncement ? 'exam-card' : ''}`} style={{ '--ds-color': ds.color, '--ds-bg': ds.bg }}>
                <div className="asgn-card-header" onClick={() => handleExpand(a)}>
                  <div className="asgn-card-left">
                    <div className={`asgn-course-badge ${a.isAnnouncement ? 'exam-badge' : ''}`}>
                      {a.isAnnouncement ? (EXAM_TYPE_ICONS[a.examType] || '📅') : ''} {a.course?.courseCode || 'N/A'}
                    </div>
                    <div className="asgn-card-info">
                      <h3 className="asgn-title">
                        {a.isAnnouncement && <span className="asgn-exam-tag">{t(EXAM_TYPE_LABEL_KEYS[a.examType] || 'assignments.exam')}</span>}
                        {a.title}
                      </h3>
                      <p className="asgn-course-name">{a.course?.courseName}</p>
                    </div>
                  </div>
                  <div className="asgn-card-right">
                    {sub?.existing && <span className="asgn-submitted-badge">✅ {t('assignments.submitted')}</span>}
                    <div className="asgn-deadline-badge" style={{ color: ds.color, background: ds.bg }}>
                      {a.isAnnouncement ? '📅' : '⏰'} {a.isAnnouncement ? new Date(a.deadline).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}) : ds.label}
                    </div>
                    <div className="asgn-deadline-date">
                      {new Date(a.deadline).toLocaleString('en-GB', { day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' })}
                    </div>
                    <span className={`asgn-chevron ${isOpen ? 'up' : ''}`}>▾</span>
                  </div>
                </div>

                {isOpen && (
                  <div className="asgn-card-body">
                    <div className="asgn-description">
                      <h4>📋 {a.isAnnouncement ? t('assignments.quizNotice') : t('assignments.description')}</h4>
                      <p>{a.description}</p>
                    </div>

                    {a.isAnnouncement && (
                      <div className="asgn-exam-details">
                        <div className="asgn-exam-grid">
                          <div className="asgn-exam-item">
                            <span className="asgn-exam-lbl">{t('assignments.type')}</span>
                            <span className="asgn-exam-val">{EXAM_TYPE_ICONS[a.examType]} {t(EXAM_TYPE_LABEL_KEYS[a.examType] || 'assignments.exam')}</span>
                          </div>
                          <div className="asgn-exam-item">
                            <span className="asgn-exam-lbl">{t('assignments.examDate')}</span>
                            <span className="asgn-exam-val">📅 {new Date(a.deadline).toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})}</span>
                          </div>
                          {a.examDuration && <div className="asgn-exam-item"><span className="asgn-exam-lbl">{t('assignments.duration')}</span><span className="asgn-exam-val">⏱️ {a.examDuration} {t('assignments.min')}</span></div>}
                          {a.examLocation && <div className="asgn-exam-item"><span className="asgn-exam-lbl">{t('assignments.location')}</span><span className="asgn-exam-val">📍 {a.examLocation}</span></div>}
                          <div className="asgn-exam-item"><span className="asgn-exam-lbl">{t('assignments.maxScore')}</span><span className="asgn-exam-val">🎯 {a.totalMarks} {t('assignments.pts')}</span></div>
                        </div>
                        {a.materialsCovered && (
                          <div className="asgn-materials-covered">
                            <h4>📚 {t('assignments.material')}</h4>
                            <p>{a.materialsCovered}</p>
                          </div>
                        )}
                      </div>
                    )}

                    {!a.isAnnouncement && (
                      <div className="asgn-meta-grid">
                        <div className="asgn-meta-item"><span className="asgn-meta-label">{t('assignments.maxScore')}</span><span className="asgn-meta-val">{a.totalMarks} {t('assignments.pts')}</span></div>
                        <div className="asgn-meta-item"><span className="asgn-meta-label">{t('common.semester')}</span><span className="asgn-meta-val">{a.semester} {a.year}</span></div>
                        <div className="asgn-meta-item"><span className="asgn-meta-label">{t('assignments.submissionMethod')}</span><span className="asgn-meta-val">{SUBMISSION_ICONS[a.submissionType]} {t(SUBMISSION_LABEL_KEYS[a.submissionType] || 'assignments.subOther')}</span></div>
                      </div>
                    )}

                    {!a.isAnnouncement && a.submissionType !== 'upload' && a.submissionType !== 'none' && (
                      <div className="asgn-submit-box">
                        <h4>📬 {t('assignments.howToSubmit')}</h4>
                        {a.submissionDetails && <p className="asgn-submit-details">{a.submissionDetails}</p>}
                        {isSafeHttpUrl(a.submissionLink) && <a href={a.submissionLink.trim()} target="_blank" rel="noopener noreferrer" className="asgn-submit-link">🔗 {t('assignments.openPortal')}</a>}
                      </div>
                    )}

                    {!a.isAnnouncement && a.submissionType === 'upload' && (
                      <div className="asgn-upload-zone">
                        <h4>📤 {t('assignments.submitAssignment')}</h4>
                        {sub?.existing && !sub?.done && (
                          <div className="asgn-already-submitted">
                            <div className="asgn-already-icon">✅</div>
                            <div>
                              <p className="asgn-already-title">{t('assignments.submitted')}</p>
                              <p className="asgn-already-file">📎 {sub.existing.fileName}</p>
                              <p className="asgn-already-date">{t('assignments.submittedOn', { date: new Date(sub.existing.submittedAt).toLocaleString('en-GB') })}</p>
                              {sub.existing.feedback && <div className="asgn-feedback-box"><span className="asgn-feedback-label">📝 {t('assignments.feedbackLabel')}</span><span className="asgn-feedback-text">{sub.existing.feedback}</span></div>}
                              {sub.existing.marks != null && <div className="asgn-marks-box">🎯 {t('assignments.marksLabel')} <strong>{sub.existing.marks} / {a.totalMarks}</strong></div>}
                              <button type="button" onClick={() => downloadFile(`/submissions/download/${sub.existing._id}`, sub.existing.fileName).catch(() => toast(t('dashboard.downloadFailed'), 'error'))} className="asgn-download-own">📥 {t('assignments.downloadOwn')}</button>
                            </div>
                          </div>
                        )}
                        {sub?.done && <div className="asgn-upload-success"><span>🎉</span><p>{t('assignments.submitSuccess')}</p></div>}
                        {!isOverdue && !sub?.done && (
                          <div className="asgn-uploader">
                            <label className={`asgn-file-drop ${sub?.file ? 'has-file' : ''}`} htmlFor={`file-${a._id}`}>
                              <input id={`file-${a._id}`} type="file" accept=".pdf,.doc,.docx,.zip" style={{ display:'none' }} onChange={e => handleFileSelect(a._id, e.target.files[0])} />
                              {sub?.file ? (
                                <><span className="asgn-file-icon">📎</span><span className="asgn-file-name">{sub.file.name}</span><span className="asgn-file-size">({(sub.file.size/1024/1024).toFixed(2)} MB)</span></>
                              ) : (
                                <><span className="asgn-file-icon">📁</span><span className="asgn-file-prompt">{t('uploadMaterial.chooseFile')}</span><span className="asgn-file-hint">{t('assignments.fileHint')}</span></>
                              )}
                            </label>
                            {sub?.uploadError && <p className="asgn-upload-error">⚠️ {sub.uploadError}</p>}
                            <button className="asgn-upload-btn" disabled={!sub?.file || sub?.uploading} onClick={() => handleUpload(a._id)}>
                              {sub?.uploading ? <><span className="asgn-btn-spinner" /> {t('assignments.uploading')}</> : `📤 ${t('assignments.submitAssignment')}`}
                            </button>
                          </div>
                        )}
                        {isOverdue && !sub?.existing && !sub?.done && (
                          <div className="asgn-overdue-note"><span>🔒</span><p>{t('assignments.closed')}</p></div>
                        )}
                      </div>
                    )}

                    {a.fileName && (
                      <div className="asgn-attachment">
                        <h4>📎 {a.isAnnouncement ? t('assignments.referenceFile') : t('assignments.assignmentFile')}</h4>
                        <button type="button" onClick={() => downloadFile(`/assignments/download/${a._id}`, a.fileName).catch(() => toast(t('dashboard.downloadFailed'), 'error'))} className="asgn-download-btn">
                          📥 {t('assignments.downloadFilePrefix')} {a.fileName}{a.fileSize ? ` (${(a.fileSize/1024/1024).toFixed(2)} MB)` : ''}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
};

export default Assignments;
