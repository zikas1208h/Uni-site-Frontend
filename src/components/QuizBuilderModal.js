import React, { useState } from 'react';
import { quizAPI } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import './QuizModals.css';

const defaultQuestion = () => ({
  prompt: '',
  type: 'mcq',
  options: ['', '', '', ''],
  correctOptionIndex: 0,
  correctAnswerText: '',
  points: 2,
});

const toLocalDatetimeInput = (date) => {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
};

const QuizBuilderModal = ({ courses, onClose, onCreated }) => {
  const { t } = useLanguage();
  const now = new Date();
  const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const [course, setCourse] = useState(courses[0]?._id || '');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [timeLimitMinutes, setTimeLimitMinutes] = useState(15);
  const [startTime, setStartTime] = useState(toLocalDatetimeInput(now));
  const [endTime, setEndTime] = useState(toLocalDatetimeInput(nextWeek));
  const [maxAttempts, setMaxAttempts] = useState(1);
  const [shuffleQuestions, setShuffleQuestions] = useState(true);
  const [shuffleOptions, setShuffleOptions] = useState(true);
  const [showResultImmediately, setShowResultImmediately] = useState(true);
  const [requireFullscreen, setRequireFullscreen] = useState(true);
  const [blockCopyPaste, setBlockCopyPaste] = useState(true);
  const [trackTabSwitch, setTrackTabSwitch] = useState(true);
  const [autoSubmitOnViolationLimit, setAutoSubmitOnViolationLimit] = useState(true);
  const [maxViolations, setMaxViolations] = useState(3);
  const [questions, setQuestions] = useState([defaultQuestion()]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const updateQuestion = (idx, patch) => {
    setQuestions((prev) => prev.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  };

  const changeQuestionType = (idx, nextType) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== idx) return q;
        if (nextType === 'true_false') {
          return { ...q, type: nextType, options: [t('quiz.trueLabel') || 'True', t('quiz.falseLabel') || 'False'], correctOptionIndex: 0 };
        }
        if (nextType === 'mcq') {
          return {
            ...q,
            type: nextType,
            options: q.options?.length >= 2 && q.type === 'mcq' ? q.options : ['', '', '', ''],
            correctOptionIndex: 0,
          };
        }
        return { ...q, type: nextType, options: [], correctOptionIndex: null };
      })
    );
  };

  const updateOption = (qIdx, optIdx, value) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIdx) return q;
        const nextOpts = [...(q.options || [])];
        nextOpts[optIdx] = value;
        return { ...q, options: nextOpts };
      })
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!course) return setError(t('quiz.errSelectCourse'));
    if (!title.trim()) return setError(t('quiz.errTitleRequired'));

    setSaving(true);
    try {
      const payload = {
        course,
        title: title.trim(),
        description: description.trim(),
        timeLimitMinutes: Number(timeLimitMinutes),
        startTime: new Date(startTime).toISOString(),
        endTime: new Date(endTime).toISOString(),
        maxAttempts: Number(maxAttempts),
        shuffleQuestions,
        shuffleOptions,
        showResultImmediately,
        antiCheat: {
          requireFullscreen,
          blockCopyPaste,
          trackTabSwitch,
          autoSubmitOnViolationLimit,
          maxViolations: Number(maxViolations),
        },
        questions,
      };
      const res = await quizAPI.create(payload);
      onCreated?.(res.data);
    } catch (err) {
      setError(err?.response?.data?.message || t('quiz.errCreateFailed'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="qm-backdrop" onClick={onClose}>
      <div className="qm-modal" onClick={(e) => e.stopPropagation()}>
        <div className="qm-header">
          <h2>{t('quiz.builderTitle')}</h2>
          <button type="button" className="qm-close" onClick={onClose} aria-label={t('notif.close')}>✕</button>
        </div>

        <form onSubmit={handleSubmit} className="qm-body">
          {error && <div className="qm-error">{error}</div>}

          <div className="qm-grid">
            <div className="qm-field">
              <label>{t('quiz.courseLabel')}</label>
              <select value={course} onChange={(e) => setCourse(e.target.value)} required>
                <option value="">{t('quiz.selectCourse')}</option>
                {courses.map((c) => (
                  <option key={c._id} value={c._id}>{c.courseCode} — {c.courseName}</option>
                ))}
              </select>
            </div>

            <div className="qm-field">
              <label>{t('quiz.titleLabel')}</label>
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('quiz.titlePlaceholder')} required />
            </div>

            <div className="qm-field qm-field--full">
              <label>{t('quiz.descLabel')}</label>
              <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t('quiz.descPlaceholder')} />
            </div>

            <div className="qm-field">
              <label>{t('quiz.timeLimitLabel')}</label>
              <input type="number" min="1" max="240" value={timeLimitMinutes} onChange={(e) => setTimeLimitMinutes(e.target.value)} required />
            </div>

            <div className="qm-field">
              <label>{t('quiz.maxAttemptsLabel')}</label>
              <input type="number" min="1" max="10" value={maxAttempts} onChange={(e) => setMaxAttempts(e.target.value)} />
            </div>

            <div className="qm-field">
              <label>{t('quiz.opensAtLabel')}</label>
              <input type="datetime-local" value={startTime} onChange={(e) => setStartTime(e.target.value)} required />
            </div>

            <div className="qm-field">
              <label>{t('quiz.closesAtLabel')}</label>
              <input type="datetime-local" value={endTime} onChange={(e) => setEndTime(e.target.value)} required />
            </div>
          </div>

          <div className="qm-section">
            <div className="qm-section-title">{t('quiz.antiCheatSection')}</div>
            <div className="qm-checks">
              <label className="qm-check">
                <input type="checkbox" checked={requireFullscreen} onChange={(e) => setRequireFullscreen(e.target.checked)} />
                {t('quiz.reqFullscreen')}
              </label>
              <label className="qm-check">
                <input type="checkbox" checked={trackTabSwitch} onChange={(e) => setTrackTabSwitch(e.target.checked)} />
                {t('quiz.detectTabSwitch')}
              </label>
              <label className="qm-check">
                <input type="checkbox" checked={blockCopyPaste} onChange={(e) => setBlockCopyPaste(e.target.checked)} />
                {t('quiz.blockCopyPaste')}
              </label>
              <label className="qm-check">
                <input type="checkbox" checked={autoSubmitOnViolationLimit} onChange={(e) => setAutoSubmitOnViolationLimit(e.target.checked)} />
                {t('quiz.autoSubmitLimit')}
              </label>
              <label className="qm-check">
                <input type="checkbox" checked={shuffleQuestions} onChange={(e) => setShuffleQuestions(e.target.checked)} />
                {t('quiz.shuffleQuestions')}
              </label>
              <label className="qm-check">
                <input type="checkbox" checked={shuffleOptions} onChange={(e) => setShuffleOptions(e.target.checked)} />
                {t('quiz.shuffleOptions')}
              </label>
              <label className="qm-check">
                <input type="checkbox" checked={showResultImmediately} onChange={(e) => setShowResultImmediately(e.target.checked)} />
                {t('quiz.showResultsImmediately')}
              </label>
              <div className="qm-field" style={{ maxWidth: 160 }}>
                <label>{t('quiz.maxViolationsLabel')}</label>
                <input type="number" min="1" max="20" value={maxViolations} onChange={(e) => setMaxViolations(e.target.value)} />
              </div>
            </div>
          </div>

          <div className="qm-section">
            <div className="qm-qhead" style={{ marginBottom: 12 }}>
              <span className="qm-section-title" style={{ marginBottom: 0 }}>{t('quiz.questionsCount', { count: questions.length })}</span>
              <button
                type="button"
                className="qm-btn qm-btn--sm"
                onClick={() => setQuestions((prev) => [...prev, defaultQuestion()])}
              >
                {t('quiz.addQuestion')}
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {questions.map((q, qIdx) => (
                <div key={qIdx} className="qm-qcard">
                  <div className="qm-qhead">
                    <strong>{t('quiz.questionNumber', { num: qIdx + 1 })}</strong>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <select value={q.type} onChange={(e) => changeQuestionType(qIdx, e.target.value)}>
                        <option value="mcq">{t('quiz.typeMcq')}</option>
                        <option value="true_false">{t('quiz.typeTrueFalse')}</option>
                        <option value="short">{t('quiz.typeShort')}</option>
                      </select>
                      <input
                        type="number"
                        min="0.5"
                        step="0.5"
                        value={q.points}
                        onChange={(e) => updateQuestion(qIdx, { points: Number(e.target.value) })}
                        style={{ width: 72 }}
                        title={t('grades.points')}
                      />
                      {questions.length > 1 && (
                        <button
                          type="button"
                          className="qm-btn qm-btn--sm"
                          onClick={() => setQuestions((prev) => prev.filter((_, i) => i !== qIdx))}
                        >
                          {t('quiz.remove')}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="qm-field">
                    <input
                      value={q.prompt}
                      onChange={(e) => updateQuestion(qIdx, { prompt: e.target.value })}
                      placeholder={t('quiz.questionPromptPlaceholder')}
                      required
                    />
                  </div>

                  {q.type === 'short' ? (
                    <div className="qm-field">
                      <label>{t('quiz.exactAnswerKey')}</label>
                      <input
                        value={q.correctAnswerText}
                        onChange={(e) => updateQuestion(qIdx, { correctAnswerText: e.target.value })}
                        placeholder={t('quiz.exactAnswerPlaceholder')}
                        required
                      />
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {(q.options || []).map((opt, optIdx) => (
                        <div key={optIdx} className="qm-opt-row">
                          <input
                            type="radio"
                            name={`correct-${qIdx}`}
                            checked={Number(q.correctOptionIndex) === optIdx}
                            onChange={() => updateQuestion(qIdx, { correctOptionIndex: optIdx })}
                            title={t('quiz.markCorrectHint')}
                          />
                          <input
                            type="text"
                            value={opt}
                            disabled={q.type === 'true_false'}
                            onChange={(e) => updateOption(qIdx, optIdx, e.target.value)}
                            placeholder={t('quiz.optionPlaceholder', { num: optIdx + 1 })}
                            required
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="qm-footer" style={{ padding: '12px 0 0', background: 'transparent', borderTop: 'none' }}>
            <button type="button" className="qm-btn" onClick={onClose}>{t('common.cancel')}</button>
            <button type="submit" className="qm-btn qm-btn--primary" disabled={saving}>
              {saving ? t('quiz.publishing') : t('quiz.publishNotify')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default QuizBuilderModal;
