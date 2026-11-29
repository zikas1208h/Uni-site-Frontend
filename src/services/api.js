import axios from 'axios';

const rawApiUrl =
  (typeof import.meta !== 'undefined' ? import.meta.env?.VITE_API_URL : undefined) ??
  (typeof process !== 'undefined' ? process.env?.REACT_APP_API_URL : undefined);

export const API_URL =
  typeof rawApiUrl === 'string' && rawApiUrl.trim() !== ''
    ? rawApiUrl.trim().replace(/\/+$/, '')
    : (typeof window !== 'undefined' &&
        window.location.hostname !== 'localhost' &&
        window.location.hostname !== '127.0.0.1'
        ? ''
        : 'http://localhost:5000');

let inMemoryAccessToken = null;
try {
  localStorage.removeItem('token');
} catch {}

export const getAccessToken = () => inMemoryAccessToken;

export const setAccessToken = (token) => {
  inMemoryAccessToken = token || null;
  try {
    localStorage.removeItem('token');
  } catch {}
};

const api = axios.create({
  baseURL: `${API_URL}/api`,
  timeout: 30000,
  withCredentials: true,
});

// ── Cache with in-flight deduplication + stale-while-revalidate ───────────────
const FRESH_TTL = 45_000;   // 45s — fully fresh
const STALE_TTL = 300_000;  // 5min — serve stale, revalidate in bg

const cache = new Map();
const inFlight = new Map();

const cachedGet = (key, fn) => {
  const hit = cache.get(key);
  const now = Date.now();
  if (hit) {
    const age = now - hit.ts;
    if (age < FRESH_TTL) return hit.promise;
    if (age < STALE_TTL) {
      if (!inFlight.has(key)) {
        const fresh = fn()
          .then((r) => {
            cache.set(key, { promise: Promise.resolve(r), ts: Date.now() });
            return r;
          })
          .catch((err) => {
            cache.delete(key);
            throw err;
          })
          .finally(() => {
            inFlight.delete(key);
          });
        inFlight.set(key, fresh);
        cache.set(key, { promise: fresh, ts: now });
      }
      return hit.promise;
    }
  }

  if (inFlight.has(key)) {
    return inFlight.get(key);
  }

  const promise = fn()
    .then((r) => {
      cache.set(key, { promise: Promise.resolve(r), ts: Date.now() });
      return r;
    })
    .catch((err) => {
      cache.delete(key);
      throw err;
    })
    .finally(() => {
      inFlight.delete(key);
    });

  inFlight.set(key, promise);
  cache.set(key, { promise, ts: now });
  return promise;
};

export const clearCache = (pattern) => {
  if (!pattern) {
    cache.clear();
    inFlight.clear();
    return;
  }
  for (const key of cache.keys()) {
    if (key.includes(pattern)) cache.delete(key);
  }
  for (const key of inFlight.keys()) {
    if (key.includes(pattern)) inFlight.delete(key);
  }
};

// ── Authenticated file download helper (no ?token= query strings) ────────────
export const downloadFile = async (endpoint, fallbackName = 'download') => {
  const sep = endpoint.includes('?') ? '&' : '?';
  const res = await api.get(`${endpoint}${sep}resolve=1`);
  if (res.data?.url) {
    window.open(res.data.url, '_blank', 'noopener,noreferrer');
    return;
  }
  const blobRes = await api.get(endpoint, { responseType: 'blob' });
  const blobUrl = URL.createObjectURL(blobRes.data);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = res.data?.fileName || fallbackName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(blobUrl);
};

// ── sessionStorage stale-while-revalidate ────────────────────────────────────
export const pageCache = async (key, fetcher, onUpdate) => {
  const SK = `pc:${key}`;
  try {
    const raw = sessionStorage.getItem(SK);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (onUpdate) onUpdate(parsed, false);
      fetcher()
        .then((fresh) => {
          try { sessionStorage.setItem(SK, JSON.stringify(fresh)); } catch {}
          if (onUpdate) onUpdate(fresh, true);
        })
        .catch(() => {});
      return parsed;
    }
  } catch {}
  const fresh = await fetcher();
  try { sessionStorage.setItem(SK, JSON.stringify(fresh)); } catch {}
  if (onUpdate) onUpdate(fresh, true);
  return fresh;
};

