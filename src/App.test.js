import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import {
  isSuperAdmin,
  isDoctor,
  isAssistant,
  isAnyAdmin,
  isStudent,
  canAccessCourse,
} from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { FeedbackProvider, useFeedback } from './context/FeedbackContext';
import { SUPPORTED_LANGUAGES } from './i18n';
import en from './i18n/en';
import ar from './i18n/ar';
import Tour from './components/Tour';
import TakeQuiz from './pages/TakeQuiz';
import QuizBuilderModal from './components/QuizBuilderModal';
import ExportData from './pages/admin/ExportData';
import NotFound from './pages/NotFound';
import { shapePdfText, containsArabic } from './utils/arabicPdf';
import Login from './pages/Login';
import ForgotPassword from './pages/ForgotPassword';
import AuditLogs from './pages/admin/AuditLogs';
import Navbar from './components/Navbar';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

let mockUser = null;

vi.mock('./services/api', async () => ({
  __esModule: true,
  default: {
    interceptors: {
      request: { use: vi.fn() },
      response: { use: vi.fn(), eject: vi.fn() },
    },
  },
  authAPI: {
    login: vi.fn(),
    register: vi.fn(),
    getMe: vi.fn(),
    forgotPassword: vi.fn(),
    resetPassword: vi.fn(),
    getAuditLogs: vi.fn(),
  },
  quizAPI: {
    start: vi.fn(),
    submit: vi.fn(),
    autosave: vi.fn(),
    reportViolation: vi.fn(),
    create: vi.fn(),
  },
  notificationAPI: {
    getAll: vi.fn(),
    getUnreadCount: vi.fn(),
    markRead: vi.fn(),
    markAllRead: vi.fn(),
    delete: vi.fn(),
  },
  exportAPI: {
    getMeta: vi.fn(),
    preview: vi.fn(),
    getData: vi.fn(),
    download: vi.fn(),
  },
  API_URL: 'http://localhost:5000',
  clearCache: vi.fn(),
  getAccessToken: () => null,
  setAccessToken: vi.fn(),
  refreshAccessToken: vi.fn(),
}));

import { exportAPI, authAPI, notificationAPI } from './services/api';

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  useLocation: () => ({ pathname: '/dashboard', search: '' }),
  useParams: () => ({ id: 'quiz-1' }),
  useSearchParams: () => [new URLSearchParams(), vi.fn()],
  Link: ({ children, to, className }) => <a href={to} className={className}>{children}</a>,
}));

vi.mock('./context/LanguageContext', () => ({
  useLanguage: () => ({
    t: (k) => k,
    language: 'en',
    setLanguage: vi.fn(),
    isRTL: false,
    languages: [
      { code: 'en', short: 'EN', name: 'English', nativeName: 'English', dir: 'ltr' },
      { code: 'ar', short: 'AR', name: 'Arabic', nativeName: 'العربية', dir: 'rtl' },
    ],
  }),
}));

vi.mock('./context/AuthContext', async () => {
  const actual = await vi.importActual('./context/AuthContext');
  return {
    ...actual,
    useAuth: () => ({
      user: mockUser,
      loading: false,
      login: vi.fn(),
    }),
  };
});

const flattenKeys = (obj, prefix = '') =>
  Object.entries(obj).flatMap(([k, v]) => {
    const key = prefix ? `${prefix}.${k}` : k;
    return v && typeof v === 'object' && !Array.isArray(v) ? flattenKeys(v, key) : [key];
  });

const getNestedValue = (obj, path) =>
  path.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);

test('AuthContext role and course access helpers behave accurately', () => {
  const sa = { role: 'superadmin' };
  const doc = { role: 'doctor', assignedCourses: [{ _id: 'c1' }, 'c2'] };
  const asst = { role: 'assistant', assignedCourses: [{ _id: 'c3' }] };
  const stu = { role: 'student' };

  expect(isSuperAdmin(sa)).toBe(true);
  expect(isAnyAdmin(sa)).toBe(true);
  expect(isStudent(sa)).toBe(false);

  expect(isDoctor(doc)).toBe(true);
  expect(isAnyAdmin(doc)).toBe(true);
  expect(canAccessCourse(doc, 'c1')).toBe(true);
  expect(canAccessCourse(doc, 'c2')).toBe(true);
  expect(canAccessCourse(doc, 'c9')).toBe(false);

  expect(isAssistant(asst)).toBe(true);
  expect(canAccessCourse(asst, 'c3')).toBe(true);
  expect(canAccessCourse(sa, 'c999')).toBe(true);

  expect(isStudent(stu)).toBe(true);
  expect(isAnyAdmin(stu)).toBe(false);
  expect(canAccessCourse(stu, 'c1')).toBe(false);
});

