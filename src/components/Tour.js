/**
 * HNU Portal — Adaptive GPU-Composited Guided Tour (Portal + SVG Path Mask)
 * Full Bilingual EN (LTR) / AR (RTL), Direct-Ref Scroll/Resize Tracking, Page/Full Modes
 */
import React, { useState, useEffect, useLayoutEffect, useCallback, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth, isSuperAdmin, isDoctor, isAssistant } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import './Tour.css';

const step = (
  selector,
  titleKey,
  descKey,
  navTo = null,
  placement = 'bottom',
  icon = '✦',
  page = 'global',
  optional = false
) => ({ selector, titleKey, descKey, navTo, placement, icon, page, optional });

const SHARED_TOOLBAR_STEPS = [
  step('.btn-theme-toggle', 'tour.themeTitle', 'tour.themeDesc', null, 'bottom', '◐', 'global'),
  step('.lang-switch', 'tour.langTitle', 'tour.langDesc', null, 'bottom', '🌐', 'global'),
  step('.nb-wrap', 'tour.notifTitle', 'tour.notifDesc', null, 'bottom', '🔔', 'global'),
  step('.btn-tour-help', 'tour.replayTitle', 'tour.replayDesc', null, 'bottom', '?', 'global'),
];

const ROLE_STEPS = {
  student: [
    step(null, 'tour.stuWelcomeTitle', 'tour.stuWelcomeDesc', '/dashboard', 'center', '👋', 'global'),
    step('.navbar-logo', 'tour.homeTitle', 'tour.homeDesc', null, 'bottom', '🏠', 'global'),
    step('.bottom-tab-bar', 'tour.mobileDockTitle', 'tour.mobileDockDesc', null, 'top', '✦', 'global', true),
    step('[data-tour="nav-courses"]', 'tour.stuCoursesNavTitle', 'tour.stuCoursesNavDesc', null, 'bottom', '📚', 'global'),
    step('[data-tour="nav-assignments"]', 'tour.stuAssignNavTitle', 'tour.stuAssignNavDesc', null, 'bottom', '📝', 'global'),
    step('[data-tour="nav-schedule"]', 'tour.stuSchedNavTitle', 'tour.stuSchedNavDesc', null, 'bottom', '📅', 'global'),
    step('[data-tour="nav-materials"], .bottom-tab-bar [data-tour="nav-more"]', 'tour.stuMatNavTitle', 'tour.stuMatNavDesc', null, 'bottom', '📄', 'global'),
    step('[data-tour="nav-grades"]', 'tour.stuGradesNavTitle', 'tour.stuGradesNavDesc', null, 'bottom', '📊', 'global'),
    ...SHARED_TOOLBAR_STEPS,
    step('.navbar-profile, .bottom-tab-bar [data-tour="nav-more"]', 'tour.stuProfileTitle', 'tour.stuProfileDesc', null, 'bottom', '👤', 'global'),

    // /dashboard
    step('.stats-grid', 'tour.stuStatsTitle', 'tour.stuStatsDesc', '/dashboard', 'bottom', '📊', '/dashboard'),
    step('.gpa-card', 'tour.stuGpaTitle', 'tour.stuGpaDesc', null, 'right', '🎯', '/dashboard'),
    step('.credit-eligibility-card', 'tour.stuCreditsTitle', 'tour.stuCreditsDesc', null, 'left', '📋', '/dashboard', true),
    step('.dashboard-sections .section:nth-of-type(1)', 'tour.stuRecentMatTitle', 'tour.stuRecentMatDesc', null, 'top', '📚', '/dashboard', true),
    step('.dashboard-sections .section:nth-of-type(2)', 'tour.stuCurrentCoursesTitle', 'tour.stuCurrentCoursesDesc', null, 'top', '📖', '/dashboard', true),
    step('.dashboard-sections .section:nth-of-type(3)', 'tour.stuRecentGradesTitle', 'tour.stuRecentGradesDesc', null, 'top', '🎓', '/dashboard', true),

    // /courses
    step('.courses-page > h1, .courses-page', 'tour.stuCoursesPageTitle', 'tour.stuCoursesPageDesc', '/courses', 'bottom', '📚', '/courses'),
    step('.course-item, .courses-list', 'tour.stuCourseCardTitle', 'tour.stuCourseCardDesc', null, 'top', '📖', '/courses'),

    // /assignments
    step('.asgn-header, .assignments-page', 'tour.stuAssignPageTitle', 'tour.stuAssignPageDesc', '/assignments', 'bottom', '📝', '/assignments'),
    step('.assignments-page .grade-mode-toggle, .grade-mode-toggle', 'tour.stuAssignTabsTitle', 'tour.stuAssignTabsDesc', null, 'bottom', '🔁', '/assignments'),
    step('.asgn-filters', 'tour.stuAssignFiltersTitle', 'tour.stuAssignFiltersDesc', null, 'bottom', '🔍', '/assignments'),
    step('.asgn-card, .asgn-list, .asgn-empty', 'tour.stuAssignCardTitle', 'tour.stuAssignCardDesc', null, 'top', '📋', '/assignments'),
    step('.asgn-quiz-section, .assignments-page .grade-mode-toggle', 'tour.stuQuizTitle', 'tour.stuQuizDesc', '/assignments?tab=quizzes', 'bottom', '⏱️', '/assignments'),

    // /schedule
    step('.sched-header, .sched-page', 'tour.stuSchedPageTitle', 'tour.stuSchedPageDesc', '/schedule', 'bottom', '📅', '/schedule'),
    step('.sched-summary', 'tour.stuSchedSummaryTitle', 'tour.stuSchedSummaryDesc', null, 'bottom', '🏷️', '/schedule', true),
    step('.sched-slot, .sched-week, .sched-empty', 'tour.stuSchedSlotTitle', 'tour.stuSchedSlotDesc', null, 'top', '🗓️', '/schedule'),

    // /materials
    step('.vm-header, .view-materials', 'tour.stuMatPageTitle', 'tour.stuMatPageDesc', '/materials', 'bottom', '📄', '/materials'),
    step('.vm-filters', 'tour.stuMatFiltersTitle', 'tour.stuMatFiltersDesc', null, 'bottom', '🔍', '/materials'),
    step('.vm-course-group, .vm-groups, .vm-empty', 'tour.stuMatGroupsTitle', 'tour.stuMatGroupsDesc', null, 'top', '📁', '/materials'),

    // /grades
    step('.grades-header, .gpa-display', 'tour.stuGradesPageTitle', 'tour.stuGradesPageDesc', '/grades', 'bottom', '📊', '/grades'),
    step('.grades-page .grade-mode-toggle, .grade-mode-toggle', 'tour.stuGradesModeTitle', 'tour.stuGradesModeDesc', null, 'bottom', '🎓', '/grades'),
    step('.semesters-container, .grades-table-container, .empty-message', 'tour.stuGradesTableTitle', 'tour.stuGradesTableDesc', null, 'top', '📑', '/grades'),

    // /profile
    step('.profile-avatar-section', 'tour.stuProfAvatarTitle', 'tour.stuProfAvatarDesc', '/profile', 'bottom', '🪪', '/profile'),
    step('.profile-info-grid', 'tour.stuProfInfoTitle', 'tour.stuProfInfoDesc', null, 'top', '📋', '/profile'),
    step('.profile-pwd-section', 'tour.stuProfPwdTitle', 'tour.stuProfPwdDesc', null, 'top', '🔑', '/profile'),

    step(null, 'tour.stuDoneTitle', 'tour.stuDoneDesc', null, 'center', '🎉', 'global'),
  ],

  superadmin: [
    step(null, 'tour.saWelcomeTitle', 'tour.saWelcomeDesc', '/admin/dashboard', 'center', '👑', 'global'),
    step('.navbar-logo', 'tour.homeTitle', 'tour.homeDesc', null, 'bottom', '🏠', 'global'),
    step('.bottom-tab-bar', 'tour.mobileDockTitle', 'tour.mobileDockDesc', null, 'top', '✦', 'global', true),
    step('[data-tour="nav-students"]', 'tour.staffStudentsNavTitle', 'tour.staffStudentsNavDesc', null, 'bottom', '👨‍🎓', 'global'),
    step('[data-tour="nav-manageGrades"]', 'tour.staffGradesNavTitle', 'tour.staffGradesNavDesc', null, 'bottom', '📝', 'global'),
    step('[data-tour="nav-viewMaterials"]', 'tour.stuMatNavTitle', 'tour.stuMatNavDesc', null, 'bottom', '📚', 'global'),
    step('[data-tour="nav-schedule"]', 'tour.staffSchedNavTitle', 'tour.staffSchedNavDesc', null, 'bottom', '📅', 'global'),
    step('[data-tour="nav-more"]', 'tour.staffMoreNavTitle', 'tour.staffMoreNavDesc', null, 'bottom', '⚙️', 'global'),
    ...SHARED_TOOLBAR_STEPS,

    // /admin/dashboard
    step('.adash-header', 'tour.staffDashHeaderTitle', 'tour.staffDashHeaderDesc', '/admin/dashboard', 'bottom', '👑', '/admin/dashboard'),
    step('.adash-kpi-grid', 'tour.staffKpiTitle', 'tour.staffKpiDesc', null, 'bottom', '📊', '/admin/dashboard'),
    step('.adash-actions-grid', 'tour.staffActionsTitle', 'tour.staffActionsDesc', null, 'top', '⚡', '/admin/dashboard'),
    step('.adash-bottom-grid', 'tour.staffDashBottomTitle', 'tour.staffDashBottomDesc', null, 'top', '👥', '/admin/dashboard', true),

    // /admin/view-students
    step('.view-students-header, .view-students', 'tour.staffStudentsPageTitle', 'tour.staffStudentsPageDesc', '/admin/view-students', 'bottom', '👨‍🎓', '/admin/view-students'),
    step('.filters-section', 'tour.staffStudentsFilterTitle', 'tour.staffStudentsFilterDesc', null, 'bottom', '🔍', '/admin/view-students'),
    step('.students-grid, .no-results', 'tour.staffStudentsGridTitle', 'tour.staffStudentsGridDesc', null, 'top', '🪪', '/admin/view-students'),

    // /admin/manage-grades
    step('.manage-grades h1, .manage-grades', 'tour.staffGradesPageTitle', 'tour.staffGradesPageDesc', '/admin/manage-grades', 'bottom', '📝', '/admin/manage-grades'),
    step('.manage-grades .form-section', 'tour.staffGradesFormTitle', 'tour.staffGradesFormDesc', null, 'top', '📊', '/admin/manage-grades'),

    // /admin/assignments
    step('.ma-header, .ma-page', 'tour.staffAssignTitle', 'tour.staffAssignDesc', '/admin/assignments', 'bottom', '📝', '/admin/assignments'),
    step('.ma-page .grade-mode-toggle, .grade-mode-toggle', 'tour.staffAssignTabsTitle', 'tour.staffAssignTabsDesc', null, 'bottom', '🔁', '/admin/assignments'),
    step('.ma-list, .ma-empty', 'tour.staffAssignListTitle', 'tour.staffAssignListDesc', null, 'top', '📥', '/admin/assignments'),
    step('.ma-header, .ma-list', 'tour.staffQuizTitle', 'tour.staffQuizDesc', '/admin/assignments?tab=quizzes', 'bottom', '🛡️', '/admin/assignments'),

    // /admin/schedule-config
    step('.sc-header, .sc-page', 'tour.staffSchedConfigTitle', 'tour.staffSchedConfigDesc', '/admin/schedule-config', 'bottom', '⚙️', '/admin/schedule-config'),
    step('.sc-tabs', 'tour.staffSchedConfigTabsTitle', 'tour.staffSchedConfigTabsDesc', null, 'bottom', '🗂️', '/admin/schedule-config'),
    step('.sc-grid, .sc-staff-list', 'tour.staffSchedConfigGridTitle', 'tour.staffSchedConfigGridDesc', null, 'top', '🏛️', '/admin/schedule-config'),

    // /admin/schedule
    step('.vs-header, .vs-page', 'tour.staffMasterSchedTitle', 'tour.staffMasterSchedDesc', '/admin/schedule', 'bottom', '📅', '/admin/schedule'),
    step('.vs-tabs', 'tour.staffSchedTabsTitle', 'tour.staffSchedTabsDesc', null, 'bottom', '🧭', '/admin/schedule'),
    step('.vs-filters, .vs-group-picker', 'tour.staffSchedFiltersTitle', 'tour.staffSchedFiltersDesc', null, 'bottom', '🔍', '/admin/schedule', true),

    // /admin/create-course
    step('.create-course-header, .create-course', 'tour.staffCreateCourseTitle', 'tour.staffCreateCourseDesc', '/admin/create-course', 'bottom', '➕', '/admin/create-course'),
    step('.course-form', 'tour.staffCreateCourseFormTitle', 'tour.staffCreateCourseFormDesc', null, 'top', '📋', '/admin/create-course'),

    // /admin/upload-material
    step('.upload-material-header, .upload-material', 'tour.staffUploadMatTitle', 'tour.staffUploadMatDesc', '/admin/upload-material', 'bottom', '📤', '/admin/upload-material'),
    step('.upload-form', 'tour.staffUploadFormTitle', 'tour.staffUploadFormDesc', null, 'top', '📎', '/admin/upload-material'),

    // /admin/view-materials
    step('.vm-header, .view-materials', 'tour.stuMatPageTitle', 'tour.stuMatPageDesc', '/admin/view-materials', 'bottom', '📄', '/admin/view-materials'),
    step('.vm-filters', 'tour.stuMatFiltersTitle', 'tour.stuMatFiltersDesc', null, 'bottom', '🔍', '/admin/view-materials'),
    step('.vm-course-group, .vm-groups, .vm-empty', 'tour.stuMatGroupsTitle', 'tour.stuMatGroupsDesc', null, 'top', '📁', '/admin/view-materials'),

    // /admin/grade-statistics
    step('.statistics-header, .grade-statistics', 'tour.staffStatsTitle', 'tour.staffStatsDesc', '/admin/grade-statistics', 'bottom', '📈', '/admin/grade-statistics'),
    step('.gs-kpi-row', 'tour.staffStatsKpiTitle', 'tour.staffStatsKpiDesc', null, 'bottom', '📊', '/admin/grade-statistics', true),
    step('.grade-statistics .tabs', 'tour.staffStatsTabsTitle', 'tour.staffStatsTabsDesc', null, 'bottom', '🎓', '/admin/grade-statistics', true),

    // /admin/staff
    step('.ms-header, .ms-page', 'tour.staffManageTitle', 'tour.staffManageDesc', '/admin/staff', 'bottom', '👥', '/admin/staff'),
    step('.ms-role-summary, .ms-filters', 'tour.staffManageCardsTitle', 'tour.staffManageCardsDesc', null, 'bottom', '🛡️', '/admin/staff'),

    // /admin/registration
    step('.rp-header, .rp-page', 'tour.staffRegTitle', 'tour.staffRegDesc', '/admin/registration', 'bottom', '🗓️', '/admin/registration'),
    step('.rp-list, .rp-empty', 'tour.staffRegListTitle', 'tour.staffRegListDesc', null, 'top', '🟢', '/admin/registration', true),

    // /admin/import-pdf
    step('.import-header, .import-page', 'tour.staffImportTitle', 'tour.staffImportDesc', '/admin/import-pdf', 'bottom', '📥', '/admin/import-pdf'),
    step('.import-types-grid', 'tour.staffImportTypesTitle', 'tour.staffImportTypesDesc', null, 'bottom', '📑', '/admin/import-pdf'),
    step('.import-dropzone', 'tour.staffImportDropTitle', 'tour.staffImportDropDesc', null, 'top', '⬆️', '/admin/import-pdf', true),

    // /admin/export
    step('.export-header, .export-page', 'tour.staffExportHeaderTitle', 'tour.staffExportHeaderDesc', '/admin/export', 'bottom', '📤', '/admin/export'),
    step('.export-types-grid', 'tour.staffExportTypesTitle', 'tour.staffExportTypesDesc', null, 'bottom', '🗄️', '/admin/export'),
    step('.export-controls-card', 'tour.staffExportControlsTitle', 'tour.staffExportControlsDesc', null, 'top', '🧩', '/admin/export'),
    step('.export-preview-card', 'tour.staffExportPreviewTitle', 'tour.staffExportPreviewDesc', null, 'top', '📊', '/admin/export'),

    // /admin/audit-logs
    step('.al-header, .al-page', 'tour.staffAuditTitle', 'tour.staffAuditDesc', '/admin/audit-logs', 'bottom', '🛡️', '/admin/audit-logs'),

    step(null, 'tour.staffDoneTitle', 'tour.staffDoneDesc', null, 'center', '🎉', 'global'),
  ],

  doctor: [
    step(null, 'tour.docWelcomeTitle', 'tour.docWelcomeDesc', '/admin/dashboard', 'center', '🎓', 'global'),
    step('.navbar-logo', 'tour.homeTitle', 'tour.homeDesc', null, 'bottom', '🏠', 'global'),
    step('.bottom-tab-bar', 'tour.mobileDockTitle', 'tour.mobileDockDesc', null, 'top', '✦', 'global', true),
    step('[data-tour="nav-students"]', 'tour.staffStudentsNavTitle', 'tour.staffStudentsNavDesc', null, 'bottom', '👨‍🎓', 'global'),
    step('[data-tour="nav-manageGrades"]', 'tour.staffGradesNavTitle', 'tour.staffGradesNavDesc', null, 'bottom', '📝', 'global'),
    step('[data-tour="nav-viewMaterials"]', 'tour.stuMatNavTitle', 'tour.stuMatNavDesc', null, 'bottom', '📚', 'global'),
    step('[data-tour="nav-schedule"]', 'tour.staffSchedNavTitle', 'tour.staffSchedNavDesc', null, 'bottom', '📅', 'global'),
    step('[data-tour="nav-more"]', 'tour.staffMoreNavTitle', 'tour.staffMoreNavDesc', null, 'bottom', '📋', 'global'),
    ...SHARED_TOOLBAR_STEPS,

    step('.adash-header', 'tour.staffDashHeaderTitle', 'tour.staffDashHeaderDesc', '/admin/dashboard', 'bottom', '🎓', '/admin/dashboard'),
    step('.adash-kpi-grid', 'tour.staffKpiTitle', 'tour.staffKpiDesc', null, 'bottom', '📊', '/admin/dashboard'),
    step('.adash-actions-grid', 'tour.staffActionsTitle', 'tour.staffActionsDesc', null, 'top', '⚡', '/admin/dashboard'),

    step('.view-students-header, .view-students', 'tour.staffStudentsPageTitle', 'tour.staffStudentsPageDesc', '/admin/view-students', 'bottom', '👨‍🎓', '/admin/view-students'),
    step('.filters-section', 'tour.staffStudentsFilterTitle', 'tour.staffStudentsFilterDesc', null, 'bottom', '🔍', '/admin/view-students'),

    step('.manage-grades h1, .manage-grades', 'tour.staffGradesPageTitle', 'tour.staffGradesPageDesc', '/admin/manage-grades', 'bottom', '📝', '/admin/manage-grades'),
    step('.manage-grades .form-section', 'tour.staffGradesFormTitle', 'tour.staffGradesFormDesc', null, 'top', '📊', '/admin/manage-grades'),

    step('.vs-header, .vs-page', 'tour.staffMasterSchedTitle', 'tour.staffMasterSchedDesc', '/admin/schedule', 'bottom', '📅', '/admin/schedule'),
    step('.vs-tabs', 'tour.staffSchedTabsTitle', 'tour.staffSchedTabsDesc', null, 'bottom', '🧭', '/admin/schedule'),

    step('.ma-header, .ma-page', 'tour.staffAssignTitle', 'tour.staffAssignDesc', '/admin/assignments', 'bottom', '📝', '/admin/assignments'),
    step('.ma-list, .ma-empty', 'tour.staffAssignListTitle', 'tour.staffAssignListDesc', null, 'top', '📥', '/admin/assignments'),
    step('.ma-header, .ma-list', 'tour.staffQuizTitle', 'tour.staffQuizDesc', '/admin/assignments?tab=quizzes', 'bottom', '🛡️', '/admin/assignments'),

    step('.upload-material-header, .upload-material', 'tour.staffUploadMatTitle', 'tour.staffUploadMatDesc', '/admin/upload-material', 'bottom', '📤', '/admin/upload-material'),
    step('.upload-form', 'tour.staffUploadFormTitle', 'tour.staffUploadFormDesc', null, 'top', '📎', '/admin/upload-material'),

    step('.vm-header, .view-materials', 'tour.stuMatPageTitle', 'tour.stuMatPageDesc', '/admin/view-materials', 'bottom', '📄', '/admin/view-materials'),
    step('.vm-filters', 'tour.stuMatFiltersTitle', 'tour.stuMatFiltersDesc', null, 'bottom', '🔍', '/admin/view-materials'),

    step('.statistics-header, .grade-statistics', 'tour.staffStatsTitle', 'tour.staffStatsDesc', '/admin/grade-statistics', 'bottom', '📈', '/admin/grade-statistics'),
    step('.gs-kpi-row', 'tour.staffStatsKpiTitle', 'tour.staffStatsKpiDesc', null, 'bottom', '📊', '/admin/grade-statistics', true),

    step('.export-header, .export-page', 'tour.staffExportHeaderTitle', 'tour.staffExportHeaderDesc', '/admin/export', 'bottom', '📤', '/admin/export'),
    step('.export-types-grid', 'tour.staffExportTypesTitle', 'tour.staffExportTypesDesc', null, 'bottom', '🗄️', '/admin/export'),
    step('.export-controls-card', 'tour.staffExportControlsTitle', 'tour.staffExportControlsDesc', null, 'top', '🧩', '/admin/export'),
    step('.export-preview-card', 'tour.staffExportPreviewTitle', 'tour.staffExportPreviewDesc', null, 'top', '📊', '/admin/export'),

    step(null, 'tour.staffDoneTitle', 'tour.staffDoneDesc', null, 'center', '🎉', 'global'),
  ],

  assistant: [
    step(null, 'tour.asstWelcomeTitle', 'tour.asstWelcomeDesc', '/admin/dashboard', 'center', '📋', 'global'),
    step('.navbar-logo', 'tour.homeTitle', 'tour.homeDesc', null, 'bottom', '🏠', 'global'),
    step('.bottom-tab-bar', 'tour.mobileDockTitle', 'tour.mobileDockDesc', null, 'top', '✦', 'global', true),
    step('[data-tour="nav-students"]', 'tour.staffStudentsNavTitle', 'tour.staffStudentsNavDesc', null, 'bottom', '👨‍🎓', 'global'),
    step('[data-tour="nav-manageGrades"]', 'tour.staffGradesNavTitle', 'tour.staffGradesNavDesc', null, 'bottom', '📝', 'global'),
    step('[data-tour="nav-viewMaterials"]', 'tour.stuMatNavTitle', 'tour.stuMatNavDesc', null, 'bottom', '📚', 'global'),
    step('[data-tour="nav-schedule"]', 'tour.staffSchedNavTitle', 'tour.staffSchedNavDesc', null, 'bottom', '📅', 'global'),
    step('[data-tour="nav-more"]', 'tour.staffMoreNavTitle', 'tour.staffMoreNavDesc', null, 'bottom', '📋', 'global'),
    ...SHARED_TOOLBAR_STEPS,

    step('.adash-kpi-grid', 'tour.staffKpiTitle', 'tour.staffKpiDesc', '/admin/dashboard', 'bottom', '📊', '/admin/dashboard'),
    step('.vs-header, .vs-page', 'tour.staffMasterSchedTitle', 'tour.staffMasterSchedDesc', '/admin/schedule', 'bottom', '📅', '/admin/schedule'),
    step('.vs-tabs', 'tour.staffSchedTabsTitle', 'tour.staffSchedTabsDesc', null, 'bottom', '🧭', '/admin/schedule'),
    step('.vm-header, .view-materials', 'tour.stuMatPageTitle', 'tour.stuMatPageDesc', '/admin/view-materials', 'bottom', '📄', '/admin/view-materials'),
    step('.vm-filters', 'tour.stuMatFiltersTitle', 'tour.stuMatFiltersDesc', null, 'bottom', '🔍', '/admin/view-materials'),
    step('.upload-material-header, .upload-material', 'tour.staffUploadMatTitle', 'tour.staffUploadMatDesc', '/admin/upload-material', 'bottom', '📤', '/admin/upload-material'),
    step('.upload-form', 'tour.staffUploadFormTitle', 'tour.staffUploadFormDesc', null, 'top', '📎', '/admin/upload-material'),
    step('.ma-header, .ma-page', 'tour.staffAssignTitle', 'tour.staffAssignDesc', '/admin/assignments', 'bottom', '📝', '/admin/assignments'),
    step('.ma-header, .ma-list', 'tour.staffQuizTitle', 'tour.staffQuizDesc', '/admin/assignments?tab=quizzes', 'bottom', '🛡️', '/admin/assignments'),
    step('.manage-grades h1, .manage-grades', 'tour.staffGradesPageTitle', 'tour.staffGradesPageDesc', '/admin/manage-grades', 'bottom', '📝', '/admin/manage-grades'),
    step('.manage-grades .form-section', 'tour.staffGradesFormTitle', 'tour.staffGradesFormDesc', null, 'top', '📊', '/admin/manage-grades'),
    step('.statistics-header, .grade-statistics', 'tour.staffStatsTitle', 'tour.staffStatsDesc', '/admin/grade-statistics', 'bottom', '📈', '/admin/grade-statistics'),

    step('.export-header, .export-page', 'tour.staffExportHeaderTitle', 'tour.staffExportHeaderDesc', '/admin/export', 'bottom', '📤', '/admin/export'),
    step('.export-types-grid', 'tour.staffExportTypesTitle', 'tour.staffExportTypesDesc', null, 'bottom', '🗄️', '/admin/export'),
    step('.export-controls-card', 'tour.staffExportControlsTitle', 'tour.staffExportControlsDesc', null, 'top', '🧩', '/admin/export'),
    step('.export-preview-card', 'tour.staffExportPreviewTitle', 'tour.staffExportPreviewDesc', null, 'top', '📊', '/admin/export'),

    step(null, 'tour.staffDoneTitle', 'tour.staffDoneDesc', null, 'center', '🎉', 'global'),
  ],
};