// ── Silent HttpOnly refresh + jittered backoff retry for GET/HEAD requests ──
let refreshPromise = null;

export const refreshAccessToken = () => {
  if (refreshPromise) return refreshPromise;
  refreshPromise = axios
    .post(`${API_URL}/api/auth/refresh`, {}, { withCredentials: true, timeout: 15000 })
    .then((res) => {
      const nextToken = res.data?.token;
      if (nextToken) {
        setAccessToken(nextToken);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('hnu:token-refreshed', { detail: res.data }));
        }
      }
      return nextToken || null;
    })
    .finally(() => {
      refreshPromise = null;
    });
  return refreshPromise;
};

api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const config = err.config;
    if (!config) return Promise.reject(err);

    const status = err.response?.status;
    const reqUrl = String(config.url || '');
    const isAuthEndpoint =
      reqUrl.includes('/auth/login') ||
      reqUrl.includes('/auth/register') ||
      reqUrl.includes('/auth/refresh');

    if (status === 401 && !isAuthEndpoint && !config.__isRetryAfterRefresh) {
      config.__isRetryAfterRefresh = true;
      try {
        const freshToken = await refreshAccessToken();
        if (freshToken) {
          config.headers = config.headers || {};
          config.headers.Authorization = `Bearer ${freshToken}`;
          return api(config);
        }
      } catch {
        setAccessToken(null);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('hnu:auth-expired'));
        }
      }
      return Promise.reject(err);
    }

    const method = (config.method || 'get').toLowerCase();
    if (method !== 'get' && method !== 'head') {
      return Promise.reject(err);
    }

    const attempt = config.__retryCount || 0;

    // Rate limited — honor short Retry-After once with random jitter
    if (status === 429 && attempt === 0) {
      const retryAfterSec = parseInt(err.response?.headers?.['retry-after'], 10);
      if (!Number.isNaN(retryAfterSec) && retryAfterSec <= 10) {
        config.__retryCount = attempt + 1;
        const waitMs = retryAfterSec * 1000 + Math.floor(Math.random() * 1000);
        await new Promise((r) => setTimeout(r, waitMs));
        return api(config);
      }
      return Promise.reject(err);
    }

    const isTransient = !err.response || status === 502 || status === 503 || status === 504;
    if (!isTransient || attempt >= 2) {
      return Promise.reject(err);
    }

    config.__retryCount = attempt + 1;
    const delayMs = Math.min(8000, 700 * Math.pow(2, attempt) + Math.floor(Math.random() * 900));
    await new Promise((r) => setTimeout(r, delayMs));
    return api(config);
  }
);

// ── Token injection ──────────────────────────────────────────────────────────
api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Auth APIs
export const authAPI = {
  login:            (credentials) => api.post('/auth/login', credentials),
  register:         (userData)    => api.post('/auth/register', userData),
  refresh:          ()            => api.post('/auth/refresh', {}),
  logout:           ()            => api.post('/auth/logout', {}),
  getMe:            ()            => cachedGet('auth:me', () => api.get('/auth/me')),
  getAuditLogs:     (params)      => api.get('/auth/audit-logs', { params }),
  sendOtp:          (newEmail)    => api.post('/auth/send-otp', { newEmail }),
  verifyOtp:        (otp)         => api.post('/auth/verify-otp', { otp }),
  setupCredentials: (data)        => api.post('/auth/setup-credentials', data),
  forgotPassword:   (data)        => api.post('/auth/forgot-password', data),
  resetPassword:    (data)        => api.post('/auth/reset-password', data),
};

// Dashboard stats (cached & deduplicated across mounts)
export const dashboardAPI = {
  getStats:        () => cachedGet('dashboard:stats', () => api.get('/dashboard/stats')),
  getStudentStats: () => cachedGet('dashboard:student-stats', () => api.get('/dashboard/student-stats')),
};

