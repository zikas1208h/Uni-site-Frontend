import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { notificationAPI, API_URL, getAccessToken, refreshAccessToken } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import Icon from './Icon';
import './NotificationBell.css';

const TYPE_ICON = {
  assignment: <Icon name="assignments" size={16} />,
  material: <Icon name="materials" size={16} />,
  grade: <Icon name="doctor" size={16} />,
  announcement: <Icon name="bell" size={16} />,
  quiz: <Icon name="clock" size={16} />,
  exam: <Icon name="schedule" size={16} />,
};

const NotificationBell = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(false);
  const [liveConnected, setLiveConnected] = useState(false);
  const [toast, setToast] = useState(null);

  const ref = useRef(null);
  const timerRef = useRef(null);
  const toastTimerRef = useRef(null);
  const lastFetchRef = useRef(0);
  const backoffRef = useRef(1);
  const stoppedRef = useRef(false);
  const streamLiveRef = useRef(false);

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const showToast = useCallback((notif) => {
    if (!notif) return;
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(notif);
    toastTimerRef.current = setTimeout(() => setToast(null), 6500);
  }, []);

  useEffect(() => () => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
  }, []);

  const fetchCount = useCallback(async () => {
    if (stoppedRef.current) return;
    try {
      const r = await notificationAPI.getUnreadCount();
      setUnread(r.data.count || 0);
      lastFetchRef.current = Date.now();
      backoffRef.current = 1;
    } catch (err) {
      const status = err?.response?.status;
      if (status === 401) {
        stoppedRef.current = true;
      } else if (status === 429 || status === 503) {
        backoffRef.current = Math.min(5, backoffRef.current * 2);
      }
    }
  }, []);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const r = await notificationAPI.getAll();
      setNotifications(r.data.notifications || []);
      setUnread(r.data.unreadCount || 0);
      lastFetchRef.current = Date.now();
    } catch {}
    finally { setLoading(false); }
  }, []);

  const handleSseEvent = useCallback((eventName, rawData) => {
    if (!rawData) return;
    let payload = null;
    try {
      payload = JSON.parse(rawData);
    } catch {
      return;
    }

    if (eventName === 'init') {
      if (typeof payload.unreadCount === 'number') {
        setUnread(payload.unreadCount);
      }
      return;
    }

    if (eventName === 'notification' && payload._id) {
      setNotifications((prev) => {
        if (prev.some((n) => n._id === payload._id)) return prev;
        return [payload, ...prev].slice(0, 50);
      });
      if (!payload.isRead) {
        setUnread((prev) => prev + 1);
      }
      showToast(payload);
      return;
    }

    if (eventName === 'sync') {
      if (payload.action === 'read_all') {
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
        setUnread(0);
      } else if (payload.action === 'read' && payload.id) {
        setNotifications((prev) => {
          const target = prev.find((n) => n._id === payload.id);
          if (target && !target.isRead) {
            setUnread((u) => Math.max(0, u - 1));
          }
          return prev.map((n) => (n._id === payload.id ? { ...n, isRead: true } : n));
        });
      } else if (payload.action === 'delete' && payload.id) {
        setNotifications((prev) => {
          const target = prev.find((n) => n._id === payload.id);
          if (target && !target.isRead) {
            setUnread((u) => Math.max(0, u - 1));
          }
          return prev.filter((n) => n._id !== payload.id);
        });
      }
    }
  }, [showToast]);

  // Real-time simultaneous SSE stream via fetch() (Bearer token header — never query string)
  useEffect(() => {
    if (!user) return;
    const token = getAccessToken();
    if (!token || typeof fetch !== 'function' || typeof ReadableStream === 'undefined') return;

    let cancelled = false;
    let controller = null;
    let retryTimer = null;
    let retryDelayMs = 2000;
    let refreshedOnce = false;

    const connect = async () => {
      if (cancelled) return;
      const currentToken = getAccessToken();
      if (!currentToken) return;

      controller = new AbortController();
      try {
        const res = await fetch(`${API_URL}/api/notifications/stream`, {
          method: 'GET',
          credentials: 'include',
          headers: {
            Authorization: `Bearer ${currentToken}`,
            Accept: 'text/event-stream',
          },
          signal: controller.signal,
        });

        if (res.status === 204 || res.headers.get('x-realtime-mode') === 'polling') {
          cancelled = true;
          streamLiveRef.current = false;
          setLiveConnected(false);
          return;
        }

        if (res.status === 401) {
          if (!refreshedOnce && typeof refreshAccessToken === 'function') {
            refreshedOnce = true;
            const nextToken = await refreshAccessToken().catch(() => null);
            if (nextToken && !cancelled) {
              retryTimer = setTimeout(connect, 150);
              return;
            }
          }
          stoppedRef.current = true;
          streamLiveRef.current = false;
          setLiveConnected(false);
          return;
        }
        refreshedOnce = false;
        if (!res.ok || !res.body) {
          throw new Error(`SSE status ${res.status}`);
        }

        streamLiveRef.current = true;
        setLiveConnected(true);
        retryDelayMs = 2000;

        const reader = res.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';

        while (!cancelled) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          let sepIdx = buffer.search(/\r?\n\r?\n/);
          while (sepIdx !== -1) {
            const rawBlock = buffer.slice(0, sepIdx);
            const matchLen = buffer.slice(sepIdx).startsWith('\r\n\r\n') ? 4 : 2;
            buffer = buffer.slice(sepIdx + matchLen);

            if (rawBlock.trim() && !rawBlock.startsWith(':')) {
              let evtName = 'message';
              const dataLines = [];
              for (const line of rawBlock.split(/\r?\n/)) {
                if (line.startsWith('event:')) {
                  evtName = line.slice(6).trim();
                } else if (line.startsWith('data:')) {
                  dataLines.push(line.slice(5).trim());
                }
              }
              if (dataLines.length > 0) {
                handleSseEvent(evtName, dataLines.join('\n'));
              }
            }
            sepIdx = buffer.search(/\r?\n\r?\n/);
          }
        }
      } catch (err) {
        if (err?.name === 'AbortError' || cancelled) return;
      } finally {
        streamLiveRef.current = false;
        if (!cancelled) {
          setLiveConnected(false);
          retryDelayMs = Math.min(30_000, retryDelayMs * 1.5);
          retryTimer = setTimeout(connect, Math.round(retryDelayMs));
        }
      }
    };

    connect();

    return () => {
      cancelled = true;
      streamLiveRef.current = false;
      setLiveConnected(false);
      if (retryTimer) clearTimeout(retryTimer);
      if (controller) controller.abort();
    };
  }, [user, handleSseEvent]);

  // Fallback visibility-aware polling ONLY when SSE is disconnected
  useEffect(() => {
    if (!user) return;
    stoppedRef.current = false;
    backoffRef.current = 1;

    let cancelled = false;
    const clearScheduled = () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };

    const scheduleNext = () => {
      clearScheduled();
      if (cancelled || stoppedRef.current || document.visibilityState !== 'visible') return;
      const baseMs = (60_000 + Math.floor(Math.random() * 45_000)) * backoffRef.current;
      const delayMs = Math.min(5 * 60_000, baseMs);
      timerRef.current = setTimeout(async () => {
        if (cancelled || stoppedRef.current) return;
        if (document.visibilityState === 'visible' && !streamLiveRef.current) {
          await fetchCount();
        }
        scheduleNext();
      }, delayMs);
    };

    if (document.visibilityState === 'visible') {
      fetchCount().finally(scheduleNext);
    }

    const onVisibilityChange = () => {
      if (document.visibilityState !== 'visible') {
        clearScheduled();
        return;
      }
      const elapsed = Date.now() - lastFetchRef.current;
      if (elapsed > 45_000 && !streamLiveRef.current) {
        clearScheduled();
        const wakeDelay = 1500 + Math.floor(Math.random() * 2500);
        timerRef.current = setTimeout(async () => {
          if (cancelled || stoppedRef.current) return;
          await fetchCount();
          scheduleNext();
        }, wakeDelay);
      } else {
        scheduleNext();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      cancelled = true;
      clearScheduled();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [user, fetchCount]);

  const handleOpen = () => {
    setOpen(o => {
      if (!o) fetchAll();
      return !o;
    });
  };

  const markRead = async (id) => {
    try {
      await notificationAPI.markRead(id);
      setNotifications(p => p.map(n => n._id === id ? { ...n, isRead: true } : n));
      setUnread(p => Math.max(0, p - 1));
    } catch {}
  };

  const markAll = async () => {
    try {
      await notificationAPI.markAllRead();
      setNotifications(p => p.map(n => ({ ...n, isRead: true })));
      setUnread(0);
    } catch {}
  };

  const deleteOne = async (id) => {
    try {
      await notificationAPI.delete(id);
      const wasUnread = notifications.find(n => n._id === id && !n.isRead);
      setNotifications(p => p.filter(n => n._id !== id));
      if (wasUnread) setUnread(p => Math.max(0, p - 1));
    } catch {}
  };

  const handleItemNavigate = (n) => {
    if (!n.isRead) markRead(n._id);
    if (n.type === 'quiz' && n.quiz) {
      setOpen(false);
      navigate('/assignments?tab=quizzes');
    } else if (n.type === 'assignment') {
      setOpen(false);
      navigate('/assignments');
    } else if (n.type === 'grade') {
      setOpen(false);
      navigate('/grades');
    } else if (n.type === 'material') {
      setOpen(false);
      navigate('/materials');
    }
  };

  const formatTime = (ts) => {
    const diff = Date.now() - new Date(ts).getTime();
    if (diff < 60000) return t('notif.justNow');
    if (diff < 3600000) return t('notif.minsAgo', { count: Math.floor(diff / 60000) });
    if (diff < 86400000) return t('notif.hoursAgo', { count: Math.floor(diff / 3600000) });
    return t('notif.daysAgo', { count: Math.floor(diff / 86400000) });
  };

  if (!user) return null;

  return (
    <div className="nb-wrap" ref={ref}>
      <button className="nb-bell" onClick={handleOpen} title={t('notif.title')} aria-label={t('notif.title')}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unread > 0 && (
          <span className="nb-badge">{unread > 99 ? '99+' : unread}</span>
        )}
      </button>

      {toast && (
        <div
          className="nb-toast"
          role="status"
          onClick={() => {
            const current = toast;
            setToast(null);
            handleItemNavigate(current);
          }}
        >
          <span className="nb-toast-icon">{TYPE_ICON[toast.type] || <Icon name="bell" size={16} />}</span>
          <div className="nb-toast-body">
            <div className="nb-toast-title">{toast.title}</div>
            <div className="nb-toast-msg">{toast.message}</div>
          </div>
          <button
            type="button"
            className="nb-toast-close"
            onClick={(e) => { e.stopPropagation(); setToast(null); }}
            aria-label={t('notif.close')}
          >
            ✕
          </button>
        </div>
      )}

      {open && (
        <div className="nb-dropdown">
          <div className="nb-header">
            <div className="nb-header-left">
              <span className="nb-header-title">{t('notif.title')}</span>
              <span className={`nb-live-pill ${liveConnected ? 'on' : ''}`} title={liveConnected ? t('notif.liveTitle') : t('notif.syncTitle')}>
                <span className="nb-live-dot" />
                {liveConnected ? t('notif.live') : t('notif.sync')}
              </span>
            </div>
            {unread > 0 && (
              <button className="nb-mark-all" onClick={markAll}>{t('notif.markAll')}</button>
            )}
          </div>

          {loading ? (
            <div className="nb-loading">
              <div className="nb-spinner" />
              <span>{t('notif.loading')}</span>
            </div>
          ) : notifications.length === 0 ? (
            <div className="nb-empty">
              <span aria-hidden="true">✓</span>
              <p>{t('notif.caughtUp')}</p>
            </div>
          ) : (
            <div className="nb-list">
              {notifications.map(n => (
                <div
                  key={n._id}
                  className={`nb-item ${n.isRead ? '' : 'unread'}`}
                >
                  <div className="nb-item-icon">
                    {TYPE_ICON[n.type] || <Icon name="bell" size={16} />}
                  </div>
                  <div className="nb-item-body" onClick={() => handleItemNavigate(n)}>
                    <p className="nb-item-title">{n.title}</p>
                    <p className="nb-item-msg">{n.message}</p>
                    {n.course && (
                      <span className="nb-course-chip">{n.course.courseCode}</span>
                    )}
                    <span className="nb-time">{formatTime(n.createdAt)}</span>
                  </div>
                  <button className="nb-del" onClick={() => deleteOne(n._id)} title={t('notif.dismiss')} aria-label={t('notif.dismiss')}>✕</button>
                  {!n.isRead && <div className="nb-dot" />}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
