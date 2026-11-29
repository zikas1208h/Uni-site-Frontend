import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth, isSuperAdmin, isDoctor, isAssistant, isAnyAdmin } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import NotificationBell from './NotificationBell';
import LanguageSwitcher from './LanguageSwitcher';
import Icon from './Icon';
import './Navbar.css';

const ROLE_BADGE = {
  superadmin: { key: 'nav.roleSuperadmin', tier: 'solid' },
  admin:      { key: 'nav.roleSuperadmin', tier: 'solid' },
  doctor:     { key: 'nav.roleDoctor',     tier: 'soft' },
  assistant:  { key: 'nav.roleAssistant',  tier: 'outline' },
};

const NAV_CONFIG = {
  student: {
    primary: [
      { to: '/dashboard',   label: 'Dashboard',   icon: <Icon name="home" size={16} />,        k: 'dashboard'   },
      { to: '/courses',     label: 'Courses',     icon: <Icon name="courses" size={16} />,     k: 'courses'     },
      { to: '/assignments', label: 'Assignments', icon: <Icon name="assignments" size={16} />, k: 'assignments' },
      { to: '/schedule',    label: 'Schedule',    icon: <Icon name="schedule" size={16} />,    k: 'schedule'    },
      { to: '/materials',   label: 'Materials',   icon: <Icon name="materials" size={16} />,   k: 'materials'   },
      { to: '/grades',      label: 'Grades',      icon: <Icon name="grades" size={16} />,      k: 'grades'      },
    ],
    secondary: [],
  },
  superadmin: {
    primary: [
      { to: '/admin/dashboard',      label: 'Dashboard', icon: <Icon name="home" size={16} />,      k: 'dashboard'    },
      { to: '/admin/view-students',  label: 'Students',  icon: <Icon name="students" size={16} />,  k: 'students'     },
      { to: '/admin/manage-grades',  label: 'Grades',    icon: <Icon name="grades" size={16} />,    k: 'manageGrades' },
      { to: '/admin/view-materials', label: 'Materials', icon: <Icon name="materials" size={16} />, k: 'viewMaterials'},
      { to: '/admin/schedule',       label: 'Schedule',  icon: <Icon name="schedule" size={16} />,  k: 'schedule'     },
    ],
    secondary: [
      { to: '/admin/assignments',      label: 'Assignments',          icon: <Icon name="assignments" size={16} />,  k: 'assignments'         },
      { to: '/admin/schedule-config',  label: 'Schedule Config',      icon: <Icon name="settings" size={16} />,     k: 'scheduleConfig'      },
      { to: '/admin/create-course',    label: 'Create Course',        icon: <Icon name="add" size={16} />,          k: 'createCourse'        },
      { to: '/admin/upload-material',  label: 'Upload Material',      icon: <Icon name="upload" size={16} />,       k: 'uploadMaterial'      },
      { to: '/admin/grade-statistics', label: 'Grade Statistics',     icon: <Icon name="stats" size={16} />,        k: 'gradeStatistics'     },
      { to: '/admin/registration',     label: 'Registration Periods', icon: <Icon name="registration" size={16} />, k: 'registrationPeriods' },
      { to: '/admin/import-pdf',       label: 'Import PDF',           icon: <Icon name="pdf" size={16} />,          k: 'importPDF'           },
      { to: '/admin/export',           label: 'Export Center',        icon: <Icon name="download" size={16} />,     k: 'exportData'          },
      { to: '/admin/audit-logs',       label: 'Audit Logs',           icon: <Icon name="staff" size={16} />,        k: 'auditLogs'           },
      { to: '/admin/staff',            label: 'Manage Staff',         icon: <Icon name="staff" size={16} />,        k: 'manageStaff', highlight: true },
    ],
  },
  doctor: {
    primary: [
      { to: '/admin/dashboard',      label: 'Dashboard', icon: <Icon name="home" size={16} />,      k: 'dashboard'    },
      { to: '/admin/view-students',  label: 'Students',  icon: <Icon name="students" size={16} />,  k: 'students'     },
      { to: '/admin/manage-grades',  label: 'Grades',    icon: <Icon name="grades" size={16} />,    k: 'manageGrades' },
      { to: '/admin/view-materials', label: 'Materials', icon: <Icon name="materials" size={16} />, k: 'viewMaterials'},
      { to: '/admin/schedule',       label: 'Schedule',  icon: <Icon name="schedule" size={16} />,  k: 'schedule'     },
    ],
    secondary: [
      { to: '/admin/assignments',      label: 'Assignments',      icon: <Icon name="assignments" size={16} />, k: 'assignments'     },
      { to: '/admin/grade-statistics', label: 'Grade Statistics', icon: <Icon name="stats" size={16} />,       k: 'gradeStatistics' },
      { to: '/admin/upload-material',  label: 'Upload Material',  icon: <Icon name="upload" size={16} />,      k: 'uploadMaterial'  },
      { to: '/admin/export',           label: 'Export Center',    icon: <Icon name="download" size={16} />,    k: 'exportData'      },
    ],
  },
  assistant: {
    primary: [
      { to: '/admin/dashboard',      label: 'Dashboard', icon: <Icon name="home" size={16} />,      k: 'dashboard'    },
      { to: '/admin/view-students',  label: 'Students',  icon: <Icon name="students" size={16} />,  k: 'students'     },
      { to: '/admin/manage-grades',  label: 'Grades',    icon: <Icon name="grades" size={16} />,    k: 'manageGrades' },
      { to: '/admin/view-materials', label: 'Materials', icon: <Icon name="materials" size={16} />, k: 'viewMaterials'},
      { to: '/admin/schedule',       label: 'Schedule',  icon: <Icon name="schedule" size={16} />,  k: 'schedule'     },
    ],
    secondary: [
      { to: '/admin/assignments',      label: 'Assignments',      icon: <Icon name="assignments" size={16} />, k: 'assignments'     },
      { to: '/admin/grade-statistics', label: 'Grade Statistics', icon: <Icon name="stats" size={16} />,       k: 'gradeStatistics' },
      { to: '/admin/upload-material',  label: 'Upload Material',  icon: <Icon name="upload" size={16} />,      k: 'uploadMaterial'  },
      { to: '/admin/export',           label: 'Export Center',    icon: <Icon name="download" size={16} />,    k: 'exportData'      },
    ],
  },
};