// Student APIs
export const studentAPI = {
  getProfile:              ()         => cachedGet('student:profile', () => api.get('/students/profile')),
  updateProfile:           (data)     => { clearCache('student'); return api.put('/students/profile', data); },
  uploadProfilePicture:    (formData) => { clearCache('student'); return api.post('/students/profile/picture', formData, { headers: { 'Content-Type': 'multipart/form-data' } }); },
  getAllStudents:          (params)   => (params && Object.keys(params).length > 0
    ? api.get('/students', { params })
    : cachedGet('students:all', () => api.get('/students'))),
  getStudentById:          (id)       => cachedGet(`student:${id}`, () => api.get(`/students/${id}`)),
  updateStudent:           (id, data) => { clearCache('student'); return api.put(`/students/${id}`, data); },
  addCourseToStudent:      (id, cid)  => { clearCache('student'); clearCache('courses'); clearCache('dashboard'); return api.post(`/students/${id}/courses/${cid}`); },
  removeCourseFromStudent: (id, cid)  => { clearCache('student'); clearCache('courses'); clearCache('dashboard'); return api.delete(`/students/${id}/courses/${cid}`); },
  resetPassword:           (id, pw)   => api.post(`/students/${id}/reset-password`, { password: pw }),
  changePassword:          (data)     => api.post('/students/profile/change-password', data),
};

// Course APIs
export const courseAPI = {
  getAllCourses:        ()           => cachedGet('courses:all',         () => api.get('/courses')),
  getEnrolledCourses:   ()           => cachedGet('courses:enrolled',    () => api.get('/courses/enrolled')),
  getCourseById:        (id)         => cachedGet(`course:${id}`,      () => api.get(`/courses/${id}`)),
  enrollInCourse:       (id)         => { clearCache('courses'); clearCache('grades'); clearCache('dashboard'); return api.post(`/courses/${id}/enroll`); },
  createCourse:         (data)       => { clearCache('courses'); clearCache('dashboard'); return api.post('/courses', data); },
  updateCourse:         (id, data)   => { clearCache('courses'); return api.put(`/courses/${id}`, data); },
  deleteCourse:         (id)       => { clearCache('courses'); clearCache('dashboard'); return api.delete(`/courses/${id}`); },
  setCourseStatus:      (id, status) => { clearCache('courses'); clearCache('dashboard'); return api.patch(`/courses/${id}/status`, { status }); },
  getCreditEligibility: ()           => cachedGet('courses:eligibility', () => api.get('/courses/eligibility/credit-hours')),
};

// Grade APIs
export const gradeAPI = {
  getStudentGrades:     ()     => cachedGet('grades:student',            () => api.get('/grades/student')),
  getGPA:               ()     => cachedGet('grades:gpa',                () => api.get('/grades/gpa')),
  getStatistics:        ()     => cachedGet('grades:stats',              () => api.get('/grades/statistics')),
  getMyStatistics:      ()     => cachedGet('grades:my-stats',           () => api.get('/grades/statistics/my-courses')),
  getGradeByCourse:     (id)   => cachedGet(`grades:course:${id}`,     () => api.get(`/grades/course/${id}`)),
  getStudentGradesById: (id)   => cachedGet(`grades:by-student:${id}`, () => api.get(`/grades/admin/student/${id}`)),
  saveSemesterGrade:    (data) => { clearCache('grades'); clearCache('dashboard'); return api.post('/grades/semester', data); },
  gradeClasswork:       (assignmentId, studentId, score, meta = {}) => {
    clearCache('grades');
    clearCache('dashboard');
    return api.patch(`/grades/classwork/${assignmentId}/student/${studentId}`, { score, ...meta });
  },
  addManualClasswork:   (data) => { clearCache('grades'); clearCache('dashboard'); return api.post('/grades/classwork/manual', data); },
  addGrade:             (data) => { clearCache('grades'); clearCache('dashboard'); return api.post('/grades', data); },
  deleteGrade:          (id)   => { clearCache('grades'); clearCache('dashboard'); return api.delete(`/grades/${id}`); },
};

