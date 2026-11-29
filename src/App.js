/**
 * University Portal System - Main Application Component
 * Copyright (c) 2026 Mazen Hossam. All Rights Reserved.
 */

import React, { Suspense, lazy, useEffect, useState, useCallback } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth, isAnyAdmin, isSuperAdmin, isDoctor, isAssistant } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { LanguageProvider } from './context/LanguageContext';
import PrivateRoute from './components/PrivateRoute';
import Navbar from './components/Navbar';
import SmokeBackground from './components/SmokeBackground';
import Tour, { shouldAutoLaunchTour } from './components/Tour';
import SetupCredentials from './components/SetupCredentials';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './services/queryClient';
import { FeedbackProvider } from './context/FeedbackContext';
import { Analytics } from '@vercel/analytics/react';
import './App.css';
import './styles/monochrome-theme.css';
import './styles/liquid-glass.css';
import i18n from './i18n';

// Error Boundary — prevents full blank screen on runtime errors
class ErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { hasError: false, error: null }; }
  static getDerivedStateFromError(error) { return { hasError: true, error }; }
  componentDidCatch(error, info) { console.error('ErrorBoundary caught:', error, info); }
  render() {
    if (this.state.hasError) return (
      <div className="error-boundary-box">
        <span className="error-boundary-icon" aria-hidden="true">⚠️</span>
        <h2 className="error-boundary-title">{i18n.t('common.somethingWentWrong')}</h2>
        <p className="error-boundary-msg">{this.state.error?.message || i18n.t('adminDash.unknownError')}</p>
        <div className="error-boundary-actions">
          <button
            type="button"
            className="btn-modern btn-primary"
            onClick={() => this.setState({ hasError: false, error: null })}
          >
            {i18n.t('common.tryAgain')}
          </button>
          <button
            type="button"
            className="btn-modern btn-secondary"
            onClick={() => { this.setState({ hasError: false, error: null }); window.history.back(); }}
          >
            {i18n.t('common.goBack')}
          </button>
        </div>
      </div>
    );
    return this.props.children;
  }
}

const Safe = ({ children }) => <ErrorBoundary>{children}</ErrorBoundary>;

const lazyWithRetry = (factory) =>
  lazy(async () => {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        return await factory();
      } catch (err) {
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 400));
        } else {
          const isChunkErr = /chunk|loading css|dynamically imported module|failed to fetch/i.test(
            String(err?.message || '')
          );
          if (isChunkErr && typeof window !== 'undefined') {
            const reloadedKey = 'hnu_chunk_reloaded';
            const lastReload = Number(sessionStorage.getItem(reloadedKey) || 0);
            if (Date.now() - lastReload > 15_000) {
              sessionStorage.setItem(reloadedKey, String(Date.now()));
              window.location.reload();
              return new Promise(() => {});
            }
          }
          throw err;
        }
      }
    }
    return factory();
  });

const NotFound            = lazyWithRetry(() => import('./pages/NotFound'));

const Login               = lazyWithRetry(() => import('./pages/Login'));
const Help                = lazyWithRetry(() => import('./pages/Help'));
const Register            = lazyWithRetry(() => import('./pages/Register'));
const Dashboard           = lazyWithRetry(() => import('./pages/Dashboard'));
const Courses             = lazyWithRetry(() => import('./pages/Courses'));
const Assignments         = lazyWithRetry(() => import('./pages/Assignments'));
const TakeQuiz            = lazyWithRetry(() => import('./pages/TakeQuiz'));
const Schedule            = lazyWithRetry(() => import('./pages/Schedule'));
const Profile             = lazyWithRetry(() => import('./pages/Profile'));
const Grades              = lazyWithRetry(() => import('./pages/Grades'));
const ViewMaterials       = lazyWithRetry(() => import('./pages/admin/ViewMaterials'));
const GradeStatistics     = lazyWithRetry(() => import('./pages/admin/GradeStatistics'));
const AdminDashboard      = lazyWithRetry(() => import('./pages/admin/AdminDashboard'));
const CreateCourse        = lazyWithRetry(() => import('./pages/admin/CreateCourse'));
const UploadMaterial      = lazyWithRetry(() => import('./pages/admin/UploadMaterial'));
const ManageGrades        = lazyWithRetry(() => import('./pages/admin/ManageGrades'));
const ViewStudents        = lazyWithRetry(() => import('./pages/admin/ViewStudents'));
const StudentProfile      = lazyWithRetry(() => import('./pages/admin/StudentProfile'));
const RegistrationPeriods = lazyWithRetry(() => import('./pages/admin/RegistrationPeriods'));
const ManageStaff         = lazyWithRetry(() => import('./pages/admin/ManageStaff'));
const ManageAssignments   = lazyWithRetry(() => import('./pages/admin/ManageAssignments'));
const ScheduleConfig      = lazyWithRetry(() => import('./pages/admin/ScheduleConfig'));
const ViewSchedule        = lazyWithRetry(() => import('./pages/admin/ViewSchedule'));
const ImportPDF           = lazyWithRetry(() => import('./pages/admin/ImportPDF'));
const ExportData          = lazyWithRetry(() => import('./pages/admin/ExportData'));
const AuditLogs           = lazyWithRetry(() => import('./pages/admin/AuditLogs'));
const ForgotPassword      = lazyWithRetry(() => import('./pages/ForgotPassword'));

