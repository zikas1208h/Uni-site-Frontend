import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { quizAPI } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import './TakeQuiz.css';

const formatCountdown = (ms) => {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const VIOLATION_KEY_MAP = {
  tab_switch: 'quiz.vTabSwitch',
  window_blur: 'quiz.vWindowBlur',
  fullscreen_exit: 'quiz.vFullscreenExit',
  copy_attempt: 'quiz.vCopyAttempt',
  paste_attempt: 'quiz.vPasteAttempt',
  context_menu: 'quiz.vContextMenu',
  devtools_shortcut: 'quiz.vDevtools',
  multiple_session: 'quiz.vMultiSession',
};

const TakeQuiz = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useLanguage();

  const [phase, setPhase] = useState('briefing');
  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [attemptData, setAttemptData] = useState(null);
  const [answersMap, setAnswersMap] = useState({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [remainingMs, setRemainingMs] = useState(0);
  const [saveState, setSaveState] = useState('idle');
  const [violationCount, setViolationCount] = useState(0);
  const [warningBanner, setWarningBanner] = useState('');
  const [needsFullscreenReenter, setNeedsFullscreenReenter] = useState(false);
  const [resultData, setResultData] = useState(null);

  const answersRef = useRef({});
  const attemptRef = useRef(null);
  const clockSkewRef = useRef(0);
  const expiresAtMsRef = useRef(0);
  const submittedRef = useRef(false);
  const autosaveTimerRef = useRef(null);
  const bannerTimerRef = useRef(null);
  const blurTimerRef = useRef(null);
  const initialViewportRef = useRef({ width: 0, landscape: false });
  const lastFocusViolationRef = useRef(0);
  const lastViolationByTypeRef = useRef({});
  const fullscreenArmedRef = useRef(false);

  const isTouchDevice = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return Boolean(window.matchMedia?.('(pointer: coarse)').matches || (navigator.maxTouchPoints || 0) > 0);
  }, []);

  const supportsNativeFullscreen = Boolean(
    typeof document !== 'undefined' &&
    (document.documentElement?.requestFullscreen || document.documentElement?.webkitRequestFullscreen)
  );

  answersRef.current = answersMap;
  attemptRef.current = attemptData;

  const serializeAnswers = useCallback((mapOverride) => {
    const src = mapOverride || answersRef.current;
    return Object.entries(src).map(([questionId, val]) => ({
      questionId,
      selectedIndex: val?.selectedIndex !== undefined ? val.selectedIndex : null,
      textAnswer: val?.textAnswer || '',
    }));
  }, []);

  const showWarning = useCallback((msg) => {
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    setWarningBanner(msg);
    bannerTimerRef.current = setTimeout(() => setWarningBanner(''), 5000);
  }, []);

  useEffect(() => () => {
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
    document.body.classList.remove('tq-exam-lock');
  }, []);

  useEffect(() => {
    if (phase === 'taking') {
      document.body.classList.add('tq-exam-lock');
    } else {
      document.body.classList.remove('tq-exam-lock');
    }
    return () => document.body.classList.remove('tq-exam-lock');
  }, [phase]);

  const exitFullscreenSafely = useCallback(() => {
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    } catch {}
  }, []);

  const finishWithResult = useCallback((resObj) => {
    submittedRef.current = true;
    setConfirmSubmitOpen(false);
    setResultData(resObj);
    setPhase('result');
    exitFullscreenSafely();
  }, [exitFullscreenSafely]);

  const handleSubmit = useCallback(async (isAuto = false) => {
    const current = attemptRef.current;
    if (!current?.attemptId || submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);
    setConfirmSubmitOpen(false);
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);

    try {
      const r = await quizAPI.submit(current.attemptId, {
        sessionToken: current.sessionToken,
        answers: serializeAnswers(),
      });
      finishWithResult(r.data);
    } catch (err) {
      const status = err?.response?.status;
      if (status === 409) {
        setPhase('superseded');
        exitFullscreenSafely();
      } else {
        submittedRef.current = false;
        if (!isAuto) {
          showWarning(err?.response?.data?.message || t('quiz.retrySubmitError'));
        } else {
          setErrorMsg(err?.response?.data?.message || t('quiz.timerExpiredMsg'));
          setPhase('error');
        }
      }
    } finally {
      setSubmitting(false);
    }
  }, [serializeAnswers, finishWithResult, exitFullscreenSafely, showWarning, t]);

  const recordViolation = useCallback(async (type, details) => {
    const current = attemptRef.current;
    if (!current?.attemptId || submittedRef.current) return;

    const nowMs = Date.now();
    if (type === 'tab_switch' || type === 'window_blur') {
      if (nowMs - lastFocusViolationRef.current < 1500) return;
      lastFocusViolationRef.current = nowMs;
    } else {
      const lastForType = lastViolationByTypeRef.current[type] || 0;
      if (nowMs - lastForType < 1500) return;
      lastViolationByTypeRef.current[type] = nowMs;
    }

    const label = t(VIOLATION_KEY_MAP[type] || 'quiz.proctoringAlert');
    try {
      const r = await quizAPI.reportViolation(current.attemptId, {
        type,
        details,
        sessionToken: current.sessionToken,
        answers: serializeAnswers(),
      });
      const data = r.data || {};
      if (typeof data.violationCount === 'number') {
        setViolationCount(data.violationCount);
      }
      if (data.autoSubmitted) {
        finishWithResult(
          data.result || {
            status: data.status || 'flagged_auto_submitted',
            violationCount: data.violationCount,
            flagged: true,
            score: null,
            maxScore: current.quiz?.totalPoints || 0,
            showResultImmediately: false,
          }
        );
      } else {
        const maxV = data.maxViolations || current.quiz?.antiCheat?.maxViolations || 3;
        showWarning(t('quiz.warningThresholdMsg', { label, count: data.violationCount, max: maxV }));
      }
    } catch (err) {
      if (err?.response?.status === 409) {
        submittedRef.current = true;
        setPhase('superseded');
        exitFullscreenSafely();
      }
    }
  }, [serializeAnswers, finishWithResult, showWarning, exitFullscreenSafely, t]);

  const requestEnterFullscreen = useCallback(async () => {
    try {
      if (isTouchDevice || !supportsNativeFullscreen) {
        setNeedsFullscreenReenter(false);
        return;
      }
      if (document.documentElement?.requestFullscreen && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else if (document.documentElement?.webkitRequestFullscreen && !document.webkitFullscreenElement) {
        await document.documentElement.webkitRequestFullscreen();
      }
      fullscreenArmedRef.current = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
      if (fullscreenArmedRef.current) setNeedsFullscreenReenter(false);
    } catch {}
  }, [isTouchDevice, supportsNativeFullscreen]);

  const handleStartQuiz = async () => {
    setStarting(true);
    setErrorMsg('');
    try {
      await requestEnterFullscreen();

      const r = await quizAPI.start(id);
      const data = r.data;
      const initialAnswers = {};
      (data.savedAnswers || []).forEach((a) => {
        initialAnswers[String(a.questionId)] = {
          selectedIndex: a.selectedIndex ?? null,
          textAnswer: a.textAnswer || '',
        };
      });

      const serverNowMs = new Date(data.serverNow).getTime();
      const expiresMs = new Date(data.expiresAt).getTime();
      clockSkewRef.current = serverNowMs - Date.now();
      expiresAtMsRef.current = expiresMs;
      submittedRef.current = false;

      fullscreenArmedRef.current = Boolean(document.fullscreenElement);
      setAttemptData(data);
      setAnswersMap(initialAnswers);
      setViolationCount(data.violationCount || 0);
      setRemainingMs(Math.max(0, expiresMs - serverNowMs));
      setCurrentIdx(0);
      setPhase('taking');
    } catch (err) {
      exitFullscreenSafely();
      setErrorMsg(err?.response?.data?.message || t('quiz.unableStart'));
      setPhase('error');
    } finally {
      setStarting(false);
    }
  };

  useEffect(() => {
    if (phase !== 'taking') return undefined;
    const tick = () => {
      const approxServerNow = Date.now() + clockSkewRef.current;
      const rem = Math.max(0, expiresAtMsRef.current - approxServerNow);
      setRemainingMs(rem);
      if (rem <= 0 && !submittedRef.current) {
        handleSubmit(true);
      }
    };
    tick();
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [phase, handleSubmit]);

  const triggerAutosave = useCallback(async () => {
    const current = attemptRef.current;
    if (!current?.attemptId || submittedRef.current) return;
    setSaveState('saving');
    try {
      const r = await quizAPI.autosave(current.attemptId, {
        sessionToken: current.sessionToken,
        answers: serializeAnswers(),
      });
      if (r.data?.expired && !submittedRef.current) {
        finishWithResult(r.data.result || { status: 'timed_out', maxScore: current.quiz?.totalPoints || 0 });
        return;
      }
      setSaveState('saved');
    } catch (err) {
      if (err?.response?.status === 409) {
        submittedRef.current = true;
        setPhase('superseded');
        exitFullscreenSafely();
      } else {
        setSaveState('error');
      }
    }
  }, [serializeAnswers, finishWithResult, exitFullscreenSafely]);

  useEffect(() => {
    if (phase !== 'taking') return undefined;
    const periodic = setInterval(() => {
      triggerAutosave();
    }, 25_000);
    return () => clearInterval(periodic);
  }, [phase, triggerAutosave]);

  const updateAnswer = (questionId, patch) => {
    setAnswersMap((prev) => ({
      ...prev,
      [questionId]: { ...(prev[questionId] || {}), ...patch },
    }));
    setSaveState('idle');
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(() => {
      triggerAutosave();
    }, 1100);
  };

  useEffect(() => {
    if (phase !== 'taking') return undefined;
    const anti = attemptRef.current?.quiz?.antiCheat || {};
    const trackTab = anti.trackTabSwitch !== false;
    const blockCopy = anti.blockCopyPaste !== false;
    const reqFs = anti.requireFullscreen !== false && !isTouchDevice && supportsNativeFullscreen;

    initialViewportRef.current = {
      width: window.innerWidth || 0,
      landscape: (window.innerWidth || 0) > (window.innerHeight || 0),
    };

    const onVisibility = () => {
      if (trackTab && document.hidden) {
        if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
        recordViolation('tab_switch', 'Switched tab, app, or locked screen');
      }
    };

    const onPageHide = () => {
      if (trackTab) {
        recordViolation('tab_switch', 'Page hidden or navigated away on mobile');
      }
    };

    const onBlur = () => {
      if (!trackTab) return;
      if (isTouchDevice) {
        const activeTag = document.activeElement?.tagName;
        if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') {
          // Soft keyboard appearance on mobile can briefly blur the window; verify real loss of focus
          if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
          blurTimerRef.current = setTimeout(() => {
            if (!submittedRef.current && (document.hidden || !document.hasFocus())) {
              recordViolation('window_blur', 'Focus left quiz window on mobile');
            }
          }, 260);
          return;
        }
      }
      recordViolation('window_blur', 'Focus left quiz window');
    };

    const onViewportResize = () => {
      if (!trackTab || !isTouchDevice) return;
      const curW = window.innerWidth || 0;
      const curH = window.innerHeight || 0;
      const curLandscape = curW > curH;
      const base = initialViewportRef.current;
      if (base.width > 0 && curLandscape === base.landscape && curW < base.width * 0.74) {
        recordViolation('window_blur', 'Split-screen or resized exam window detected');
      }
    };

    const onFullscreenChange = () => {
      if (!reqFs) return;
      const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
      if (fsEl) {
        fullscreenArmedRef.current = true;
        setNeedsFullscreenReenter(false);
      } else if (fullscreenArmedRef.current && !submittedRef.current) {
        setNeedsFullscreenReenter(true);
        recordViolation('fullscreen_exit', 'Student exited fullscreen mode');
      }
    };

    const onCopy = (e) => {
      if (!blockCopy) return;
      e.preventDefault();
      recordViolation('copy_attempt', 'Blocked copy/cut attempt');
    };

    const onPaste = (e) => {
      if (!blockCopy) return;
      e.preventDefault();
      recordViolation('paste_attempt', 'Blocked paste attempt');
    };

    const onDragBlock = (e) => {
      if (!blockCopy) return;
      e.preventDefault();
    };

    const onContextMenu = (e) => {
      if (!blockCopy) return;
      e.preventDefault();
      recordViolation('context_menu', 'Blocked right-click or long-press context menu');
    };

    const onKeyDown = (e) => {
      const key = (e.key || '').toLowerCase();
      const ctrlOrMeta = e.ctrlKey || e.metaKey;
      const isDevTools =
        e.key === 'F12' ||
        (ctrlOrMeta && e.shiftKey && ['i', 'j', 'c', 'k'].includes(key)) ||
        (ctrlOrMeta && ['u', 's', 'p'].includes(key));
      if (isDevTools) {
        e.preventDefault();
        recordViolation('devtools_shortcut', `Blocked shortcut ${e.key}`);
        return;
      }
      if (blockCopy && ctrlOrMeta && ['c', 'x', 'v'].includes(key)) {
        if (['c', 'x'].includes(key)) {
          e.preventDefault();
          recordViolation('copy_attempt', `Blocked shortcut Ctrl+${key.toUpperCase()}`);
        } else if (key === 'v') {
          e.preventDefault();
          recordViolation('paste_attempt', 'Blocked keyboard paste');
        }
      }
    };

    const onBeforeUnload = (e) => {
      if (!submittedRef.current) {
        e.preventDefault();
        e.returnValue = '';
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('blur', onBlur);
    window.addEventListener('resize', onViewportResize, { passive: true });
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onFullscreenChange);
    document.addEventListener('copy', onCopy);
    document.addEventListener('cut', onCopy);
    document.addEventListener('paste', onPaste);
    document.addEventListener('dragstart', onDragBlock);
    document.addEventListener('drop', onDragBlock);
    document.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('beforeunload', onBeforeUnload);

    return () => {
      if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('resize', onViewportResize);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', onFullscreenChange);
      document.removeEventListener('copy', onCopy);
      document.removeEventListener('cut', onCopy);
      document.removeEventListener('paste', onPaste);
      document.removeEventListener('dragstart', onDragBlock);
      document.removeEventListener('drop', onDragBlock);
      document.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [phase, recordViolation, isTouchDevice, supportsNativeFullscreen]);

  const questions = useMemo(() => attemptData?.questions || [], [attemptData]);
  const answeredCount = useMemo(() => {
    return questions.filter((q) => {
      const a = answersMap[q._id];
      if (!a) return false;
      if (q.type === 'short') return Boolean((a.textAnswer || '').trim());
      return a.selectedIndex !== null && a.selectedIndex !== undefined;
    }).length;
  }, [questions, answersMap]);

  if (phase === 'briefing') {
    const rawRules = t('quiz.rules', { returnObjects: true });
    const rulesList = Array.isArray(rawRules) ? rawRules : [];
    return (
      <div className="tq-page">
        <div className="tq-brief-card">
          <div className="tq-badge-row">
            <span className="tq-pill">{t('quiz.proctoredBadge')}</span>
            <span className="tq-pill">{t('quiz.timedBadge')}</span>
          </div>
          <h1>{t('quiz.briefTitle')}</h1>
          <p className="tq-muted">{t('quiz.briefDesc')}</p>

          <div className="tq-rules-box">
            <h3>{t('quiz.rulesHeading')}</h3>
            <ul>
              {rulesList.map((rule, idx) => (
                <li key={idx}>{rule}</li>
              ))}
            </ul>
          </div>

          <div className="tq-brief-actions">
            <button
              type="button"
              className="tq-btn tq-btn--ghost"
              onClick={() => navigate('/assignments?tab=quizzes')}
              disabled={starting}
            >
              {t('quiz.backToQuizzes')}
            </button>
            <button
              type="button"
              className="tq-btn tq-btn--primary"
              onClick={handleStartQuiz}
              disabled={starting}
            >
              {starting ? t('quiz.startingSession') : t('quiz.enterFullscreenStart')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'error' || phase === 'superseded') {
    return (
      <div className="tq-page">
        <div className="tq-brief-card">
          <div className="tq-badge-row">
            <span className="tq-pill">{phase === 'superseded' ? t('quiz.sessionConflict') : t('quiz.notice')}</span>
          </div>
          <h1>{phase === 'superseded' ? t('quiz.supersededTitle') : t('quiz.unableTitle')}</h1>
          <p className="tq-muted">
            {phase === 'superseded' ? t('quiz.supersededDesc') : errorMsg}
          </p>
          <div className="tq-brief-actions">
            <button
              type="button"
              className="tq-btn tq-btn--primary"
              onClick={() => navigate('/assignments?tab=quizzes')}
            >
              {t('quiz.returnToQuizzes')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'result') {
    const r = resultData || {};
    const statusText =
      r.status === 'flagged_auto_submitted'
        ? t('quiz.statusFlagged')
        : r.status === 'timed_out'
        ? t('quiz.statusTimedOut')
        : t('quiz.statusSubmitted');

    return (
      <div className="tq-page">
        <div className="tq-brief-card">
          <div className="tq-badge-row">
            <span className="tq-pill">{statusText}</span>
            {r.flagged && <span className="tq-pill tq-pill--warn">{t('quiz.flaggedReview')}</span>}
          </div>
          <h1>{attemptData?.quiz?.title || t('quiz.quizCompleted')}</h1>
          {r.showResultImmediately !== false && r.score != null ? (
            <div className="tq-result-score">
              <div className="tq-score-big">{r.score} / {r.maxScore}</div>
              <div className="tq-score-pct">{r.percentage}%</div>
              <p className="tq-muted">{t('quiz.scoreSyncedMsg')}</p>
            </div>
          ) : (
            <p className="tq-muted">{t('quiz.scoreWithheldMsg')}</p>
          )}
          <div className="tq-result-meta">
            <span>{t('quiz.warningsRecorded')} <strong>{r.violationCount ?? violationCount}</strong></span>
          </div>
          <div className="tq-brief-actions">
            <button
              type="button"
              className="tq-btn tq-btn--primary"
              onClick={() => navigate('/assignments?tab=quizzes')}
            >
              {t('quiz.backToQuizzes')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const q = questions[currentIdx];
  const quiz = attemptData?.quiz || {};
  const maxViolations = quiz.antiCheat?.maxViolations || 3;
  const isUrgent = remainingMs <= 60_000;
  const currentAnswer = q ? answersMap[q._id] || {} : {};
  const autosaveLabel = saveState === 'saving'
    ? t('quiz.saving')
    : saveState === 'saved'
    ? t('quiz.saved')
    : saveState === 'error'
    ? t('quiz.saveFailed')
    : t('quiz.autosaveOn');

  return (
    <div className={`tq-page ${quiz.antiCheat?.blockCopyPaste !== false ? 'tq-protected' : ''}`}>
      {needsFullscreenReenter && (
        <div className="tq-fs-overlay">
          <div className="tq-fs-modal">
            <h2>{t('quiz.fullscreenRequired')}</h2>
            <p>{t('quiz.fullscreenReenterDesc')}</p>
            <button type="button" className="tq-btn tq-btn--primary" onClick={requestEnterFullscreen}>
              {t('quiz.reenterFullscreen')}
            </button>
          </div>
        </div>
      )}

      <header className="tq-topbar">
        <div className="tq-topbar-left">
          <span className="tq-course-tag">{quiz.course?.courseCode || 'QUIZ'}</span>
          <div>
            <h1 className="tq-title">{quiz.title}</h1>
            <div className="tq-subline">
              {t('quiz.questionOf', { current: currentIdx + 1, total: questions.length })} ·{' '}
              {t('quiz.answeredCount', { answered: answeredCount, total: questions.length })} · {autosaveLabel}
            </div>
          </div>
        </div>

        <div className="tq-topbar-right">
          <div className={`tq-strikes ${violationCount > 0 ? 'has-warn' : ''}`}>
            {t('quiz.warningsLabel')} <strong>{violationCount}</strong> / {maxViolations}
          </div>
          <div className={`tq-timer ${isUrgent ? 'urgent' : ''}`}>
            <span>⏱</span>
            <span>{formatCountdown(remainingMs)}</span>
          </div>
          <button
            type="button"
            className="tq-btn tq-btn--primary"
            onClick={() => setConfirmSubmitOpen(true)}
            disabled={submitting}
          >
            {t('quiz.submitQuiz')}
          </button>
        </div>
      </header>

      {warningBanner && (
        <div className="tq-warn-banner" role="alert">
          <strong>{t('quiz.proctoringAlert')}</strong> {warningBanner}
        </div>
      )}

      {confirmSubmitOpen && (
        <div className="tq-confirm-bar">
          <span>
            {t('quiz.confirmSubmitMsg', { answered: answeredCount, total: questions.length })}
          </span>
          <div className="tq-confirm-actions">
            <button type="button" className="tq-btn tq-btn--ghost" onClick={() => setConfirmSubmitOpen(false)} disabled={submitting}>
              {t('common.cancel')}
            </button>
            <button type="button" className="tq-btn tq-btn--primary" onClick={() => handleSubmit(false)} disabled={submitting}>
              {submitting ? t('quiz.submitting') : t('quiz.confirmAndSubmit')}
            </button>
          </div>
        </div>
      )}

      <div className="tq-workspace">
        <aside className="tq-nav-card">
          <div className="tq-nav-title">{t('quiz.questionsNav')}</div>
          <div className="tq-nav-grid">
            {questions.map((item, idx) => {
              const ans = answersMap[item._id];
              const done = item.type === 'short'
                ? Boolean((ans?.textAnswer || '').trim())
                : ans?.selectedIndex !== null && ans?.selectedIndex !== undefined;
              return (
                <button
                  key={item._id}
                  type="button"
                  className={`tq-qnum ${idx === currentIdx ? 'active' : ''} ${done ? 'done' : ''}`}
                  onClick={() => setCurrentIdx(idx)}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
          <div className="tq-anti-legend">
            <div>{t('quiz.legendSessionLock')}</div>
            <div>
              {isTouchDevice || !supportsNativeFullscreen
                ? t('quiz.mobileFocusLock')
                : quiz.antiCheat?.requireFullscreen !== false
                ? t('quiz.legendFullscreenOn')
                : t('quiz.legendWindowOn')}
            </div>
            <div>{quiz.antiCheat?.blockCopyPaste !== false ? t('quiz.legendCopyBlocked') : t('quiz.legendCopyAllowed')}</div>
          </div>
        </aside>

        {q && (
          <main className="tq-question-card">
            <div className="tq-q-header">
              <span className="tq-pill">
                {q.type === 'mcq' ? t('quiz.typeMcq') : q.type === 'true_false' ? t('quiz.typeTrueFalse') : t('quiz.typeShort')}
              </span>
              <span className="tq-q-pts">
                {q.points} {q.points !== 1 ? t('quiz.pointsUnitPlural') : t('quiz.pointsUnit')}
              </span>
            </div>

            <h2 className="tq-q-prompt">{q.prompt}</h2>

            {q.type === 'short' ? (
              <textarea
                className="tq-short-input"
                rows={4}
                placeholder={t('quiz.shortPlaceholder')}
                value={currentAnswer.textAnswer || ''}
                onChange={(e) => updateAnswer(q._id, { textAnswer: e.target.value, selectedIndex: null })}
                onPaste={(e) => {
                  if (quiz.antiCheat?.blockCopyPaste !== false) {
                    e.preventDefault();
                    recordViolation('paste_attempt', 'Paste blocked in short answer field');
                  }
                }}
              />
            ) : (
              <div className="tq-options">
                {(q.options || []).map((opt, optIdx) => {
                  const selected = currentAnswer.selectedIndex === optIdx;
                  return (
                    <button
                      key={`${q._id}-${optIdx}`}
                      type="button"
                      className={`tq-option ${selected ? 'selected' : ''}`}
                      onClick={() => updateAnswer(q._id, { selectedIndex: optIdx, textAnswer: '' })}
                    >
                      <span className="tq-option-letter">{String.fromCharCode(65 + optIdx)}</span>
                      <span className="tq-option-text">{opt}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="tq-q-footer">
              <button
                type="button"
                className="tq-btn tq-btn--ghost"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              >
                {t('quiz.prevQuestion')}
              </button>
              {currentIdx < questions.length - 1 ? (
                <button
                  type="button"
                  className="tq-btn tq-btn--primary"
                  onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                >
                  {t('quiz.nextQuestion')}
                </button>
              ) : (
                <button
                  type="button"
                  className="tq-btn tq-btn--primary"
                  onClick={() => setConfirmSubmitOpen(true)}
                  disabled={submitting}
                >
                  {t('quiz.reviewSubmit')}
                </button>
              )}
            </div>
          </main>
        )}
      </div>
    </div>
  );
};

export default TakeQuiz;