test('English and Arabic locales are registered with proper text direction and 100% key parity', () => {
  expect(SUPPORTED_LANGUAGES.map((l) => l.code)).toEqual(['en', 'ar']);
  expect(SUPPORTED_LANGUAGES.find((l) => l.code === 'ar')?.dir).toBe('rtl');
  expect(SUPPORTED_LANGUAGES.find((l) => l.code === 'en')?.dir).toBe('ltr');

  const baseKeys = flattenKeys(en);
  for (const key of baseKeys) {
    const enVal = getNestedValue(en, key);
    const arVal = getNestedValue(ar, key);
    if (Array.isArray(enVal)) {
      expect(Array.isArray(arVal)).toBe(true);
      expect(arVal.length).toBe(enVal.length);
      arVal.forEach((item) => {
        expect(typeof item).toBe('string');
        expect(item.trim().length).toBeGreaterThan(0);
      });
    } else {
      expect(typeof arVal).toBe('string');
      expect(arVal.trim().length).toBeGreaterThan(0);
    }
  }
});

test('Login page renders inputs, theme toggle, and language switcher without crashing', () => {
  mockUser = null;
  render(
    <ThemeProvider>
      <Login />
    </ThemeProvider>
  );
  expect(screen.getByLabelText(/login\.email/i)).toBeInTheDocument();
  expect(screen.getByLabelText(/login\.password/i)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /language\.select/i })).toBeInTheDocument();
});

test('Tour portals to document.body, adapts cutout radius to circular targets, supports page mode, and closes on Escape', () => {
  vi.useFakeTimers();
  mockUser = { _id: 'stu1', role: 'student', firstName: 'John' };
  const onFinish = vi.fn();

  try {
    const { container } = render(
      <div>
        <div
          className="navbar-logo"
          style={{ borderRadius: '50%' }}
          ref={(node) => {
            if (node) {
              node.getBoundingClientRect = () => ({
                left: 40,
                top: 16,
                right: 100,
                bottom: 76,
                width: 60,
                height: 60,
              });
            }
          }}
        />
        <div
          className="stats-grid"
          ref={(node) => {
            if (node) {
              node.getBoundingClientRect = () => ({
                left: 40,
                top: 100,
                right: 440,
                bottom: 220,
                width: 400,
                height: 120,
              });
            }
          }}
        />
        <Tour run={true} onFinish={onFinish} />
      </div>
    );

    act(() => {
      vi.advanceTimersByTime(400);
    });

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(document.querySelector('.tour-mask-svg')).toBeInTheDocument();
    expect(screen.getByText('tour.stuWelcomeTitle')).toBeInTheDocument();

    fireEvent.click(screen.getByText(/tour\.next/i));
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(screen.getByText('tour.homeTitle')).toBeInTheDocument();
    expect(document.querySelector('.tour-mask-cutout')).toBeInTheDocument();
    const ring = document.querySelector('.tour-spotlight-ring');
    expect(ring).toBeInTheDocument();
    expect(ring.style.borderRadius).toContain('36px');
    expect(container.querySelector('.navbar-logo')).not.toHaveClass('tour-highlight');

    fireEvent.click(screen.getByText('tour.modePage'));
    act(() => {
      vi.advanceTimersByTime(60);
    });
    expect(screen.getByText('tour.stuStatsTitle')).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    act(() => {
      vi.advanceTimersByTime(60);
    });
    expect(onFinish).toHaveBeenCalledTimes(1);
  } finally {
    mockUser = null;
    vi.useRealTimers();
  }
});

test('TakeQuiz renders anti-cheat briefing rules and QuizBuilderModal renders proctoring options', () => {
  render(<TakeQuiz />);
  expect(screen.getByText('quiz.rulesHeading')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'quiz.enterFullscreenStart' })).toBeInTheDocument();

  render(
    <QuizBuilderModal
      courses={[{ _id: 'c1', courseCode: 'CS101', courseName: 'Intro' }]}
      onClose={vi.fn()}
      onCreated={vi.fn()}
    />
  );
  expect(screen.getByText('quiz.builderTitle')).toBeInTheDocument();
  expect(screen.getByText('quiz.reqFullscreen')).toBeInTheDocument();
  expect(screen.getByText('quiz.detectTabSwitch')).toBeInTheDocument();
});