const DEFAULT_W = 368;
const DEFAULT_H = 230;
const CENTER_W = 440;
const CENTER_H = 280;
const GAP = 14;
const PAD = 6;
const MARGIN = 14;

function clamp(v, min, max) {
  return Math.max(min, Math.min(v, max));
}

function overlapArea(ax, ay, aw, ah, bx, by, bw, bh) {
  const ox = Math.max(0, Math.min(ax + aw, bx + bw) - Math.max(ax, bx));
  const oy = Math.max(0, Math.min(ay + ah, by + bh) - Math.max(ay, by));
  return ox * oy;
}

function parseCornerValue(raw, refDim, pad) {
  if (!raw) return 10;
  const token = String(raw).trim().split(/\s+/)[0];
  if (token.endsWith('%')) {
    const pct = parseFloat(token);
    if (Number.isFinite(pct) && pct > 0) {
      return Math.round((pct / 100) * refDim);
    }
    return 10;
  }
  const px = parseFloat(token);
  if (Number.isFinite(px) && px > 0) {
    return Math.round(px + pad);
  }
  return 6;
}

function getCornerRadii(el, spotW, spotH) {
  const maxR = Math.min(spotW / 2, spotH / 2);
  const refDim = Math.min(spotW, spotH);
  try {
    const cs = window.getComputedStyle(el);
    return {
      tl: clamp(parseCornerValue(cs.borderTopLeftRadius || cs.borderRadius, refDim, PAD), 4, maxR),
      tr: clamp(parseCornerValue(cs.borderTopRightRadius || cs.borderRadius, refDim, PAD), 4, maxR),
      br: clamp(parseCornerValue(cs.borderBottomRightRadius || cs.borderRadius, refDim, PAD), 4, maxR),
      bl: clamp(parseCornerValue(cs.borderBottomLeftRadius || cs.borderRadius, refDim, PAD), 4, maxR),
    };
  } catch {
    const r = clamp(12, 4, maxR);
    return { tl: r, tr: r, br: r, bl: r };
  }
}

