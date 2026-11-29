import React, { useState, useEffect, useCallback } from 'react';
import { Trash2 } from 'lucide-react';
import { assignmentAPI, courseAPI, submissionAPI, authAPI, quizAPI, pageCache, API_URL, getAccessToken } from '../../services/api';
import { useAuth, isSuperAdmin } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useFeedback } from '../../context/FeedbackContext';
import Icon from '../../components/Icon';
import QuizBuilderModal from '../../components/QuizBuilderModal';
import QuizAttemptsModal from '../../components/QuizAttemptsModal';
import './ManageAssignments.css';

const SUBMISSION_TYPES = [
  { value: 'none',    labelKey: 'manageAssignments.subNoneLabel',    hintKey: 'manageAssignments.subNoneHint' },
  { value: 'link',    labelKey: 'manageAssignments.subLinkLabel',    hintKey: 'manageAssignments.subLinkHint' },
  { value: 'email',   labelKey: 'manageAssignments.subEmailLabel',   hintKey: 'manageAssignments.subEmailHint' },
  { value: 'upload',  labelKey: 'manageAssignments.subUploadLabel',  hintKey: 'manageAssignments.subUploadHint' },
  { value: 'inclass', labelKey: 'manageAssignments.subInclassLabel', hintKey: 'manageAssignments.subInclassHint' },
  { value: 'other',   labelKey: 'manageAssignments.subOtherLabel',   hintKey: 'manageAssignments.subOtherHint' },
];

