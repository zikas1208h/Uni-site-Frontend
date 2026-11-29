import React, { useState, useEffect } from 'react';
import { quizAPI } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import './QuizModals.css';

const QuizAttemptsModal = ({ quiz, onClose }) => {
  const { t } = useLanguage();
  const [attempts, setAttempts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    quizAPI.getAttempts(quiz._id)
      .then((res) => {
        if (active) setAttempts(res.data?.attempts || []);
      })
      .catch((err) => {
        if (active) setError(err?.response?.data?.message || t('quiz.errLoadAttempts'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [quiz._id]); // eslint-disable-line

  const flaggedCount = attempts.filter((a) => a.flagged).length;
  const submittedCount = attempts.filter((a) => a.status !== 'in_progress').length;

  return (
    <div className="qm-backdrop" onClick={onClose}>
      <div className="qm-modal" onClick={(e) => e.stopPropagation()}>
        <div className="qm-header">
          <div>
            <h2>{t('quiz.attemptsTitle')} {quiz.title}</h2>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
              {quiz.course?.courseCode} · {quiz.timeLimitMinutes} {t('quiz.minUnit')} · {t('quiz.maxWarningsUnit', { count: quiz.antiCheat?.maxViolations || 3 })}
            </div>
          </div>
          <button type="button" className="qm-close" onClick={onClose} aria-label={t('notif.close')}>✕</button>
        </div>

        <div className="qm-body">
          <div className="qm-summary-row">
            <div className="qm-stat">
              <span className="qm-stat-val">{attempts.length}</span>
              <span className="qm-stat-lbl">{t('quiz.totalAttempts')}</span>
            </div>
            <div className="qm-stat">
              <span className="qm-stat-val">{submittedCount}</span>
              <span className="qm-stat-lbl">{t('quiz.completedAttempts')}</span>
            </div>
            <div className="qm-stat">
              <span className="qm-stat-val">{flaggedCount}</span>
              <span className="qm-stat-lbl">{t('quiz.flaggedAttempts')}</span>
            </div>
          </div>

          {error && <div className="qm-error">{error}</div>}

          {loading ? (
            <div style={{ textAlign: 'center', padding: 24, color: 'var(--text-secondary)' }}>{t('quiz.loadingAttempts')}</div>
          ) : attempts.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 24, color: 'var(--text-secondary)' }}>{t('quiz.noAttempts')}</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {attempts.map((a) => {
                const vc = a.violationCount || 0;
                return (
                  <div key={a._id} className={`qm-attempt-row ${a.flagged ? 'flagged' : ''}`}>
                    <div className="qm-attempt-top">
                      <div>
                        <strong>{a.student?.firstName} {a.student?.lastName}</strong>{' '}
                        <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                          ({a.student?.studentId || a.student?.email}) · {t('quiz.attemptNum', { num: a.attemptNumber })}
                        </span>
                      </div>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                        <span className="qm-chip">{a.status}</span>
                        {a.flagged && <span className="qm-chip">{t('quiz.flaggedReview')}</span>}
                        <span className="qm-chip">
                          {a.score != null ? `${a.score}/${a.maxScore} (${a.percentage}%)` : t('quiz.pendingScore')}
                        </span>
                        <span className="qm-chip">
                          {vc === 1 ? t('quiz.warningsChip', { count: vc }) : t('quiz.warningsChipPlural', { count: vc })}
                        </span>
                      </div>
                    </div>

                    {a.violations?.length > 0 && (
                      <div className="qm-violations-list">
                        {a.violations.map((v, idx) => (
                          <div key={idx}>
                            • <strong>{v.type}</strong> — {new Date(v.timestamp).toLocaleTimeString()} {v.details ? `(${v.details})` : ''}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="qm-footer">
          <button type="button" className="qm-btn" onClick={onClose}>{t('notif.close')}</button>
        </div>
      </div>
    </div>
  );
};

export default QuizAttemptsModal;