function roundedRectPath(x, y, w, h, tl, tr, br, bl) {
  const rTL = clamp(tl, 1, Math.min(w / 2, h / 2));
  const rTR = clamp(tr, 1, Math.min(w / 2, h / 2));
  const rBR = clamp(br, 1, Math.min(w / 2, h / 2));
  const rBL = clamp(bl, 1, Math.min(w / 2, h / 2));
  return [
    `M ${x + rTL} ${y}`,
    `H ${x + w - rTR}`,
    `A ${rTR} ${rTR} 0 0 1 ${x + w} ${y + rTR}`,
    `V ${y + h - rBR}`,
    `A ${rBR} ${rBR} 0 0 1 ${x + w - rBR} ${y + h}`,
    `H ${x + rBL}`,
    `A ${rBL} ${rBL} 0 0 1 ${x} ${y + h - rBL}`,
    `V ${y + rTL}`,
    `A ${rTL} ${rTL} 0 0 1 ${x + rTL} ${y}`,
    'Z',
  ].join(' ');
}

function isElementVisible(el) {
  if (!el) return false;
  let node = el;
  while (node && node.nodeType === 1) {
    try {
      const cs = window.getComputedStyle(node);
      if (cs.display === 'none' || cs.visibility === 'hidden') return false;
    } catch {
      break;
    }
    node = node.parentElement;
  }
  if (typeof el.getBoundingClientRect === 'function') {
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return false;
  }
  return true;
}