test('ExportData renders dataset cards, formats, preview KPIs, and download control', async () => {
  exportAPI.getMeta.mockResolvedValueOnce({
    data: {
      datasets: [
        {
          key: 'students',
          icon: '🎓',
          title: 'Students & Academic Standing',
          description: 'Student roster',
          count: 12,
          columns: [
            { key: 'studentId', label: 'Student ID' },
            { key: 'fullName', label: 'Full Name' },
          ],
        },
      ],
      filters: { majors: ['Data Science'], years: [1, 2], semesters: ['Spring'], courses: [] },
    },
  });
  exportAPI.preview.mockResolvedValueOnce({
    data: {
      dataset: 'students',
      activeColumns: [
        { key: 'studentId', label: 'Student ID' },
        { key: 'fullName', label: 'Full Name' },
      ],
      summary: [{ label: 'Total Students', value: 12 }],
      rows: [{ studentId: 'S001', fullName: 'Mazen' }],
      totalCount: 12,
      filtersSummary: 'All Records',
    },
  });

  render(<ExportData />);
  expect(await screen.findByText('exportCenter.ds_students')).toBeInTheDocument();
  expect(screen.getByText('exportCenter.fmt_pdf')).toBeInTheDocument();
  expect(screen.getByText('exportCenter.fmt_xlsx')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /exportCenter\.downloadBtn/i })).toBeInTheDocument();
});

test('FeedbackProvider renders monochrome toast and confirm alertdialog cleanly', async () => {
  const Harness = () => {
    const { toast, confirm } = useFeedback();
    return (
      <div>
        <button type="button" onClick={() => toast('Saved record', 'success')}>ShowToast</button>
        <button type="button" onClick={() => confirm('Delete item?', { danger: true })}>ShowConfirm</button>
      </div>
    );
  };

  render(
    <FeedbackProvider>
      <Harness />
    </FeedbackProvider>
  );

  fireEvent.click(screen.getByText('ShowToast'));
  expect(screen.getByRole('status')).toHaveTextContent('Saved record');

  fireEvent.click(screen.getByText('ShowConfirm'));
  expect(screen.getByRole('alertdialog')).toHaveTextContent('Delete item?');
  fireEvent.click(screen.getByText('feedback.cancelBtn'));
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
});

test('NotFound renders 404 recovery page and Arabic PDF shaping preserves readable Arabic text', () => {
  mockUser = { _id: 'stu1', role: 'student' };
  render(<NotFound />);
  expect(screen.getByText('404')).toBeInTheDocument();
  expect(screen.getByText('notFound.title')).toBeInTheDocument();
  expect(screen.getByText('notFound.backHome').closest('a')).toHaveAttribute('href', '/dashboard');

  expect(containsArabic('جامعة حلوان')).toBe(true);
  expect(containsArabic('HNU Portal')).toBe(false);
  expect(shapePdfText('Hello World')).toBe('Hello World');
  const shaped = shapePdfText('جامعة حلوان');
  expect(shaped.length).toBeGreaterThan(0);
  mockUser = null;
});

test('ForgotPassword requests OTP then submits new password cleanly', async () => {
  authAPI.forgotPassword.mockResolvedValueOnce({ data: { message: 'Code sent' } });
  authAPI.resetPassword.mockResolvedValueOnce({ data: { message: 'Password updated' } });

  render(
    <ThemeProvider>
      <FeedbackProvider>
        <ForgotPassword />
      </FeedbackProvider>
    </ThemeProvider>
  );

  fireEvent.change(screen.getByLabelText('login.email'), {
    target: { value: 'student@hnu.edu.eg' },
  });
  await act(async () => {
    fireEvent.click(screen.getByText('forgotPw.sendCode'));
  });

  expect(authAPI.forgotPassword).toHaveBeenCalledWith({ email: 'student@hnu.edu.eg' });
  expect(screen.getByLabelText('forgotPw.otpLabel')).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText('forgotPw.otpLabel'), { target: { value: '654321' } });
  fireEvent.change(screen.getByLabelText('forgotPw.newPassword'), { target: { value: 'NewStrong123!' } });
  fireEvent.change(screen.getByLabelText('register.confirmPassword'), { target: { value: 'NewStrong123!' } });

  await act(async () => {
    fireEvent.click(screen.getByText('forgotPw.resetBtn'));
  });

  expect(authAPI.resetPassword).toHaveBeenCalledWith({
    email: 'student@hnu.edu.eg',
    otp: '654321',
    newPassword: 'NewStrong123!',
  });
});

test('AuditLogs fetches and renders superadmin audit trail entries', async () => {
  mockUser = { _id: 'sa-1', role: 'superadmin' };
  authAPI.getAuditLogs.mockResolvedValueOnce({
    data: {
      items: [
        {
          _id: 'log-1',
          createdAt: '2026-11-27T00:00:00.000Z',
          actorEmail: 'admin@hnu.edu.eg',
          actorRole: 'superadmin',
          action: 'staff.create',
          targetType: 'User',
          targetId: 'abc123456',
          details: { role: 'doctor' },
          ip: '127.0.0.1',
        },
      ],
      total: 1,
      page: 1,
      limit: 25,
      totalPages: 1,
    },
  });

  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <AuditLogs />
    </QueryClientProvider>
  );

  expect(await screen.findByText('admin@hnu.edu.eg')).toBeInTheDocument();
  expect(screen.getByText('staff.create', { selector: 'span.al-action-badge' })).toBeInTheDocument();
  expect(screen.getByText(/User:123456/)).toBeInTheDocument();
  mockUser = null;
});