const ManageAssignments = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const { toast, confirm } = useFeedback();
  const [assignments, setAssignments] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [file, setFile] = useState(null);
  const [activeTab, setActiveTab] = useState('assignments'); // 'assignments' | 'quizzes'
  const [staffQuizzes, setStaffQuizzes] = useState([]);
  const [showQuizBuilder, setShowQuizBuilder] = useState(false);
  const [attemptsModalQuiz, setAttemptsModalQuiz] = useState(null);
  const [deletingQuiz, setDeletingQuiz] = useState(null);
  const [form, setForm] = useState({
    course: '', title: '', description: '',
    submissionType: 'link', submissionDetails: '', submissionLink: '',
    deadline: '', totalMarks: '100', semester: 'Spring', year: String(new Date().getFullYear()),
  });

  // Submissions panel
  const [subPanel, setSubPanel] = useState(null);       // assignmentId being viewed
  const [_subAssignment, setSubAssignment] = useState(null); // full assignment object for active panel
  const [submissions, setSubmissions] = useState([]);
  const [subLoading, setSubLoading] = useState(false);
  const [feedbackState, setFeedbackState] = useState({}); // { [subId]: { feedback, marks, saving } }
  const [markingAll, setMarkingAll] = useState(false);
  const [markAllResult, setMarkAllResult] = useState('');

  const loadStaffQuizzes = useCallback(async () => {
    try {
      const res = await quizAPI.getStaffQuizzes();
      setStaffQuizzes(res.data || []);
    } catch {}
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      await pageCache(`assignments:${user?._id}:p${page}`, async () => {
        const [asgRes, crsRes, meRes] = await Promise.all([
          assignmentAPI.getStaffAssignments({ paginated: '1', page, limit: 20 }),
          courseAPI.getAllCourses(),
          authAPI.getMe(),
        ]);
        const allCourses = crsRes.data || [];
        const freshUser = meRes.data;
        const filteredCourses = isSuperAdmin(freshUser)
          ? allCourses
          : (() => {
              const ids = new Set((freshUser?.assignedCourses || []).map(c => (c._id || c).toString()));
              return ids.size > 0 ? allCourses.filter(c => ids.has(c._id?.toString())) : [];
            })();
        const payload = asgRes.data || {};
        const items = Array.isArray(payload.items) ? payload.items : (Array.isArray(payload) ? payload : []);
        return {
          assignments: items,
          total: payload.total ?? items.length,
          totalPages: payload.totalPages ?? 1,
          courses: filteredCourses,
        };
      }, (data) => {
        setAssignments(data.assignments);
        setTotal(data.total ?? data.assignments.length);
        setTotalPages(data.totalPages ?? 1);
        setCourses(data.courses);
        setLoading(false);
      });
      loadStaffQuizzes();
    } catch {
      setError(t('manageAssignments.failedLoad'));
      setLoading(false);
    }
  }, [user?._id, page, loadStaffQuizzes]); // eslint-disable-line

  const handleDeleteQuiz = async (quizId) => {
    if (!(await confirm(t('manageAssignments.confirmDeleteQuiz'), { danger: true }))) return;
    setDeletingQuiz(quizId);
    try {
      await quizAPI.delete(quizId);
      setStaffQuizzes((prev) => prev.filter((q) => q._id !== quizId));
    } catch {
      setError(t('manageAssignments.failedDeleteQuiz'));
    } finally {
      setDeletingQuiz(null);
    }
  };

  useEffect(() => { load(); }, [load]);

  const resetForm = (tab) => {
    const isQuiz = (tab || activeTab) === 'quizzes';
    setForm({
      course: '', title: '', description: '',
      submissionType: isQuiz ? 'none' : 'link',
      submissionDetails: '', submissionLink: '',
      deadline: '', totalMarks: '100', semester: 'Spring', year: String(new Date().getFullYear()),
      isAnnouncement: isQuiz,
      examType: isQuiz ? 'quiz' : 'none',
      materialsCovered: '', examDuration: '', examLocation: '',
    });
    setFile(null); setEditId(null); setError(''); setSuccess('');
  };

  const openCreate = () => { resetForm(activeTab); setShowForm(true); };
  const openEdit = (a) => {
    const deadlineLocal = a.deadline
      ? new Date(new Date(a.deadline).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)
      : '';
    setForm({
      course: a.course?._id || a.course || '',
      title: a.title || '',
      description: a.description || '',
      submissionType: a.submissionType || 'link',
      submissionDetails: a.submissionDetails || '',
      submissionLink: a.submissionLink || '',
      deadline: deadlineLocal,
      totalMarks: String(a.totalMarks || 100),
      semester: a.semester || 'Spring',
      year: String(a.year || new Date().getFullYear()),
      isAnnouncement: !!a.isAnnouncement,
      examType: a.examType || 'none',
      materialsCovered: a.materialsCovered || '',
      examDuration: a.examDuration ? String(a.examDuration) : '',
      examLocation: a.examLocation || '',
    });
    setFile(null); setEditId(a._id); setShowForm(true); setError(''); setSuccess('');
  };

  const handleChange = e => {
    const { name, value, type, checked } = e.target;
    setForm(p => ({ ...p, [name]: type === 'checkbox' ? checked : value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(''); setSuccess('');
    if (!form.course) return setError(t('manageAssignments.selectCourseReq'));
    if (!form.deadline) return setError(t('manageAssignments.setDeadlineReq'));
    setSubmitting(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (file) fd.append('file', file);

      if (editId) {
        await assignmentAPI.update(editId, fd);
        setSuccess(t('manageAssignments.updatedMsg'));
      } else {
        await assignmentAPI.create(fd);
        setSuccess(t('manageAssignments.createdMsg'));
      }
      await load();
      setTimeout(() => { setShowForm(false); resetForm(); }, 1800);
    } catch (e) {
      setError(e.response?.data?.message || t('manageAssignments.failedSave'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!(await confirm(t('manageAssignments.confirmDeleteAssign'), { danger: true }))) return;
    setDeleting(id);
    try {
      await assignmentAPI.delete(id);
      setAssignments(p => p.filter(a => a._id !== id));
    } catch {
      setError(t('manageAssignments.failedDeleteAssign'));
    } finally {
      setDeleting(null);
    }
  };

  const getDeadlineColor = (deadline) => {
    const diff = new Date(deadline) - new Date();
    if (diff < 0) return '#ef4444';
    if (diff < 86400000) return '#f97316';
    if (diff < 259200000) return '#f59e0b';
    return '#22c55e';
  };

  const openSubmissions = async (a) => {
    if (subPanel === a._id) { setSubPanel(null); setSubAssignment(null); return; }
    setSubPanel(a._id);
    setSubAssignment(a);
    setMarkAllResult('');
    setSubLoading(true);
    setSubmissions([]);
    try {
      const r = await submissionAPI.getByAssignment(a._id);
      setSubmissions(r.data || []);
      const fs = {};
      (r.data || []).forEach(s => { fs[s._id] = { feedback: s.feedback || '', marks: s.marks ?? '', saving: false }; });
      setFeedbackState(fs);
    } catch { setSubmissions([]); }
    finally { setSubLoading(false); }
  };

  const saveFeedback = async (subId, _totalMarks) => {
    const fs = feedbackState[subId];
    if (!fs) return;
    setFeedbackState(p => ({ ...p, [subId]: { ...p[subId], saving: true } }));
    try {
      await submissionAPI.saveFeedback(subId, {
        feedback: fs.feedback,
        marks: fs.marks !== '' ? Number(fs.marks) : null,
      });
      setFeedbackState(p => ({ ...p, [subId]: { ...p[subId], saving: false } }));
      setSubmissions(prev => prev.map(s => s._id === subId
        ? { ...s, feedback: fs.feedback, marks: fs.marks !== '' ? Number(fs.marks) : null, status: fs.marks !== '' ? 'graded' : 'reviewed' }
        : s
      ));
    } catch {
      setFeedbackState(p => ({ ...p, [subId]: { ...p[subId], saving: false } }));
    }
  };

  const handleMarkAllReviewed = async () => {
    if (!subPanel) return;
    if (!(await confirm(t('manageAssignments.confirmMarkAll')))) return;
    setMarkingAll(true); setMarkAllResult('');
    try {
      const r = await submissionAPI.markAllReviewed(subPanel);
      setMarkAllResult(`✅ ${r.data.message}`);
      // refresh submissions list
      const updated = await submissionAPI.getByAssignment(subPanel);
      setSubmissions(updated.data || []);
      const fs = {};
      (updated.data || []).forEach(s => { fs[s._id] = { feedback: s.feedback || '', marks: s.marks ?? '', saving: false }; });
      setFeedbackState(fs);
    } catch (e) {
      setMarkAllResult(`⚠️ ${e.response?.data?.message || t('manageAssignments.failedMarkAll')}`);
    } finally { setMarkingAll(false); }
  };

  const handleDownloadSingle = async (subId, fileName) => {
    try {
      const token = getAccessToken();
      const response = await fetch(`${API_URL}/api/submissions/download/${subId}`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        toast(err.message || t('manageAssignments.downloadFailed'), 'error');
        return;
      }
      const blob = await response.blob();
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = fileName || 'submission';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(link.href);
    } catch (e) {
      toast(t('manageAssignments.downloadFailed') + ': ' + e.message, 'error');
    }
  };

  const handleDownloadAll = async () => {
    if (!subPanel) return;
    try {
      const token = getAccessToken();
      const url = `${API_URL}/api/submissions/assignment/${subPanel}/download-all`;
      const response = await fetch(url, {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        toast(err.message || t('manageAssignments.downloadFailed'), 'error');
        return;
      }
      const blob = await response.blob();
      const disposition = response.headers.get('Content-Disposition') || '';
      const match = disposition.match(/filename="?([^"]+)"?/);
      const fileName = match ? match[1] : 'submissions.zip';
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(link.href);
    } catch (e) {
      toast(t('manageAssignments.downloadFailed') + ': ' + e.message, 'error');
    }
  };

  if (loading) return (
    <div className="ma-page">
      <div className="ma-loader"><div className="ma-spinner" /><p>{t('common.loading')}</p></div>
    </div>
  );

  // Filter list by active tab
  const listToShow = assignments.filter(a =>
    activeTab === 'quizzes'
      ? a.examType === 'quiz'
      : a.examType !== 'quiz'
  );

  return (
    <div className="ma-page">
      <div className="ma-header">
        <div>
          <h1>
            <span className="ma-title-wrap">
              <Icon name={activeTab === 'quizzes' ? 'clock' : 'assignments'} size={24} />
              {activeTab === 'quizzes' ? t('manageAssignments.quizzesTitle') : t('manageAssignments.title')}
            </span>
          </h1>
          <p>{activeTab === 'quizzes'
            ? t('manageAssignments.quizzesSub')
            : t('manageAssignments.subtitle')}</p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {activeTab === 'quizzes' && (
            <button className="ma-btn-create" onClick={() => setShowQuizBuilder(true)}>
              {t('manageAssignments.createTimedQuiz')}
            </button>
          )}
          <button
            className={activeTab === 'quizzes' ? 'ma-btn-create ma-btn-create--secondary' : 'ma-btn-create'}
            onClick={openCreate}
          >
            {activeTab === 'quizzes' ? t('manageAssignments.announceQuiz') : t('manageAssignments.newAssign')}
          </button>
        </div>
      </div>

      {/* ── Tabs ── */}
      <div className="grade-mode-toggle" style={{ marginBottom: 16 }}>
        <button className={`mode-btn ${activeTab === 'assignments' ? 'active' : ''}`}
          onClick={() => { setActiveTab('assignments'); setShowForm(false); resetForm('assignments'); }}>
          <Icon name="assignments" size={15} />
          <span>{t('manageAssignments.tabAssignments')}</span>
          <span className="ma-tab-count">
            {assignments.filter(a => a.examType !== 'quiz').length}
          </span>
        </button>
        <button className={`mode-btn ${activeTab === 'quizzes' ? 'active' : ''}`}
          onClick={() => { setActiveTab('quizzes'); setShowForm(false); resetForm('quizzes'); }}>
          <Icon name="clock" size={15} />
          <span>{t('manageAssignments.tabQuizzes')}</span>
          <span className="ma-tab-count">
            {assignments.filter(a => a.examType === 'quiz').length + staffQuizzes.length}
          </span>
        </button>
      </div>

      {error && !showForm && <div className="ma-alert ma-alert--err">{error}</div>}

      {/* ── Create / Edit Form ── */}
      {showForm && (
        <div className="ma-form-card">
          <div className="ma-form-header">
            <h2>{editId
              ? (activeTab === 'quizzes' ? t('manageAssignments.editQuiz') : t('manageAssignments.editAssign'))
              : (activeTab === 'quizzes' ? t('manageAssignments.newQuiz') : t('manageAssignments.addAssign'))}
            </h2>
            <button className="ma-close-btn" onClick={() => { setShowForm(false); resetForm(); }}>✕</button>
          </div>

          {error && <div className="ma-alert ma-alert--err">{error}</div>}
          {success && <div className="ma-alert ma-alert--ok">{success}</div>}

          <form onSubmit={handleSubmit} className="ma-form">
            <div className="ma-form-grid">
              {/* Course */}
              <div className="ma-field ma-field--full">
                <label>{t('manageAssignments.courseLabel')} *</label>
                <select name="course" value={form.course} onChange={handleChange} required>
                  <option value="">{t('manageAssignments.selectCourse')}</option>
                  {courses.map(c => (
                    <option key={c._id} value={c._id}>{c.courseCode} — {c.courseName}</option>
                  ))}
                </select>
              </div>

              {/* Title */}
              <div className="ma-field ma-field--full">
                <label>{t('manageAssignments.titleLabel')} *</label>
                <input name="title" value={form.title} onChange={handleChange} required placeholder={t('manageAssignments.titlePh')} />
              </div>

              {/* Description */}
              <div className="ma-field ma-field--full">
                <label>{t('manageAssignments.descLabel')} *</label>
                <textarea name="description" value={form.description} onChange={handleChange} required rows={4} placeholder={t('manageAssignments.descPh')} />
              </div>

              {/* ── Exam Announcement toggle ── */}
              <div className="ma-field ma-field--full">
                <label className="ma-checkbox-label">
                  <input type="checkbox" name="isAnnouncement" checked={!!form.isAnnouncement} onChange={handleChange} />
                  <span>{t('manageAssignments.announcementToggle')}</span>
                </label>
              </div>

              {/* Exam fields — only show when announcement */}
              {form.isAnnouncement && (
                <>
                  <div className="ma-field">
                    <label>{t('manageAssignments.examType')} *</label>
                    <select name="examType" value={form.examType} onChange={handleChange}>
                      <option value="none">{t('manageAssignments.selectType')}</option>
                      <option value="quiz">{t('manageAssignments.typeQuiz')}</option>
                      <option value="midterm">{t('manageAssignments.typeMidterm')}</option>
                      <option value="final">{t('manageAssignments.typeFinal')}</option>
                    </select>
                  </div>
                  <div className="ma-field">
                    <label>{t('manageAssignments.durationMin')}</label>
                    <input name="examDuration" value={form.examDuration} onChange={handleChange} type="number" min="1" placeholder="e.g. 90" />
                  </div>
                  <div className="ma-field ma-field--full">
                    <label>{t('manageAssignments.locationRoom')}</label>
                    <input name="examLocation" value={form.examLocation} onChange={handleChange} placeholder={t('manageAssignments.locationPh')} />
                  </div>
                  <div className="ma-field ma-field--full">
                    <label>{t('manageAssignments.topicsCovered')}</label>
                    <textarea name="materialsCovered" value={form.materialsCovered} onChange={handleChange} rows={3} placeholder={t('manageAssignments.topicsPh')} />
                  </div>
                </>
              )}

              {/* Submission Type — hide for announcements */}
              {!form.isAnnouncement && (
                <div className="ma-field">
                  <label>{t('manageAssignments.subMethod')} *</label>
                  <select name="submissionType" value={form.submissionType} onChange={handleChange}>
                    {SUBMISSION_TYPES.filter(st => st.value !== 'none').map(st => <option key={st.value} value={st.value}>{t(st.labelKey)}</option>)}
                  </select>
                  <span className="ma-field-hint">
                    {(() => {
                      const activeSub = SUBMISSION_TYPES.find(st => st.value === form.submissionType);
                      return activeSub ? t(activeSub.hintKey) : '';
                    })()}
                  </span>
                </div>
              )}

              {/* Deadline */}
              <div className="ma-field">
                <label>{t('manageAssignments.deadline')} *</label>
                <input type="datetime-local" name="deadline" value={form.deadline} onChange={handleChange} required />
              </div>

              {/* Submission Details */}
              <div className="ma-field ma-field--full">
                <label>{t('manageAssignments.subDetails')}</label>
                <input name="submissionDetails" value={form.submissionDetails} onChange={handleChange}
                  placeholder={t('manageAssignments.subDetailsPh')} />
              </div>

              {/* Submission Link */}
              <div className="ma-field ma-field--full">
                <label>{t('manageAssignments.subLink')}</label>
                <input name="submissionLink" value={form.submissionLink} onChange={handleChange}
                  type="url" placeholder="https://moodle.hnu.edu/assignment/xyz" />
              </div>

              {/* Total Marks */}
              <div className="ma-field">
                <label>{t('manageAssignments.totalMarks')}</label>
                <input name="totalMarks" value={form.totalMarks} onChange={handleChange} type="number" min="1" max="1000" />
              </div>

              {/* Semester / Year */}
              <div className="ma-field">
                <label>{t('common.semester')}</label>
                <select name="semester" value={form.semester} onChange={handleChange}>
                  <option value="Fall">{t('common.fall')}</option>
                  <option value="Spring">{t('common.spring')}</option>
                  <option value="Summer">{t('common.summer')}</option>
                </select>
              </div>

              <div className="ma-field">
                <label>{t('common.year')}</label>
                <input name="year" value={form.year} onChange={handleChange} type="number" min="2020" max="2035" />
              </div>

              {/* File */}
              <div className="ma-field ma-field--full">
                <label>{t('manageAssignments.attachFile')}</label>
                <div className="ma-file-zone" onClick={() => document.getElementById('ma-file-input').click()}>
                  <input id="ma-file-input" type="file" style={{ display: 'none' }}
                    accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.zip,.xlsx"
                    onChange={e => setFile(e.target.files[0] || null)} />
                  {file
                    ? <><span>📎</span><span>{file.name}</span><span className="ma-file-size">({(file.size / 1024 / 1024).toFixed(2)} MB)</span></>
                    : <><span>📁</span><span>{t('manageAssignments.clickAttach')}</span><span className="ma-file-hint">PDF, DOC, PPT, ZIP…</span></>
                  }
                </div>
              </div>
            </div>

            <div className="ma-form-actions">
              <button type="button" className="ma-btn-cancel" onClick={() => { setShowForm(false); resetForm(); }}>{t('common.cancel')}</button>
              <button type="submit" className="ma-btn-submit" disabled={submitting}>
                {submitting ? t('common.saving') : editId
                  ? (activeTab === 'quizzes' ? t('manageAssignments.updateQuizBtn') : t('manageAssignments.updateAssignBtn'))
                  : (activeTab === 'quizzes' ? t('manageAssignments.createQuizNotify') : t('manageAssignments.createAssignNotify'))}
              </button>
            </div>
          </form>
        </div>
      )}

      {activeTab === 'quizzes' && staffQuizzes.length > 0 && (
        <div className="ma-list" style={{ marginBottom: 20 }}>
          {staffQuizzes.map((qz) => (
            <div key={qz._id} className="ma-row">
              <div className="ma-row-course">
                <span className="ma-course-chip">{qz.course?.courseCode}</span>
                <span className="ma-course-name">{qz.course?.courseName}</span>
              </div>
              <div className="ma-row-main">
                <p className="ma-row-title">⏱️ {qz.title}</p>
                <p className="ma-row-desc">
                  {t('manageAssignments.quizSummary', {
                    questions: qz.questionCount,
                    minutes: qz.timeLimitMinutes,
                    points: qz.totalPoints,
                    warnings: qz.antiCheat?.maxViolations || 3,
                  })}
                  {qz.flaggedCount > 0 ? ` · ${t('manageAssignments.flaggedCount', { count: qz.flaggedCount })}` : ''}
                </p>
              </div>
              <div className="ma-row-deadline">
                <span className="ma-deadline-dot" style={{ background: getDeadlineColor(qz.endTime) }} />
                <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                  {new Date(qz.endTime).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                </span>
              </div>
              <div className="ma-row-actions">
                <button className="ma-btn-subs" onClick={() => setAttemptsModalQuiz(qz)}>
                  {t('manageAssignments.attemptsBtn', { count: qz.attemptCount || 0 })}
                </button>
                <button
                  className="ma-btn-del"
                  disabled={deletingQuiz === qz._id}
                  onClick={() => handleDeleteQuiz(qz._id)}
                  aria-label={t('common.delete')}
                >
                  {deletingQuiz === qz._id ? '…' : <Trash2 size={14} aria-hidden="true" />}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── List ── */}
      {listToShow.length === 0 && (activeTab !== 'quizzes' || staffQuizzes.length === 0) ? (
        <div className="ma-empty">
          <span><Icon name={activeTab === 'quizzes' ? 'clock' : 'assignments'} size={30} /></span>
          <h3>{activeTab === 'quizzes' ? t('manageAssignments.noQuizzes') : t('manageAssignments.noAssignments')}</h3>
          <p>{activeTab === 'quizzes'
            ? t('manageAssignments.noQuizzesSub')
            : t('manageAssignments.noAssignmentsSub')}
          </p>
          <button className="ma-btn-create" onClick={openCreate}>
            {activeTab === 'quizzes' ? t('manageAssignments.createQuizBtn') : t('manageAssignments.createAssignBtn')}
          </button>
        </div>
      ) : (
        <div className="ma-list">
          {listToShow.map(a => (
            <div key={a._id}>
              <div className="ma-row">
                <div className="ma-row-course">
                  <span className="ma-course-chip">{a.course?.courseCode}</span>
                  <span className="ma-course-name">{a.course?.courseName}</span>
                </div>
                <div className="ma-row-main">
                  <p className="ma-row-title">{a.title}</p>
                  <p className="ma-row-desc">{a.description?.slice(0, 90)}{a.description?.length > 90 ? '…' : ''}</p>
                </div>
                <div className="ma-row-deadline">
                  <span className="ma-deadline-dot" style={{ background: getDeadlineColor(a.deadline) }} />
                  <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                    {new Date(a.deadline).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </span>
                </div>
                <div className="ma-row-actions">
                  {a.submissionType === 'upload' && (
                    <button className={`ma-btn-subs ${subPanel === a._id ? 'active' : ''}`} onClick={() => openSubmissions(a)}>
                      {t('manageAssignments.submissionsBtn')}
                    </button>
                  )}
                  <button className="ma-btn-edit" onClick={() => openEdit(a)}>{t('manageAssignments.editBtn')}</button>
                  <button className="ma-btn-del" disabled={deleting === a._id} onClick={() => handleDelete(a._id)} aria-label={t('common.delete')}>
                    {deleting === a._id ? '…' : <Trash2 size={14} aria-hidden="true" />}
                  </button>
                </div>
              </div>

              {/* Submissions Panel */}
              {subPanel === a._id && (
                <div className="ma-subs-panel">
                  <div className="ma-subs-header">
                    <h3>{t('manageAssignments.subsFor', { title: a.title })}</h3>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span className="ma-subs-count">{t('manageAssignments.subsCount', { count: submissions.length })}</span>
                      {new Date(a.deadline) < new Date() && (
                        <>
                          <button
                            className="ma-btn-mark-all"
                            onClick={handleMarkAllReviewed}
                            disabled={markingAll || submissions.every(s => s.status !== 'submitted')}
                            title={t('manageAssignments.markAllTitle')}
                          >
                            {markingAll ? t('manageAssignments.marking') : t('manageAssignments.markAllReviewed')}
                          </button>
                          <button
                            className="ma-btn-download-all"
                            onClick={handleDownloadAll}
                            disabled={submissions.length === 0}
                            title={t('manageAssignments.downloadAllTitle')}
                          >
                            {t('manageAssignments.downloadAllZip')}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  {markAllResult && (
                    <div className={`ma-alert ${markAllResult.startsWith('✅') ? 'ma-alert--ok' : 'ma-alert--err'}`} style={{ margin: '8px 0' }}>
                      {markAllResult}
                    </div>
                  )}

                  {subLoading ? (
                    <div className="ma-subs-loading"><div className="ma-spinner" /><span>{t('common.loading')}</span></div>
                  ) : submissions.length === 0 ? (
                    <div className="ma-subs-empty">{t('manageAssignments.noSubsYet')}</div>
                  ) : (
                    <div className="ma-subs-list">
                      {submissions.map(s => {
                        const fs = feedbackState[s._id] || {};
                        const statusColor = s.status === 'graded' ? '#22c55e' : s.status === 'reviewed' ? '#6366f1' : '#f59e0b';
                        return (
                          <div key={s._id} className="ma-sub-row">
                            <div className="ma-sub-info">
                              <p className="ma-sub-name">{s.student?.firstName} {s.student?.lastName}</p>
                              <p className="ma-sub-id">{s.student?.studentId}</p>
                              <p className="ma-sub-file">📎 {s.fileName}</p>
                              <p className="ma-sub-date">🕐 {new Date(s.submittedAt).toLocaleString('en-GB')}</p>
                              <span className="ma-sub-status" style={{ color: statusColor, background: statusColor + '18', border: `1px solid ${statusColor}30` }}>
                                {t(`manageAssignments.status_${s.status}`) || s.status}
                              </span>
                            </div>
                            <div className="ma-sub-actions">
                              <button
                                className="ma-sub-download"
                                onClick={() => handleDownloadSingle(s._id, s.fileName)}
                              >{t('manageAssignments.downloadBtn')}</button>
                              <div className="ma-sub-feedback">
                                <input
                                  type="number"
                                  className="ma-sub-marks"
                                  placeholder={t('manageAssignments.marksPh', { total: a.totalMarks })}
                                  min="0"
                                  max={a.totalMarks}
                                  value={fs.marks ?? ''}
                                  onChange={e => setFeedbackState(p => ({ ...p, [s._id]: { ...p[s._id], marks: e.target.value } }))}
                                />
                                <textarea
                                  className="ma-sub-feedback-txt"
                                  placeholder={t('manageAssignments.feedbackPh')}
                                  rows={2}
                                  value={fs.feedback ?? ''}
                                  onChange={e => setFeedbackState(p => ({ ...p, [s._id]: { ...p[s._id], feedback: e.target.value } }))}
                                />
                                <button
                                  className="ma-sub-save"
                                  disabled={fs.saving}
                                  onClick={() => saveFeedback(s._id, a.totalMarks)}
                                >
                                  {fs.saving ? t('common.saving') : t('manageAssignments.saveFeedbackBtn')}
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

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

      {showQuizBuilder && (
        <QuizBuilderModal
          courses={courses}
          onClose={() => setShowQuizBuilder(false)}
          onCreated={() => {
            setShowQuizBuilder(false);
            loadStaffQuizzes();
          }}
        />
      )}

      {attemptsModalQuiz && (
        <QuizAttemptsModal
          quiz={attemptsModalQuiz}
          onClose={() => setAttemptsModalQuiz(null)}
        />
      )}
    </div>
  );
};

export default ManageAssignments;