function findVisibleTarget(selector) {
  if (!selector) return null;
  const matches = document.querySelectorAll(selector);
  for (let i = 0; i < matches.length; i += 1) {
    if (isElementVisible(matches[i])) return matches[i];
  }
  return null;
}

function computeTooltipGeometry(el, preferredPlacement, tipW, tipH, isRTL) {
  const vw = window.innerWidth || 1024;
  const vh = window.innerHeight || 768;

  if (!el) {
    const W = clamp(tipW || CENTER_W, 240, Math.max(240, vw - MARGIN * 2));
    const H = clamp(tipH || CENTER_H, 160, Math.max(160, vh - MARGIN * 2));
    return {
      x: Math.round(clamp((vw - W) / 2, MARGIN, vw - W - MARGIN)),
      y: Math.round(clamp((vh - H) / 2, MARGIN, vh - H - MARGIN)),
      arrowSide: null,
      arrowOffset: 0,
      spot: null,
      offscreen: false,
    };
  }

  const r = el.getBoundingClientRect();
  const W = clamp(tipW || DEFAULT_W, 240, Math.max(240, vw - MARGIN * 2));
  const H = clamp(tipH || DEFAULT_H, 140, Math.max(140, vh - MARGIN * 2));

  const inStickyBar = Boolean(el.closest('.navbar') || el.closest('.bottom-tab-bar'));
  const inBottomDock = Boolean(el.closest('.bottom-tab-bar'));
  const navEl = !inStickyBar ? findVisibleTarget('.navbar') : null;
  const navBottom = navEl ? Math.max(0, navEl.getBoundingClientRect().bottom) : 0;
  const dockEl = findVisibleTarget('.bottom-tab-bar');
  const dockRect = dockEl ? dockEl.getBoundingClientRect() : null;
  const dockReserve = dockRect && dockRect.height > 0 && (vw <= 768 || inBottomDock)
    ? Math.max(0, vh - dockRect.top + 10)
    : 0;
  const bottomLimit = Math.max(MARGIN + H, vh - MARGIN - dockReserve);

  const visLeft = Math.max(r.left - PAD, 4);
  const visTop = Math.max(r.top - PAD, inStickyBar ? 4 : navBottom + 4);
  const visRight = Math.min(r.right + PAD, vw - 4);
  const visBottom = Math.min(r.bottom + PAD, vh - 4);

  if (visRight - visLeft < 14 || visBottom - visTop < 14) {
    return {
      x: Math.round(clamp((vw - W) / 2, MARGIN, vw - W - MARGIN)),
      y: Math.round(Math.max(MARGIN, bottomLimit - H)),
      arrowSide: null,
      arrowOffset: 0,
      spot: null,
      offscreen: true,
    };
  }

  const spotW = Math.round(visRight - visLeft);
  const spotH = Math.round(visBottom - visTop);
  const radii = getCornerRadii(el, spotW, spotH);

  const spot = {
    left: Math.round(visLeft),
    top: Math.round(visTop),
    width: spotW,
    height: spotH,
    ...radii,
  };

  const spotCx = spot.left + spot.width / 2;
  const spotCy = spot.top + spot.height / 2;

  let preferred = inBottomDock ? 'top' : (preferredPlacement || 'bottom');
  if (isRTL && preferred === 'left') preferred = 'right';
  else if (isRTL && preferred === 'right') preferred = 'left';

  const makeCandidate = (side) => {
    if (side === 'bottom') {
      const y = spot.top + spot.height + GAP;
      const x = clamp(spotCx - W / 2, MARGIN, Math.max(MARGIN, vw - W - MARGIN));
      return { side, x, y, arrowSide: 'top', fits: !inBottomDock && y + H <= bottomLimit };
    }
    if (side === 'top') {
      const y = spot.top - GAP - H;
      const x = clamp(spotCx - W / 2, MARGIN, Math.max(MARGIN, vw - W - MARGIN));
      return { side, x, y, arrowSide: 'bottom', fits: y >= (inStickyBar ? MARGIN : navBottom + MARGIN) };
    }
    if (side === 'right') {
      const x = spot.left + spot.width + GAP;
      const y = clamp(spotCy - H / 2, MARGIN, Math.max(MARGIN, bottomLimit - H));
      return { side, x, y, arrowSide: 'left', fits: x + W <= vw - MARGIN };
    }
    const x = spot.left - GAP - W;
    const y = clamp(spotCy - H / 2, MARGIN, Math.max(MARGIN, bottomLimit - H));
    return { side: 'left', x, y, arrowSide: 'right', fits: x >= MARGIN };
  };

  const order = [preferred, ...['bottom', 'top', 'right', 'left'].filter((s) => s !== preferred)];
  const chosen = order.map(makeCandidate).find((c) => c.fits);

  if (!chosen) {
    const centerX = Math.round(clamp((vw - W) / 2, MARGIN, Math.max(MARGIN, vw - W - MARGIN)));
    const dockBottom = { x: centerX, y: Math.round(Math.max(MARGIN, bottomLimit - H)) };
    const dockTop = { x: centerX, y: Math.round(inStickyBar ? MARGIN : navBottom + MARGIN) };
    const areaBottom = overlapArea(dockBottom.x, dockBottom.y, W, H, spot.left, spot.top, spot.width, spot.height);
    const areaTop = overlapArea(dockTop.x, dockTop.y, W, H, spot.left, spot.top, spot.width, spot.height);
    const bestDock = inBottomDock ? dockBottom : (areaBottom <= areaTop ? dockBottom : dockTop);
    return {
      x: bestDock.x,
      y: bestDock.y,
      arrowSide: null,
      arrowOffset: 0,
      spot,
      offscreen: false,
    };
  }

  const x = Math.round(clamp(chosen.x, MARGIN, Math.max(MARGIN, vw - W - MARGIN)));
  const y = Math.round(clamp(chosen.y, MARGIN, Math.max(MARGIN, bottomLimit - H)));

  let arrowSide = chosen.arrowSide;
  let arrowOffset = 0;
  if (arrowSide === 'top' || arrowSide === 'bottom') {
    if (spotCx < x + 10 || spotCx > x + W - 10) arrowSide = null;
    else arrowOffset = Math.round(clamp(spotCx - x, 24, Math.max(24, W - 24)));
  } else {
    if (spotCy < y + 10 || spotCy > y + H - 10) arrowSide = null;
    else arrowOffset = Math.round(clamp(spotCy - y, 24, Math.max(24, H - 24)));
  }

  return { x, y, arrowSide, arrowOffset, spot, offscreen: false };
}

