import React, { useState } from 'react';
import { useAuth, isSuperAdmin, isDoctor, isAssistant } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import './Help.css';

const FEATURES_CONFIG = {
  student: [
    { icon: '🏠', titleKey: 'help.fStuDashTitle', descKey: 'help.fStuDashDesc', detailsKey: 'help.details.stuDash' },
    { icon: '📚', titleKey: 'help.fStuCoursesTitle', descKey: 'help.fStuCoursesDesc', detailsKey: 'help.details.stuCourses' },
    { icon: '📝', titleKey: 'help.fStuAssignTitle', descKey: 'help.fStuAssignDesc', detailsKey: 'help.details.stuAssign' },
    { icon: '⏱️', titleKey: 'help.fStuQuizTitle', descKey: 'help.fStuQuizDesc', detailsKey: 'help.details.stuQuiz' },
    { icon: '🔔', titleKey: 'help.fStuNotifTitle', descKey: 'help.fStuNotifDesc', detailsKey: 'help.details.stuNotif' },
    { icon: '📅', titleKey: 'help.fStuSchedTitle', descKey: 'help.fStuSchedDesc', detailsKey: 'help.details.stuSched' },
    { icon: '📄', titleKey: 'help.fStuMatTitle', descKey: 'help.fStuMatDesc', detailsKey: 'help.details.stuMat' },
    { icon: '📊', titleKey: 'help.fStuGradesTitle', descKey: 'help.fStuGradesDesc', detailsKey: 'help.details.stuGrades' },
    { icon: '👤', titleKey: 'help.fStuProfTitle', descKey: 'help.fStuProfDesc', detailsKey: 'help.details.stuProf' },
  ],

  superadmin: [
    { icon: '👑', titleKey: 'help.fSaDashTitle', descKey: 'help.fSaDashDesc', detailsKey: 'help.details.saDash' },
    { icon: '👨‍🎓', titleKey: 'help.fSaStudentsTitle', descKey: 'help.fSaStudentsDesc', detailsKey: 'help.details.saStudents' },
    { icon: '📝', titleKey: 'help.fSaGradesTitle', descKey: 'help.fSaGradesDesc', detailsKey: 'help.details.saGrades' },
    { icon: '🛡️', titleKey: 'help.fSaQuizTitle', descKey: 'help.fSaQuizDesc', detailsKey: 'help.details.staffQuiz' },
    { icon: '🔔', titleKey: 'help.fStaffNotifTitle', descKey: 'help.fStaffNotifDesc', detailsKey: 'help.details.staffNotif' },
    { icon: '📅', titleKey: 'help.fSaSchedTitle', descKey: 'help.fSaSchedDesc', detailsKey: 'help.details.saSched' },
    { icon: '➕', titleKey: 'help.fSaCourseTitle', descKey: 'help.fSaCourseDesc', detailsKey: 'help.details.saCourse' },
    { icon: '📤', titleKey: 'help.fSaMatTitle', descKey: 'help.fSaMatDesc', detailsKey: 'help.details.saMat' },
    { icon: '📈', titleKey: 'help.fSaStatsTitle', descKey: 'help.fSaStatsDesc', detailsKey: 'help.details.saStats' },
    { icon: '🗓️', titleKey: 'help.fSaRegTitle', descKey: 'help.fSaRegDesc', detailsKey: 'help.details.saReg' },
    { icon: '⚙️', titleKey: 'help.fSaStaffTitle', descKey: 'help.fSaStaffDesc', detailsKey: 'help.details.saStaff' },
    { icon: '📥', titleKey: 'help.fSaImportTitle', descKey: 'help.fSaImportDesc', detailsKey: 'help.details.saImport' },
    { icon: '📤', titleKey: 'help.fSaExportTitle', descKey: 'help.fSaExportDesc', detailsKey: 'help.details.saExport' },
  ],

  doctor: [
    { icon: '🎓', titleKey: 'help.fDocDashTitle', descKey: 'help.fDocDashDesc', detailsKey: 'help.details.docDash' },
    { icon: '👨‍🎓', titleKey: 'help.fDocStudentsTitle', descKey: 'help.fDocStudentsDesc', detailsKey: 'help.details.docStudents' },
    { icon: '📝', titleKey: 'help.fDocGradesTitle', descKey: 'help.fDocGradesDesc', detailsKey: 'help.details.docGrades' },
    { icon: '🛡️', titleKey: 'help.fDocAssignTitle', descKey: 'help.fDocAssignDesc', detailsKey: 'help.details.staffQuiz' },
    { icon: '🔔', titleKey: 'help.fStaffNotifTitle', descKey: 'help.fStaffNotifDesc', detailsKey: 'help.details.staffNotif' },
    { icon: '📚', titleKey: 'help.fDocMatTitle', descKey: 'help.fDocMatDesc', detailsKey: 'help.details.docMat' },
    { icon: '📅', titleKey: 'help.fDocSchedTitle', descKey: 'help.fDocSchedDesc', detailsKey: 'help.details.docSched' },
    { icon: '📈', titleKey: 'help.fDocStatsTitle', descKey: 'help.fDocStatsDesc', detailsKey: 'help.details.docStats' },
    { icon: '📤', titleKey: 'help.fSaExportTitle', descKey: 'help.fSaExportDesc', detailsKey: 'help.details.saExport' },
  ],

  assistant: [
    { icon: '📋', titleKey: 'help.fAsstDashTitle', descKey: 'help.fAsstDashDesc', detailsKey: 'help.details.asstDash' },
    { icon: '👨‍🎓', titleKey: 'help.fAsstStudentsTitle', descKey: 'help.fAsstStudentsDesc', detailsKey: 'help.details.asstStudents' },
    { icon: '📝', titleKey: 'help.fAsstGradesTitle', descKey: 'help.fAsstGradesDesc', detailsKey: 'help.details.asstGrades' },
    { icon: '🛡️', titleKey: 'help.fAsstAssignTitle', descKey: 'help.fAsstAssignDesc', detailsKey: 'help.details.staffQuiz' },
    { icon: '🔔', titleKey: 'help.fStaffNotifTitle', descKey: 'help.fStaffNotifDesc', detailsKey: 'help.details.staffNotif' },
    { icon: '📚', titleKey: 'help.fAsstMatTitle', descKey: 'help.fAsstMatDesc', detailsKey: 'help.details.asstMat' },
    { icon: '📅', titleKey: 'help.fAsstSchedTitle', descKey: 'help.fAsstSchedDesc', detailsKey: 'help.details.asstSched' },
    { icon: '📤', titleKey: 'help.fSaExportTitle', descKey: 'help.fSaExportDesc', detailsKey: 'help.details.saExport' },
  ],
};