const ThemeIcon = ({ darkMode }) => (
  darkMode ? (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="5" />
      <line x1="12" y1="1" x2="12" y2="3" />
      <line x1="12" y1="21" x2="12" y2="23" />
      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
      <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
      <line x1="1" y1="12" x2="3" y2="12" />
      <line x1="21" y1="12" x2="23" y2="12" />
      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
      <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
    </svg>
  ) : (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  )
);

const Navbar = () => {
  const { user, logout } = useAuth();
  const { darkMode, toggleDarkMode } = useTheme();
  const { language, setLanguage, languages, t, isRTL } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();

  const [moreOpen,       setMoreOpen]       = useState(false);
  const [moreTabOpen,    setMoreTabOpen]    = useState(false);
  const [sheetClosing,   setSheetClosing]   = useState(false);
  const [dragY,          setDragY]          = useState(0);
  const [isDockDragging, setIsDockDragging] = useState(false);
  const [dockDragX,      setDockDragX]      = useState(0);
  const [hoverDockIdx,   setHoverDockIdx]   = useState(null);

  const moreDesktopRef        = useRef(null);
  const dockRef               = useRef(null);
  const dockDragRef           = useRef(null);
  const suppressDockClickRef  = useRef(false);
  const suppressClickTimerRef = useRef(null);
  const lastHoverIdxRef       = useRef(null);
  const touchStartYRef        = useRef(null);
  const sheetDragPtrRef       = useRef(null);
  const latestDragYRef        = useRef(0);
  const closeTimerRef         = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (moreDesktopRef.current && !moreDesktopRef.current.contains(e.target)) {
        setMoreOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => () => {
    clearTimeout(closeTimerRef.current);
    clearTimeout(suppressClickTimerRef.current);
  }, []);

  useEffect(() => {
    if (!moreTabOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [moreTabOpen]);

  useEffect(() => {
    clearTimeout(closeTimerRef.current);
    setMoreOpen(false);
    setMoreTabOpen(false);
    setSheetClosing(false);
    latestDragYRef.current = 0;
    setDragY(0);
  }, [location.pathname]);

  const handleLogout = useCallback(() => { logout(); navigate('/login'); }, [logout, navigate]);
  const openMoreTab = useCallback(() => {
    clearTimeout(closeTimerRef.current);
    setSheetClosing(false);
    latestDragYRef.current = 0;
    setDragY(0);
    setMoreTabOpen(true);
  }, []);
  const closeMoreTab = useCallback(() => {
    if (!moreTabOpen || sheetClosing) return;
    setSheetClosing(true);
    clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      setMoreTabOpen(false);
      setSheetClosing(false);
      latestDragYRef.current = 0;
      setDragY(0);
    }, 230);
  }, [moreTabOpen, sheetClosing]);

  if (!user) return null;

  const role     = isSuperAdmin(user) ? 'superadmin' : isDoctor(user) ? 'doctor' : isAssistant(user) ? 'assistant' : 'student';
  const navCfg   = NAV_CONFIG[role] || NAV_CONFIG.student;
  const anyAdmin = isAnyAdmin(user);
  const badge    = ROLE_BADGE[user.role];
  const isActive = (to) => location.pathname === to ||
    (to !== '/dashboard' && to !== '/admin/dashboard' && location.pathname.startsWith(to));

  const mobilePrimary = role === 'student'
    ? navCfg.primary.filter((item) => item.k !== 'materials')
    : navCfg.primary;
  const mobileSecondary = role === 'student'
    ? [navCfg.primary.find((item) => item.k === 'materials'), ...navCfg.secondary].filter(Boolean)
    : navCfg.secondary;
  const totalMobileTabs = mobilePrimary.length + 1;
  const matchedMobileIdx = mobilePrimary.findIndex((item) => isActive(item.to));
  const isSecondaryRouteActive = mobileSecondary.some((item) => isActive(item.to)) ||
    isActive('/profile') ||
    isActive('/help');
  const activeMobileIdx = (moreTabOpen || (isSecondaryRouteActive && matchedMobileIdx === -1))
    ? mobilePrimary.length
    : (matchedMobileIdx >= 0 ? matchedMobileIdx : 0);

  const handleDockPointerDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const dockEl = dockRef.current;
    if (!dockEl) return;
    const rect = dockEl.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    dockDragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      pointerId: e.pointerId,
      rect,
      dragging: false,
      verticalTriggered: false,
    };
  };

  const handleDockPointerMove = (e) => {
    const st = dockDragRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;

    if (!st.dragging && !st.verticalTriggered && Math.abs(dy) > 36 && dy < 0 && Math.abs(dy) > Math.abs(dx) * 1.3) {
      st.verticalTriggered = true;
      suppressDockClickRef.current = true;
      clearTimeout(suppressClickTimerRef.current);
      suppressClickTimerRef.current = setTimeout(() => { suppressDockClickRef.current = false; }, 120);
      openMoreTab();
      return;
    }

    if (!st.dragging && Math.abs(dx) > 6 && Math.abs(dx) >= Math.abs(dy)) {
      st.dragging = true;
      setIsDockDragging(true);
      try {
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } catch {}
    }

    if (st.dragging) {
      const innerPad = 6;
      const trackW = Math.max(1, st.rect.width - innerPad * 2);
      const slotW = trackW / totalMobileTabs;
      const rawX = e.clientX - st.rect.left - innerPad - slotW / 2;
      const clampedX = Math.max(0, Math.min(trackW - slotW, rawX));
      const rawIdx = Math.max(0, Math.min(totalMobileTabs - 1, Math.floor(((clampedX + slotW / 2) / trackW) * totalMobileTabs)));
      const targetIdx = isRTL ? (totalMobileTabs - 1 - rawIdx) : rawIdx;
      setDockDragX(clampedX);
      if (lastHoverIdxRef.current !== targetIdx) {
        lastHoverIdxRef.current = targetIdx;
        setHoverDockIdx(targetIdx);
        try {
          if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            navigator.vibrate(6);
          }
        } catch {}
      }
    }
  };

  const finishDockDrag = (e, shouldNavigate) => {
    const st = dockDragRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    dockDragRef.current = null;
    const wasDragging = st.dragging;
    const targetIdx = lastHoverIdxRef.current;
    lastHoverIdxRef.current = null;

    if (wasDragging) {
      suppressDockClickRef.current = true;
      clearTimeout(suppressClickTimerRef.current);
      suppressClickTimerRef.current = setTimeout(() => { suppressDockClickRef.current = false; }, 90);
      try {
        if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {}
      setIsDockDragging(false);
      setHoverDockIdx(null);

      if (shouldNavigate && targetIdx !== null && targetIdx >= 0) {
        if (targetIdx < mobilePrimary.length) {
          if (moreTabOpen) closeMoreTab();
          navigate(mobilePrimary[targetIdx].to);
        } else if (targetIdx === mobilePrimary.length) {
          if (moreTabOpen) closeMoreTab();
          else openMoreTab();
        }
      }
    }
  };

  const handleSheetTouchStart = (e) => {
    touchStartYRef.current = e.currentTarget.scrollTop <= 2 ? e.touches[0].clientY : null;
  };
  const handleSheetTouchMove = (e) => {
    if (touchStartYRef.current === null) return;
    const dy = e.touches[0].clientY - touchStartYRef.current;
    if (dy > 0) {
      const nextY = Math.min(dy * 0.85, 220);
      latestDragYRef.current = nextY;
      setDragY(nextY);
    }
  };
  const handleSheetTouchEnd = () => {
    if (touchStartYRef.current === null) return;
    touchStartYRef.current = null;
    if (latestDragYRef.current > 72) {
      closeMoreTab();
    } else {
      latestDragYRef.current = 0;
      setDragY(0);
    }
  };

  const handleHandlePointerDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    sheetDragPtrRef.current = { startY: e.clientY, pointerId: e.pointerId };
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {}
  };
  const handleHandlePointerMove = (e) => {
    const st = sheetDragPtrRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    const dy = e.clientY - st.startY;
    if (dy > 0) {
      const nextY = Math.min(dy * 0.85, 220);
      latestDragYRef.current = nextY;
      setDragY(nextY);
    }
  };
  const handleHandlePointerUp = (e) => {
    const st = sheetDragPtrRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    sheetDragPtrRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {}
    if (latestDragYRef.current > 72) {
      closeMoreTab();
    } else {
      latestDragYRef.current = 0;
      setDragY(0);
    }
  };

  return (
    <>
      <nav className="navbar">
        <div className="navbar-container">
          <Link to={anyAdmin ? '/admin/dashboard' : '/dashboard'} className="navbar-logo">
            <img src="/logo.jpg" alt="HNU" className="navbar-logo-img" />
            <span>HNU</span>
          </Link>

          <div className="navbar-links">
            {navCfg.primary.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                data-tour={`nav-${item.k}`}
                className={`nav-link ${isActive(item.to) ? 'active' : ''}`}
              >
                <span className="nav-link-icon">{item.icon}</span>
                <span className="nav-link-label">{t(`nav.${item.k}`) || item.label}</span>
              </Link>
            ))}
            {navCfg.secondary.length > 0 && (
              <div className="more-dropdown" ref={moreDesktopRef}>
                <button
                  type="button"
                  data-tour="nav-more"
                  className={`nav-link more-trigger ${navCfg.secondary.some((s) => isActive(s.to)) ? 'active' : ''}`}
                  onClick={() => setMoreOpen((o) => !o)}
                >
                  <span className="nav-link-icon">⋯</span>
                  <span className="nav-link-label">{t('nav.more') || 'More'}</span>
                  <span className={`more-arrow ${moreOpen ? 'open' : ''}`}>▾</span>
                </button>
                {moreOpen && (
                  <div className="more-menu">
                    {navCfg.secondary.map((item) => (
                      <Link
                        key={item.to}
                        to={item.to}
                        className={`more-item ${item.highlight ? 'more-item--highlight' : ''} ${isActive(item.to) ? 'more-item--active' : ''}`}
                        onClick={() => setMoreOpen(false)}
                      >
                        <span>{item.icon}</span>
                        <span>{t(`nav.${item.k}`) || item.label}</span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="navbar-right">
            <button
              type="button"
              className="btn-tour-help"
              title={t('nav.launchTour')}
              aria-label={t('nav.launchTour')}
              onClick={() => { if (window.__startTour) window.__startTour(); }}
            >
              ?
            </button>
            <button
              type="button"
              className="btn-theme-toggle"
              onClick={toggleDarkMode}
              title={darkMode ? (t('nav.lightMode') || 'Light Mode') : (t('nav.darkMode') || 'Dark Mode')}
              aria-label={darkMode ? (t('nav.lightMode') || 'Light Mode') : (t('nav.darkMode') || 'Dark Mode')}
            >
              <ThemeIcon darkMode={darkMode} />
            </button>
            <LanguageSwitcher compact />
            <NotificationBell />
            <div className="navbar-profile">
              <div className="navbar-avatar">
                {(user.firstName?.[0] || '?')}{(user.lastName?.[0] || '')}
              </div>
              <div className="navbar-name-wrap">
                {anyAdmin
                  ? <span className="navbar-name">{user.firstName} {user.lastName}</span>
                  : <Link to="/profile" className="navbar-name navbar-name--link">{user.firstName} {user.lastName}</Link>
                }
                {badge && (
                  <span className={`role-badge role-badge--${badge.tier}`}>
                    {t(badge.key)}
                  </span>
                )}
              </div>
            </div>
            <button type="button" className="btn-logout" onClick={handleLogout}>
              {t('nav.logout') || 'Logout'}
            </button>
          </div>
        </div>
      </nav>

      {/* Draggable Bottom Liquid Glass dock (mobile) */}
      <div
        ref={dockRef}
        data-tour="mobile-dock"
        className={`bottom-tab-bar ${isDockDragging ? 'is-dragging' : ''}`}
        role="navigation"
        aria-label={t('nav.more') || 'Mobile Navigation'}
        onPointerDown={handleDockPointerDown}
        onPointerMove={handleDockPointerMove}
        onPointerUp={(e) => finishDockDrag(e, true)}
        onPointerCancel={(e) => finishDockDrag(e, false)}
        onClickCapture={(e) => {
          if (suppressDockClickRef.current) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
      >
        <div
          className={`bottom-tab-indicator ${isDockDragging ? 'is-dragging' : ''}`}
          style={{
            '--tab-count': totalMobileTabs,
            '--active-idx': activeMobileIdx,
            ...(isDockDragging ? { transform: `translate3d(${dockDragX}px, 0, 0) scale(1.1, 1.14)` } : {}),
          }}
          aria-hidden="true"
        />
        {mobilePrimary.map((item, idx) => (
          <Link
            key={item.to}
            to={item.to}
            data-tour={`nav-${item.k}`}
            draggable={false}
            className={`bottom-tab ${!moreTabOpen && !isDockDragging && isActive(item.to) ? 'active' : ''} ${isDockDragging && hoverDockIdx === idx ? 'is-drag-hover' : ''}`}
          >
            <span className="bottom-tab-icon">{item.icon}</span>
            <span className="bottom-tab-label">{t(`nav.${item.k}`) || item.label}</span>
          </Link>
        ))}
        <button
          type="button"
          data-tour="nav-more"
          className={`bottom-tab bottom-tab-btn ${!isDockDragging && (moreTabOpen || (isSecondaryRouteActive && matchedMobileIdx === -1)) ? 'active' : ''} ${isDockDragging && hoverDockIdx === mobilePrimary.length ? 'is-drag-hover' : ''}`}
          aria-expanded={moreTabOpen}
          onClick={() => (moreTabOpen ? closeMoreTab() : openMoreTab())}
        >
          <span className="bottom-tab-icon">⋯</span>
          <span className="bottom-tab-label">{t('nav.more') || 'More'}</span>
        </button>
      </div>

      {moreTabOpen && (
        <>
          <div className={`mob-overlay ${sheetClosing ? 'is-closing' : ''}`} onClick={closeMoreTab} />
          <div
            className={`mob-popup ${sheetClosing ? 'is-closing' : ''}`}
            style={dragY > 0 ? { transform: `translate3d(0, ${dragY}px, 0)`, transition: 'none' } : undefined}
            onTouchStart={handleSheetTouchStart}
            onTouchMove={handleSheetTouchMove}
            onTouchEnd={handleSheetTouchEnd}
          >
            <div
              className="mob-sheet-handle-zone"
              aria-hidden="true"
              onPointerDown={handleHandlePointerDown}
              onPointerMove={handleHandlePointerMove}
              onPointerUp={handleHandlePointerUp}
              onPointerCancel={handleHandlePointerUp}
            >
              <div className="mob-sheet-handle" />
            </div>
            {mobileSecondary.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`mob-item ${item.highlight ? 'mob-item--hl' : ''} ${isActive(item.to) ? 'mob-item--active' : ''}`}
                onClick={closeMoreTab}
              >
                <span className="mob-icon">{item.icon}</span>
                <span>{t(`nav.${item.k}`) || item.label}</span>
              </Link>
            ))}

            {mobileSecondary.length > 0 && <div className="mob-divider" />}

            {!anyAdmin && (
              <Link to="/profile" className="mob-item" onClick={closeMoreTab}>
                <span className="mob-icon"><Icon name="profile" size={16} /></span>
                <span>{t('nav.profile') || 'Profile'}</span>
              </Link>
            )}

            <Link to="/help" className="mob-item" onClick={closeMoreTab}>
              <span className="mob-icon">?</span>
              <span>{t('nav.helpGuide')}</span>
            </Link>

            <button type="button" className="mob-item" onClick={() => { toggleDarkMode(); closeMoreTab(); }}>
              <span className="mob-icon"><ThemeIcon darkMode={darkMode} /></span>
              <span>{darkMode ? (t('nav.lightMode') || 'Light Mode') : (t('nav.darkMode') || 'Dark Mode')}</span>
            </button>

            <div className="mob-lang-section">
              <span className="mob-lang-label">{t('nav.language') || 'Language'}</span>
              <div className="mob-lang-chips">
                {(languages || []).map((lang) => (
                  <button
                    key={lang.code}
                    type="button"
                    className={`mob-lang-chip ${language === lang.code ? 'is-active' : ''}`}
                    onClick={async () => {
                      await setLanguage(lang.code);
                      closeMoreTab();
                    }}
                  >
                    {lang.short} · {lang.nativeName}
                  </button>
                ))}
              </div>
            </div>

            <button type="button" className="mob-item mob-item--logout" onClick={handleLogout}>
              <span className="mob-icon"><Icon name="logout" size={16} /></span>
              <span>{t('nav.logout') || 'Logout'}</span>
            </button>
          </div>
        </>
      )}
    </>
  );
};

export default Navbar;