function sameGeo(a, b) {
  if (a === b) return true;
  if (!a || !b) return false;
  if (
    a.x !== b.x ||
    a.y !== b.y ||
    a.arrowSide !== b.arrowSide ||
    a.arrowOffset !== b.arrowOffset ||
    a.offscreen !== b.offscreen
  ) {
    return false;
  }
  if (!a.spot && !b.spot) return true;
  if (!a.spot || !b.spot) return false;
  return (
    a.spot.left === b.spot.left &&
    a.spot.top === b.spot.top &&
    a.spot.width === b.spot.width &&
    a.spot.height === b.spot.height &&
    a.spot.tl === b.spot.tl &&
    a.spot.tr === b.spot.tr &&
    a.spot.br === b.spot.br &&
    a.spot.bl === b.spot.bl
  );
}

const Tour = ({ run, onFinish }) => {
  const { user } = useAuth();
  const { t, isRTL } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();

  const [scope, setScope] = useState('full'); // 'full' | 'page'
  const [idx, setIdx] = useState(0);
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [offscreen, setOffscreen] = useState(false);
  const [geo, setGeo] = useState(() => computeTooltipGeometry(null, 'center', CENTER_W, CENTER_H, false));

  const doneRef = useRef(false);
  const dirRef = useRef(1);
  const targetRef = useRef(null);
  const pollRef = useRef(null);
  const rafRef = useRef(null);
  const instantTimerRef = useRef(null);
  const offscreenRef = useRef(false);
  const latestGeoRef = useRef(geo);

  const overlayRef = useRef(null);
  const cutoutRef = useRef(null);
  const ringRef = useRef(null);
  const tooltipRef = useRef(null);
  const arrowRef = useRef(null);
  const tourTouchXRef = useRef(null);

  const role = isSuperAdmin(user) ? 'superadmin' : isDoctor(user) ? 'doctor' : isAssistant(user) ? 'assistant' : 'student';
  const roleSteps = useMemo(() => ROLE_STEPS[role] || ROLE_STEPS.student, [role]);

  const currentPath = location?.pathname || window.location.pathname;
  const steps = useMemo(() => {
    if (scope !== 'page') return roleSteps;
    const pageMatches = roleSteps.filter((s) => s.page === currentPath);
    if (pageMatches.length > 0) return pageMatches;
    const globalTargets = roleSteps.filter((s) => s.page === 'global' && s.selector);
    return globalTargets.length > 0 ? globalTargets : roleSteps;
  }, [scope, roleSteps, currentPath]);

  const paintDomDirect = useCallback((nextGeo) => {
    latestGeoRef.current = nextGeo;
    if (tooltipRef.current) {
      tooltipRef.current.style.transform = `translate3d(${nextGeo.x}px, ${nextGeo.y}px, 0)`;
    }
    if (ringRef.current) {
      if (nextGeo.spot && !nextGeo.offscreen) {
        ringRef.current.style.opacity = '1';
        ringRef.current.style.width = `${nextGeo.spot.width}px`;
        ringRef.current.style.height = `${nextGeo.spot.height}px`;
        ringRef.current.style.borderRadius = `${nextGeo.spot.tl}px ${nextGeo.spot.tr}px ${nextGeo.spot.br}px ${nextGeo.spot.bl}px`;
        ringRef.current.style.transform = `translate3d(${nextGeo.spot.left}px, ${nextGeo.spot.top}px, 0)`;
      } else {
        ringRef.current.style.opacity = '0';
      }
    }
    if (cutoutRef.current) {
      if (nextGeo.spot && !nextGeo.offscreen) {
        const { left, top, width, height, tl, tr, br, bl } = nextGeo.spot;
        cutoutRef.current.setAttribute('d', roundedRectPath(left, top, width, height, tl, tr, br, bl));
        cutoutRef.current.style.opacity = '1';
      } else {
        cutoutRef.current.style.opacity = '0';
      }
    }
    if (arrowRef.current) {
      if (nextGeo.arrowSide) {
        arrowRef.current.className = `tour-arrow tour-arrow--${nextGeo.arrowSide}`;
        arrowRef.current.style.display = '';
        if (nextGeo.arrowSide === 'top' || nextGeo.arrowSide === 'bottom') {
          arrowRef.current.style.left = `${nextGeo.arrowOffset}px`;
          arrowRef.current.style.top = '';
        } else {
          arrowRef.current.style.top = `${nextGeo.arrowOffset}px`;
          arrowRef.current.style.left = '';
        }
      } else {
        arrowRef.current.style.display = 'none';
      }
    }
    if (offscreenRef.current !== Boolean(nextGeo.offscreen)) {
      offscreenRef.current = Boolean(nextGeo.offscreen);
      setOffscreen(offscreenRef.current);
    }
  }, []);

  const syncGeometry = useCallback((el, placement, commitState = false) => {
    const tipRect = tooltipRef.current?.getBoundingClientRect();
    const isCenterTarget = !el;
    const tipW = tipRect && tipRect.width > 40 ? tipRect.width : (isCenterTarget ? CENTER_W : DEFAULT_W);
    const tipH = tipRect && tipRect.height > 40 ? tipRect.height : (isCenterTarget ? CENTER_H : DEFAULT_H);
    const next = computeTooltipGeometry(el, placement, tipW, tipH, isRTL);
    paintDomDirect(next);
    if (commitState) {
      setGeo((prev) => (sameGeo(prev, next) ? prev : next));
    }
  }, [isRTL, paintDomDirect]);

  const clearTimers = useCallback(() => {
    if (pollRef.current) {
      clearTimeout(pollRef.current);
      pollRef.current = null;
    }
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (instantTimerRef.current) {
      clearTimeout(instantTimerRef.current);
      instantTimerRef.current = null;
    }
  }, []);

  const scrollTargetIntoView = useCallback((el) => {
    if (!el || typeof el.scrollIntoView !== 'function') return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
  }, []);

  const applyStep = useCallback((stepIdx, stepList, attempt = 0) => {
    if (pollRef.current) {
      clearTimeout(pollRef.current);
      pollRef.current = null;
    }
    const list = stepList || steps;
    const cur = list[stepIdx];
    if (!cur) return;

    if (!cur.selector || cur.placement === 'center') {
      targetRef.current = null;
      syncGeometry(null, 'center', true);
      return;
    }

    const el = findVisibleTarget(cur.selector);
    if (el) {
      targetRef.current = el;
      const inStickyBar = Boolean(el.closest('.navbar') || el.closest('.bottom-tab-bar'));
      const rect = el.getBoundingClientRect();
      const navBottom = findVisibleTarget('.navbar')?.getBoundingClientRect().bottom || 0;
      const dockRect = findVisibleTarget('.bottom-tab-bar')?.getBoundingClientRect();
      const vh = window.innerHeight || 768;
      const vw = window.innerWidth || 1024;
      const bottomCut = dockRect && dockRect.height > 0 && vw <= 768 ? dockRect.top - 12 : vh - 24;
      if (!inStickyBar && (rect.top < navBottom + 8 || rect.bottom > bottomCut)) {
        scrollTargetIntoView(el);
      }
      syncGeometry(el, cur.placement, true);
    } else if (cur.optional && attempt >= 3) {
      // Skip optional cards that are not rendered for this account cleanly
      const nextTry = stepIdx + (dirRef.current >= 0 ? 1 : -1);
      if (nextTry >= 0 && nextTry < list.length) {
        setIdx(nextTry);
        applyStep(nextTry, list, 0);
      } else {
        targetRef.current = null;
        syncGeometry(null, 'center', true);
      }
    } else if (attempt < 30) {
      targetRef.current = null;
      pollRef.current = setTimeout(() => applyStep(stepIdx, list, attempt + 1), 50);
    } else {
      targetRef.current = null;
      syncGeometry(null, 'center', true);
    }
  }, [steps, syncGeometry, scrollTargetIntoView]);

  useLayoutEffect(() => {
    if (!visible || !run || !user || busy) return;
    const cur = steps[idx];
    if (!cur) return;
    if (!cur.selector || cur.placement === 'center') {
      syncGeometry(null, 'center', true);
      return;
    }
    const el = findVisibleTarget(cur.selector) || (isElementVisible(targetRef.current) ? targetRef.current : null);
    if (el) {
      targetRef.current = el;
      syncGeometry(el, cur.placement, true);
    }
  }, [visible, run, user, idx, busy, steps, isRTL, syncGeometry]);

  useEffect(() => {
    if (run && user) {
      doneRef.current = false;
      dirRef.current = 1;
      setScope('full');
      setIdx(0);
      setBusy(false);
      setOffscreen(false);
      offscreenRef.current = false;
      const first = roleSteps[0]?.navTo;
      const currentUrl = window.location.pathname + window.location.search;
      if (first && currentUrl !== first) {
        navigate(first, { replace: true });
        const timer = setTimeout(() => {
          setVisible(true);
          applyStep(0, roleSteps);
        }, 280);
        return () => clearTimeout(timer);
      }
      setVisible(true);
      applyStep(0, roleSteps);
    } else {
      clearTimers();
      targetRef.current = null;
      setVisible(false);
    }
  }, [run, user]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => clearTimers(), [clearTimers]);

  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    clearTimers();
    targetRef.current = null;
    localStorage.setItem(`tour_done_${role}`, '1');
    setVisible(false);
    setIdx(0);
    setBusy(false);
    setOffscreen(false);
    offscreenRef.current = false;
    setTimeout(() => {
      if (onFinish) onFinish();
    }, 50);
  }, [role, onFinish, clearTimers]);

  const goTo = useCallback((next) => {
    if (next >= steps.length) {
      finish();
      return;
    }
    if (next < 0) return;
    dirRef.current = next >= idx ? 1 : -1;
    if (pollRef.current) {
      clearTimeout(pollRef.current);
      pollRef.current = null;
    }
    overlayRef.current?.classList.remove('tour-instant');
    const cur = steps[next];
    const currentUrl = window.location.pathname + window.location.search;
    if (cur.navTo && currentUrl !== cur.navTo && scope === 'full') {
      setBusy(true);
      navigate(cur.navTo, { replace: true });
      pollRef.current = setTimeout(() => {
        setIdx(next);
        setBusy(false);
        applyStep(next, steps);
      }, 280);
    } else if (cur.navTo && currentUrl !== cur.navTo && scope === 'page' && cur.navTo.startsWith(currentPath + '?')) {
      setBusy(true);
      navigate(cur.navTo, { replace: true });
      pollRef.current = setTimeout(() => {
        setIdx(next);
        setBusy(false);
        applyStep(next, steps);
      }, 220);
    } else {
      setIdx(next);
      applyStep(next, steps);
    }
  }, [idx, steps, scope, currentPath, navigate, finish, applyStep]);

  const handleScopeChange = useCallback((nextScope) => {
    if (nextScope === scope) return;
    clearTimers();
    dirRef.current = 1;
    setScope(nextScope);
    setBusy(false);
    setIdx(0);

    let nextList = roleSteps;
    if (nextScope === 'page') {
      const pageMatches = roleSteps.filter((s) => s.page === currentPath);
      if (pageMatches.length > 0) nextList = pageMatches;
      else {
        const globalTargets = roleSteps.filter((s) => s.page === 'global' && s.selector);
        nextList = globalTargets.length > 0 ? globalTargets : roleSteps;
      }
    }
    applyStep(0, nextList);
  }, [scope, roleSteps, currentPath, clearTimers, applyStep]);

  // Direct-ref 60fps listeners: Scroll + Resize + ResizeObserver + MutationObserver + Keyboard
  useEffect(() => {
    if (!visible) return undefined;

    const scheduleDirectSync = (instantMode = false) => {
      if (instantMode && overlayRef.current) {
        overlayRef.current.classList.add('tour-instant');
        if (instantTimerRef.current) clearTimeout(instantTimerRef.current);
        instantTimerRef.current = setTimeout(() => {
          overlayRef.current?.classList.remove('tour-instant');
        }, 120);
      }

      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        const cur = steps[idx];
        if (!cur?.selector || cur.placement === 'center') {
          syncGeometry(null, 'center', false);
          return;
        }
        const el = findVisibleTarget(cur.selector) || (isElementVisible(targetRef.current) ? targetRef.current : null);
        if (el) {
          targetRef.current = el;
          syncGeometry(el, cur.placement, false);
        }
      });
    };

    const onScrollOrResize = () => scheduleDirectSync(true);

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        finish();
      } else if (e.key === 'ArrowRight') {
        goTo(isRTL ? idx - 1 : idx + 1);
      } else if (e.key === 'ArrowLeft') {
        goTo(isRTL ? idx + 1 : idx - 1);
      }
    };

    window.addEventListener('resize', onScrollOrResize, { passive: true });
    window.addEventListener('scroll', onScrollOrResize, { capture: true, passive: true });
    document.addEventListener('keydown', onKeyDown);

    let resizeObs = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObs = new ResizeObserver(() => scheduleDirectSync(false));
      if (targetRef.current) resizeObs.observe(targetRef.current);
      if (tooltipRef.current) resizeObs.observe(tooltipRef.current);
    }

    let mutObs = null;
    const contentRoot = document.querySelector('.main-content') || document.body;
    if (typeof MutationObserver !== 'undefined' && contentRoot) {
      mutObs = new MutationObserver((mutations) => {
        const relevant = mutations.some((m) => !overlayRef.current?.contains(m.target));
        if (relevant) scheduleDirectSync(false);
      });
      mutObs.observe(contentRoot, { childList: true, subtree: true });
    }

    return () => {
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize, true);
      document.removeEventListener('keydown', onKeyDown);
      if (resizeObs) resizeObs.disconnect();
      if (mutObs) mutObs.disconnect();
    };
  }, [visible, idx, steps, isRTL, goTo, finish, syncGeometry]);

  if (!user || !run || !visible) return null;

  const cur = steps[Math.min(idx, steps.length - 1)] || steps[0];
  const safeIdx = Math.min(idx, steps.length - 1);
  const isLast = safeIdx === steps.length - 1;
  const pct = Math.round(((safeIdx + 1) / steps.length) * 100);
  const isCentered = !cur.selector || cur.placement === 'center';
  const showSpotlight = !isCentered && Boolean(geo.spot) && !offscreen;
  const prevArrow = isRTL ? '→' : '←';
  const nextArrow = isRTL ? '←' : '→';

  const arrowStyle = geo.arrowSide
    ? (geo.arrowSide === 'top' || geo.arrowSide === 'bottom'
        ? { left: `${geo.arrowOffset}px` }
        : { top: `${geo.arrowOffset}px` })
    : undefined;

  const initialPath = showSpotlight
    ? roundedRectPath(
        geo.spot.left,
        geo.spot.top,
        geo.spot.width,
        geo.spot.height,
        geo.spot.tl,
        geo.spot.tr,
        geo.spot.br,
        geo.spot.bl
      )
    : 'M 0 0 H 0 V 0 H 0 Z';

  const tourNode = (
    <div
      ref={overlayRef}
      className={`tour-overlay ${isCentered ? 'tour-overlay--centered' : 'tour-overlay--anchored'}`}
      onClick={isCentered ? finish : undefined}
      role="dialog"
      aria-modal="true"
      aria-label={t(cur.titleKey)}
    >
      {/* True viewport SVG mask rendered into document.body (outside .App contain boundary) */}
      <svg className="tour-mask-svg" aria-hidden="true">
        <defs>
          <mask id="tour-spot-mask">
            <rect width="100%" height="100%" fill="#ffffff" />
            <path
              ref={cutoutRef}
              className="tour-mask-cutout"
              d={initialPath}
              fill="#000000"
              style={{ opacity: showSpotlight ? 1 : 0 }}
            />
          </mask>
        </defs>
        <rect
          width="100%"
          height="100%"
          fill="rgba(0, 0, 0, 0.62)"
          mask="url(#tour-spot-mask)"
        />
      </svg>

      {!isCentered && (
        <div
          ref={ringRef}
          className="tour-spotlight-ring"
          style={{
            opacity: showSpotlight ? 1 : 0,
            width: `${geo.spot?.width || 20}px`,
            height: `${geo.spot?.height || 20}px`,
            borderRadius: geo.spot
              ? `${geo.spot.tl}px ${geo.spot.tr}px ${geo.spot.br}px ${geo.spot.bl}px`
              : '12px',
            transform: `translate3d(${geo.spot?.left || 0}px, ${geo.spot?.top || 0}px, 0)`,
          }}
          aria-hidden="true"
        />
      )}

      <div
        ref={tooltipRef}
        className={`tour-tooltip ${isCentered ? 'tour-tooltip--center' : ''}`}
        style={{ transform: `translate3d(${geo.x}px, ${geo.y}px, 0)` }}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => {
          tourTouchXRef.current = e.touches?.[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (tourTouchXRef.current === null || busy) return;
          const endX = e.changedTouches?.[0]?.clientX;
          const dx = endX != null ? endX - tourTouchXRef.current : 0;
          tourTouchXRef.current = null;
          if (Math.abs(dx) > 54) {
            goTo(dx < 0 ? (isRTL ? safeIdx - 1 : safeIdx + 1) : (isRTL ? safeIdx + 1 : safeIdx - 1));
          }
        }}
      >
        <span
          ref={arrowRef}
          className={`tour-arrow tour-arrow--${geo.arrowSide || 'top'}`}
          style={{ ...arrowStyle, display: !isCentered && !offscreen && geo.arrowSide ? '' : 'none' }}
          aria-hidden="true"
        />

        <div className="tour-progress-bar">
          <div className="tour-progress-fill" style={{ width: `${pct}%` }} />
        </div>

        <div className="tour-header-row">
          <div className="tour-step-meta">
            <span className="tour-icon-badge" aria-hidden="true">{cur.icon}</span>
            <span className="tour-counter">
              {safeIdx + 1} / {steps.length}
            </span>
          </div>

          <div className="tour-header-right">
            <div className="tour-scope-toggle" role="group">
              <button
                type="button"
                className={`tour-scope-btn ${scope === 'full' ? 'active' : ''}`}
                onClick={() => handleScopeChange('full')}
                disabled={busy}
              >
                {t('tour.modeFull')}
              </button>
              <button
                type="button"
                className={`tour-scope-btn ${scope === 'page' ? 'active' : ''}`}
                onClick={() => handleScopeChange('page')}
                disabled={busy}
              >
                {t('tour.modePage')}
              </button>
            </div>
            <button
              type="button"
              className="tour-x"
              onClick={finish}
              aria-label={t('tour.close')}
            >
              ✕
            </button>
          </div>
        </div>

        <div className="tour-body">
          {busy ? (
            <div className="tour-busy">
              <div className="tour-spinner" />
              <p>{t('tour.loading')}</p>
            </div>
          ) : (
            <>
              <h3 className="tour-title">{t(cur.titleKey)}</h3>
              <p className="tour-content">{t(cur.descKey)}</p>
              {offscreen && targetRef.current && (
                <button
                  type="button"
                  className="tour-focus-btn"
                  onClick={() => scrollTargetIntoView(targetRef.current)}
                >
                  <span>⌖ {t('tour.offscreenHint')}</span>
                  <strong>{t('tour.focusTarget')}</strong>
                </button>
              )}
            </>
          )}
        </div>

        <div className="tour-footer">
          <button type="button" className="tour-btn-skip" onClick={finish} disabled={busy}>
            {t('tour.skip')}
          </button>
          <div className="tour-nav">
            {safeIdx > 0 && (
              <button type="button" className="tour-btn-back" onClick={() => goTo(safeIdx - 1)} disabled={busy}>
                {prevArrow} {t('tour.back')}
              </button>
            )}
            <button type="button" className="tour-btn-next" onClick={() => goTo(safeIdx + 1)} disabled={busy}>
              {isLast ? t('tour.done') : `${t('tour.next')} ${nextArrow}`}
            </button>
          </div>
        </div>
        <div className="tour-kbd-hint">{t('tour.kbdHint')}</div>
      </div>
    </div>
  );

  return createPortal(tourNode, document.body);
};

export default Tour;
export const shouldAutoLaunchTour = (role) => !localStorage.getItem(`tour_done_${role}`);
export const resetTour = (role) => localStorage.removeItem(`tour_done_${role}`);