// Material APIs
export const materialAPI = {
  getMaterialsByCourse: (id)       => cachedGet(`materials:course:${id}`, () => api.get(`/materials/course/${id}`)),
  getMyMaterials:       ()         => cachedGet('materials:my', () => api.get('/materials/my-materials')),
  getAllMaterials:      (params)   => (params && Object.keys(params).length > 0
    ? api.get('/materials/all', { params })
    : cachedGet('materials:all', () => api.get('/materials/all'))),
  getMaterialById:      (id)       => cachedGet(`material:${id}`, () => api.get(`/materials/${id}`)),
  uploadMaterial:       (fd)       => { clearCache('materials'); clearCache('dashboard'); return api.post('/materials', fd, { headers: { 'Content-Type': 'multipart/form-data' } }); },
  updateMaterial:       (id, data) => { clearCache('materials'); return api.put(`/materials/${id}`, data); },
  deleteMaterial:       (id)       => { clearCache('materials'); clearCache('dashboard'); return api.delete(`/materials/${id}`); },
};

// Staff Management APIs
export const staffAPI = {
  getAll:        ()         => cachedGet('staff:all', () => api.get('/auth/staff')),
  create:        (data)     => { clearCache('staff'); clearCache('dashboard'); return api.post('/auth/staff', data); },
  update:        (id, data) => { clearCache('staff'); return api.put(`/auth/staff/${id}`, data); },
  remove:        (id)       => { clearCache('staff'); clearCache('dashboard'); return api.delete(`/auth/staff/${id}`); },
  semesterReset: ()         => api.post('/auth/staff/semester-reset'),
};

// Registration Period APIs
export const registrationAPI = {
  getCurrentSemester: ()         => cachedGet('registration:semester', () => api.get('/registration/current-semester')),
  getActivePeriod:    ()         => cachedGet('registration:active',   () => api.get('/registration/active')),
  getAllPeriods:      ()         => cachedGet('registration:all',      () => api.get('/registration')),
  getCoursesByYear:   (params)   => api.get('/registration/courses-by-year', { params }),
  createPeriod:       (data)     => { clearCache('registration'); return api.post('/registration', data); },
  updatePeriod:       (id, data) => { clearCache('registration'); return api.put(`/registration/${id}`, data); },
  togglePeriod:       (id)       => { clearCache('registration'); return api.patch(`/registration/${id}/toggle`); },
  deletePeriod:       (id)       => { clearCache('registration'); return api.delete(`/registration/${id}`); },
};