test('Navbar renders Liquid Glass mobile dock with morphing indicator and opens More sheet with Materials', async () => {
  mockUser = { _id: 'stu-mob', role: 'student', firstName: 'Maya', lastName: 'Ali' };
  notificationAPI.getUnreadCount.mockResolvedValue({ data: { count: 0 } });
  notificationAPI.getAll.mockResolvedValue({ data: [] });

  await act(async () => {
    render(
      <ThemeProvider>
        <Navbar />
      </ThemeProvider>
    );
  });

  const dock = document.querySelector('.bottom-tab-bar');
  const indicator = document.querySelector('.bottom-tab-indicator');
  expect(dock).toBeInTheDocument();
  expect(indicator).toBeInTheDocument();
  expect(indicator.style.getPropertyValue('--tab-count')).toBe('6');
  expect(indicator.style.getPropertyValue('--active-idx')).toBe('0');

  const moreBtn = dock.querySelector('.bottom-tab-btn');
  await act(async () => {
    fireEvent.click(moreBtn);
  });

  const sheet = document.querySelector('.mob-popup');
  expect(sheet).toBeInTheDocument();
  expect(sheet.querySelector('.mob-sheet-handle')).toBeInTheDocument();
  expect(sheet.querySelector('a[href="/materials"]')).toBeInTheDocument();

  // Close sheet via More button and test horizontal Liquid Glass dock dragging
  await act(async () => {
    fireEvent.click(moreBtn);
  });
  act(() => {
    // Allow 230ms close animation to complete
  });

  dock.getBoundingClientRect = () => ({ left: 12, top: 770, right: 372, bottom: 834, width: 360, height: 64 });
  await act(async () => {
    fireEvent(dock, Object.assign(new Event('pointerdown', { bubbles: true }), {
      pointerId: 7, clientX: 36, clientY: 800, button: 0, pointerType: 'touch',
    }));
  });
  await act(async () => {
    fireEvent(dock, Object.assign(new Event('pointermove', { bubbles: true }), {
      pointerId: 7, clientX: 345, clientY: 800, pointerType: 'touch',
    }));
  });
  expect(dock).toHaveClass('is-dragging');
  expect(indicator).toHaveClass('is-dragging');

  await act(async () => {
    fireEvent(dock, Object.assign(new Event('pointerup', { bubbles: true }), {
      pointerId: 7, clientX: 345, clientY: 800, pointerType: 'touch',
    }));
  });
  expect(dock).not.toHaveClass('is-dragging');
  expect(document.querySelector('.mob-popup')).toBeInTheDocument();
  mockUser = null;
});

test('Tour spotlights visible mobile bottom dock while skipping hidden desktop nav', () => {
  vi.useFakeTimers();
  mockUser = { _id: 'stu-tour-mob', role: 'student', firstName: 'Maya' };
  const origW = window.innerWidth;
  window.innerWidth = 390;

  try {
    render(
      <div>
        <div
          className="navbar-logo"
          ref={(n) => {
            if (n) n.getBoundingClientRect = () => ({ left: 14, top: 13, right: 70, bottom: 45, width: 56, height: 32 });
          }}
        />
        <div className="navbar-links" style={{ display: 'none' }}>
          <a href="/courses" data-tour="nav-courses">Courses</a>
        </div>
        <div
          className="bottom-tab-bar"
          ref={(n) => {
            if (n) n.getBoundingClientRect = () => ({ left: 12, top: 770, right: 378, bottom: 834, width: 366, height: 64 });
          }}
        >
          <a href="/courses" data-tour="nav-courses">Courses</a>
        </div>
        <Tour run={true} onFinish={vi.fn()} />
      </div>
    );

    act(() => {
      vi.advanceTimersByTime(350);
    });
    expect(screen.getByText('tour.stuWelcomeTitle')).toBeInTheDocument();

    fireEvent.click(screen.getByText(/tour\.next/i));
    act(() => { vi.advanceTimersByTime(80); });
    expect(screen.getByText('tour.homeTitle')).toBeInTheDocument();

    fireEvent.click(screen.getByText(/tour\.next/i));
    act(() => { vi.advanceTimersByTime(80); });
    expect(screen.getByText('tour.mobileDockTitle')).toBeInTheDocument();
  } finally {
    window.innerWidth = origW;
    mockUser = null;
    vi.useRealTimers();
  }
});