const LoadingFallback = () => (
  <div className="route-fallback">
    <div className="loading-spinner" />
  </div>
);

const RootRedirect = () => {
  const { user, loading } = useAuth();
  if (loading) return <LoadingFallback />;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={isAnyAdmin(user) ? '/admin/dashboard' : '/dashboard'} replace />;
};

const CredentialGate = ({ children }) => {
  const { user, completeSetup } = useAuth();
  if (user?.mustChangeCredentials && isAnyAdmin(user)) {
    return <SetupCredentials user={user} onComplete={completeSetup} />;
  }
  return children;
};

const AppInner = () => {
  const { user } = useAuth();
  const [tourRun, setTourRun] = useState(false);

  useEffect(() => {
    if (!user) return;
    const role = isSuperAdmin(user) ? 'superadmin'
      : isDoctor(user) ? 'doctor'
      : isAssistant(user) ? 'assistant'
      : 'student';
    if (shouldAutoLaunchTour(role)) {
      const t = setTimeout(() => setTourRun(true), 1200);
      return () => clearTimeout(t);
    }
  }, [user]);

  useEffect(() => {
    window.__startTour = () => {
      setTourRun(false);
      setTimeout(() => setTourRun(true), 50);
    };
    return () => { delete window.__startTour; };
  }, []);

  const handleTourFinish = useCallback(() => {
    setTourRun(false);
  }, []);

  return (
    <CredentialGate>
      <SmokeBackground />
      <Tour run={tourRun} onFinish={handleTourFinish} />
      <div className="App">
        <Navbar />
        <ErrorBoundary>
          <Suspense fallback={<LoadingFallback />}>
            <Routes>
              <Route path="/" element={<RootRedirect />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/forgot-password" element={<Safe><ForgotPassword /></Safe>} />
              <Route path="/dashboard" element={<PrivateRoute><Safe><Dashboard /></Safe></PrivateRoute>} />
              <Route path="/courses" element={<PrivateRoute><Safe><Courses /></Safe></PrivateRoute>} />
              <Route path="/assignments" element={<PrivateRoute><Safe><Assignments /></Safe></PrivateRoute>} />
              <Route path="/quizzes/:id/take" element={<PrivateRoute><Safe><TakeQuiz /></Safe></PrivateRoute>} />
              <Route path="/schedule" element={<PrivateRoute><Safe><Schedule /></Safe></PrivateRoute>} />
              <Route path="/materials" element={<PrivateRoute><Safe><ViewMaterials /></Safe></PrivateRoute>} />
              <Route path="/grades" element={<PrivateRoute><Safe><Grades /></Safe></PrivateRoute>} />
              <Route path="/profile" element={<PrivateRoute><Safe><Profile /></Safe></PrivateRoute>} />
              <Route path="/admin/dashboard" element={<PrivateRoute><Safe><AdminDashboard /></Safe></PrivateRoute>} />
              <Route path="/admin/create-course" element={<PrivateRoute><Safe><CreateCourse /></Safe></PrivateRoute>} />
              <Route path="/admin/upload-material" element={<PrivateRoute><Safe><UploadMaterial /></Safe></PrivateRoute>} />
              <Route path="/admin/manage-grades" element={<PrivateRoute><Safe><ManageGrades /></Safe></PrivateRoute>} />
              <Route path="/admin/view-students" element={<PrivateRoute><Safe><ViewStudents /></Safe></PrivateRoute>} />
              <Route path="/admin/view-materials" element={<PrivateRoute><Safe><ViewMaterials /></Safe></PrivateRoute>} />
              <Route path="/admin/grade-statistics" element={<PrivateRoute><Safe><GradeStatistics /></Safe></PrivateRoute>} />
              <Route path="/admin/student/:id" element={<PrivateRoute><Safe><StudentProfile /></Safe></PrivateRoute>} />
              <Route path="/admin/registration" element={<PrivateRoute><Safe><RegistrationPeriods /></Safe></PrivateRoute>} />
              <Route path="/admin/staff" element={<PrivateRoute><Safe><ManageStaff /></Safe></PrivateRoute>} />
              <Route path="/admin/assignments" element={<PrivateRoute><Safe><ManageAssignments /></Safe></PrivateRoute>} />
              <Route path="/admin/schedule-config" element={<PrivateRoute><Safe><ScheduleConfig /></Safe></PrivateRoute>} />
              <Route path="/admin/schedule" element={<PrivateRoute><Safe><ViewSchedule /></Safe></PrivateRoute>} />
              <Route path="/admin/import-pdf" element={<PrivateRoute><Safe><ImportPDF /></Safe></PrivateRoute>} />
              <Route path="/admin/export" element={<PrivateRoute><Safe><ExportData /></Safe></PrivateRoute>} />
              <Route path="/admin/audit-logs" element={<PrivateRoute><Safe><AuditLogs /></Safe></PrivateRoute>} />
              <Route path="/help" element={<PrivateRoute><Safe><Help /></Safe></PrivateRoute>} />
              <Route path="*" element={<Safe><NotFound /></Safe>} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </div>
    </CredentialGate>
  );
};

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <LanguageProvider>
          <FeedbackProvider>
            <AuthProvider>
              <Router>
                <AppInner />
              </Router>
            </AuthProvider>
          </FeedbackProvider>
          <Analytics />
        </LanguageProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