// Assignment APIs
export const assignmentAPI = {
  getMyAssignments:    ()     => cachedGet('assignments:my',    () => api.get('/assignments/my')),
  getStaffAssignments: (params) => (params && Object.keys(params).length > 0
    ? api.get('/assignments/staff', { params })
    : cachedGet('assignments:staff', () => api.get('/assignments/staff'))),
  getById:             (id)   => cachedGet(`assignment:${id}`, () => api.get(`/assignments/${id}`)),
  create:              (fd)   => { clearCache('assignment'); return api.post('/assignments', fd, { headers: { 'Content-Type': 'multipart/form-data' } }); },
  update:              (id, fd) => { clearCache('assignment'); return api.put(`/assignments/${id}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } }); },
  delete:              (id)   => { clearCache('assignment'); return api.delete(`/assignments/${id}`); },
  getDownloadUrl:      (id)   => `${API_URL}/api/assignments/download/${id}`,
  getCourseComponents: (courseId) => api.get(`/assignments/course/${courseId}/components`),
  gradeStudent:        (assignmentId, studentId, score) => api.patch(`/assignments/${assignmentId}/grade-student`, { studentId, score }),
};

// Submission APIs
export const submissionAPI = {
  submit: (assignmentId, file) => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('assignmentId', assignmentId);
    return api.post('/submissions', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
  getMySubmission:   (id)           => api.get(`/submissions/my/${id}`),
  getByAssignment:   (id)           => api.get(`/submissions/assignment/${id}`),
  saveFeedback:      (id, data)     => api.patch(`/submissions/${id}/feedback`, data),
  getDownloadUrl:    (id)           => `${API_URL}/api/submissions/download/${id}`,
  getDownloadAllUrl: (assignmentId) => `${API_URL}/api/submissions/assignment/${assignmentId}/download-all`,
  markAllReviewed:   (assignmentId) => api.patch(`/submissions/assignment/${assignmentId}/grade-all`),
};

// Notification APIs
export const notificationAPI = {
  getAll:         ()   => api.get('/notifications'),
  getUnreadCount: ()   => api.get('/notifications/unread-count'),
  markRead:       (id) => api.patch(`/notifications/${id}/read`),
  markAllRead:    ()   => api.patch('/notifications/read-all'),
  delete:         (id) => api.delete(`/notifications/${id}`),
};

// Schedule APIs
export const scheduleAPI = {
  getMySchedule:      ()             => cachedGet('schedule:me',      () => api.get('/schedule/me')),
  generateMySchedule: ()             => { clearCache('schedule'); return api.post('/schedule/generate/me'); },
  getStudentSchedule: (id)           => cachedGet(`schedule:${id}`, () => api.get(`/schedule/${id}`)),
  generateForStudent: (id)           => { clearCache('schedule'); return api.post(`/schedule/generate/${id}`); },
  generateAll:        ()             => api.post('/schedule/generate-all'),
  generateMaster:     (params)       => { clearCache('schedule'); return api.post('/schedule/generate-master', params || {}); },
  getMaster:          ()             => cachedGet('schedule:master',  () => api.get('/schedule/master')),
  deleteMaster:       ()             => { clearCache('schedule'); return api.delete('/schedule/master'); },
  getVenues:          ()             => cachedGet('schedule:venues',  () => api.get('/schedule/venues')),
  getGroupSchedule:   (group, sec)   => api.get(`/schedule/group/${group}/${sec}`),
  forceGroupSchedule: (group, sec)   => { clearCache('schedule'); return api.post(`/schedule/force-group/${group}/${sec}`); },
  getMyStaffSchedule: ()             => api.get('/schedule/staff/me'),
  getStaffSchedule:   (id)           => api.get(`/schedule/staff/${id}`),
  getStaffList:       ()             => api.get('/schedule/staff-list'),
  forceStaffAll:      ()             => { clearCache('schedule'); return api.post('/schedule/force-staff-all'); },
  getConfig:          ()             => cachedGet('schedule:config',  () => api.get('/schedule/config')),
  saveConfig:         (data)         => { clearCache('schedule'); return api.put('/schedule/config', data); },
  getCourseStaff:     ()             => cachedGet('schedule:course-staff', () => api.get('/schedule/course-staff')),
  setCourseStaff:     (courseId, d)  => { clearCache('schedule'); return api.put(`/schedule/course-staff/${courseId}`, d); },
};

// Import PDF APIs
export const importAPI = {
  preview: (fd) => api.post('/import/preview', fd, { headers: { 'Content-Type': 'multipart/form-data' } }),
  apply:   (fd) => api.post('/import', fd, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 60000 }),
};

// Export Center APIs
export const exportAPI = {
  getMeta:  ()       => api.get('/export/meta'),
  preview:  (params) => api.get('/export/preview', { params }),
  getData:  (params) => api.get('/export/data', { params, timeout: 60000 }),
  download: (params) => api.get('/export/download', { params, responseType: 'blob', timeout: 60000 }),
};

export const quizAPI = {
  getMyQuizzes: () => api.get('/quizzes/my'),
  getStaffQuizzes: () => api.get('/quizzes/staff'),
  create: (data) => api.post('/quizzes', data),
  update: (id, data) => api.put(`/quizzes/${id}`, data),
  delete: (id) => api.delete(`/quizzes/${id}`),
  getAttempts: (id) => api.get(`/quizzes/${id}/attempts`),
  start: (id) => api.post(`/quizzes/${id}/start`),
  autosave: (attemptId, data) => api.patch(`/quizzes/attempts/${attemptId}/autosave`, data),
  reportViolation: (attemptId, data) => api.post(`/quizzes/attempts/${attemptId}/violation`, data),
  submit: (attemptId, data) => api.post(`/quizzes/attempts/${attemptId}/submit`, data),
};

export default api;