const RoleCard = ({ icon, title, desc, details }) => {
  const [open, setOpen] = useState(false);
  return (
    <div
      className={`help-card ${open ? 'help-card--open' : ''}`}
      onClick={() => setOpen((o) => !o)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setOpen((o) => !o);
        }
      }}
      aria-expanded={open}
    >
      <div className="help-card-header">
        <span className="help-card-icon">{icon}</span>
        <div className="help-card-info">
          <h3>{title}</h3>
          <p>{desc}</p>
        </div>
        <span className="help-card-chevron">{open ? '▲' : '▼'}</span>
      </div>
      {open && (
        <ul className="help-card-details">
          {details.map((d, i) => <li key={i}>✓ {d}</li>)}
        </ul>
      )}
    </div>
  );
};

const Help = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const role = isSuperAdmin(user) ? 'superadmin'
    : isDoctor(user) ? 'doctor'
    : isAssistant(user) ? 'assistant'
    : 'student';

  const roleLabel = {
    superadmin: t('help.roleSuperadmin'),
    doctor: t('help.roleDoctor'),
    assistant: t('help.roleAssistant'),
    student: t('help.roleStudent'),
  }[role];
  const roleIcon = { superadmin: '👑', doctor: '🎓', assistant: '📋', student: '🎓' }[role];
  const features = FEATURES_CONFIG[role] || FEATURES_CONFIG.student;

  const handleRestartTour = () => {
    if (typeof window.__startTour === 'function') window.__startTour();
  };

  return (
    <div className="help-page">
      <div className="help-hero">
        <div className="help-hero-inner">
          <span className="help-hero-icon">{roleIcon}</span>
          <h1>{t('help.title')}</h1>
          <p>{t('help.subtitlePrefix')} <strong>{roleLabel}</strong> {t('help.subtitleSuffix')}</p>
          <button type="button" className="help-tour-btn" onClick={handleRestartTour}>
            {t('help.launchTour')}
          </button>
        </div>
      </div>

      <div className="help-content">
        <div className="help-section-title">
          <h2>{t('help.featureGuideTitle')}</h2>
          <p>{t('help.featureGuideSubtitle')}</p>
        </div>

        <div className="help-cards">
          {features.map((f, i) => {
            const raw = t(f.detailsKey, { returnObjects: true });
            const details = Array.isArray(raw) ? raw : [];
            return (
              <RoleCard
                key={i}
                icon={f.icon}
                title={t(f.titleKey)}
                desc={t(f.descKey)}
                details={details}
              />
            );
          })}
        </div>

        <div className="help-tips">
          <h2>{t('help.quickTipsTitle')}</h2>
          <div className="help-tips-grid">
            <div className="help-tip">
              <span>⚡</span>
              <div>
                <strong>{t('help.tipFastTitle')}</strong>
                <p>{t('help.tipFastDesc')}</p>
              </div>
            </div>
            <div className="help-tip">
              <span>📱</span>
              <div>
                <strong>{t('help.tipMobileTitle')}</strong>
                <p>{t('help.tipMobileDesc')}</p>
              </div>
            </div>
            <div className="help-tip">
              <span>◐</span>
              <div>
                <strong>{t('help.tipThemeTitle')}</strong>
                <p>{t('help.tipThemeDesc')}</p>
              </div>
            </div>
            <div className="help-tip">
              <span>🌐</span>
              <div>
                <strong>{t('help.tipLangTitle')}</strong>
                <p>{t('help.tipLangDesc')}</p>
              </div>
            </div>
            <div className="help-tip">
              <span>🛡️</span>
              <div>
                <strong>{t('help.tipAntiCheatTitle')}</strong>
                <p>{t('help.tipAntiCheatDesc')}</p>
              </div>
            </div>
            <div className="help-tip">
              <span>🔔</span>
              <div>
                <strong>{t('help.tipNotifTitle')}</strong>
                <p>{t('help.tipNotifDesc')}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Help;
