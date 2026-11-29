import React, { createContext, useState, useContext, useEffect, useCallback } from 'react';
import {
  authAPI,
  clearCache,
  getAccessToken,
  setAccessToken,
  refreshAccessToken,
} from '../services/api';
import { queryClient } from '../services/queryClient';

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};

// Decode JWT payload without verifying signature (for instant UI render)
const decodeToken = (token) => {
  try {
    const payload = token.split('.')[1];
    return JSON.parse(atob(payload));
  } catch { return null; }
};

// ── Cached user profile helpers ───────────────────────────────────────────────
const USER_CACHE_KEY = 'hnu_user_profile';
const getCachedUser  = () => { try { return JSON.parse(localStorage.getItem(USER_CACHE_KEY)); } catch { return null; } };
const setCachedUser  = (u)  => { try { localStorage.setItem(USER_CACHE_KEY, JSON.stringify(u)); } catch {} };
const clearCachedUser = ()  => { try { localStorage.removeItem(USER_CACHE_KEY); } catch {} };

// ── Role helpers ──────────────────────────────────────────────────────────────
export const ROLES = {
  STUDENT:    'student',
  SUPERADMIN: 'superadmin',
  ADMIN:      'admin',
  DOCTOR:     'doctor',
  ASSISTANT:  'assistant',
};

export const isSuperAdmin  = (u) => u?.role === 'superadmin' || u?.role === 'admin';
export const isDoctor      = (u) => u?.role === 'doctor';
export const isAssistant   = (u) => u?.role === 'assistant';
export const isAnyAdmin    = (u) => ['admin','superadmin','doctor','assistant'].includes(u?.role);
export const isStudent     = (u) => u?.role === 'student';

export const canAccessCourse = (user, courseId) => {
  if (!user || !courseId) return false;
  if (isSuperAdmin(user)) return true;
  const assigned = (user.assignedCourses || []).map(c => (c._id || c).toString());
  return assigned.includes(courseId.toString());
};

export const AuthProvider = ({ children }) => {
  const [user, setUser]           = useState(null);
  const [loading, setLoading]     = useState(true);
  const [userReady, setUserReady] = useState(false);

  const clearSessionState = useCallback(() => {
    setAccessToken(null);
    clearCachedUser();
    try { sessionStorage.clear(); } catch {}
    clearCache();
    queryClient.clear();
    setUser(null);
    setUserReady(false);
  }, []);

  const loadUser = useCallback(async () => {
    try {
      const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 12000));
      const res = await Promise.race([authAPI.getMe(), timeout]);
      setCachedUser(res.data);
      setUser(res.data);
      setUserReady(true);
    } catch (err) {
      if (err.response?.status === 401) {
        clearSessionState();
      }
      setUserReady(true);
    }
  }, [clearSessionState]);

  useEffect(() => {
    let active = true;

    const bootstrapAuth = async () => {
      const token = getAccessToken();
      const cached = getCachedUser();

      if (!token) {
        if (cached && typeof refreshAccessToken === 'function') {
          try {
            const refreshed = await refreshAccessToken();
            if (refreshed && active) {
              setLoading(false);
              await loadUser();
              return;
            }
          } catch {
            clearSessionState();
          }
        }
        if (active) { setLoading(false); setUserReady(true); }
        return;
      }

      const decoded = decodeToken(token);
      if (!decoded || decoded.exp * 1000 <= Date.now()) {
        try {
          const refreshed = await refreshAccessToken();
          if (refreshed && active) {
            if (cached && cached.id) setUser(cached);
            setLoading(false);
            await loadUser();
            return;
          }
        } catch {
          clearSessionState();
          if (active) { setLoading(false); setUserReady(true); }
          return;
        }
      }

      if (cached && cached.id) {
        setUser(cached);
        setLoading(false);
        setUserReady(true);
        authAPI.getMe().then(res => {
          if (!active) return;
          setCachedUser(res.data);
          setUser(res.data);
        }).catch(err => {
          if (err.response?.status === 401 && active) {
            clearSessionState();
          }
        });
        return;
      }

      setUser(decoded);
      setLoading(false);
      await loadUser();
    };

    bootstrapAuth();
    return () => { active = false; };
  }, [loadUser, clearSessionState]);

  // Listen for token refresh / expiration events emitted by the axios interceptor
  useEffect(() => {
    const onRefreshed = (e) => {
      if (e.detail?.user) {
        setCachedUser(e.detail.user);
        setUser(e.detail.user);
        setUserReady(true);
      }
    };
    const onExpired = () => {
      clearSessionState();
    };
    window.addEventListener('hnu:token-refreshed', onRefreshed);
    window.addEventListener('hnu:auth-expired', onExpired);
    return () => {
      window.removeEventListener('hnu:token-refreshed', onRefreshed);
      window.removeEventListener('hnu:auth-expired', onExpired);
    };
  }, [clearSessionState]);

  const login = async (credentials) => {
    const res = await authAPI.login(credentials);
    setAccessToken(res.data.token);
    try { sessionStorage.clear(); } catch {}
    clearCache();
    queryClient.clear();
    setCachedUser(res.data.user);
    setUser(res.data.user);
    setUserReady(true);
    return res.data;
  };

  const completeSetup = (newToken, newUser) => {
    setAccessToken(newToken);
    clearCache();
    queryClient.clear();
    const u = { ...newUser, mustChangeCredentials: false };
    setCachedUser(u);
    setUser(u);
    setUserReady(true);
  };

  const logout = () => {
    try { authAPI.logout().catch(() => {}); } catch {}
    clearSessionState();
  };

  const register = async (userData) => {
    const res = await authAPI.register(userData);
    return res.data;
  };

  const value = {
    user, loading, userReady, login, register, logout, completeSetup,
    isSuperAdmin: isSuperAdmin(user),
    isDoctor:     isDoctor(user),
    isAssistant:  isAssistant(user),
    isAnyAdmin:   isAnyAdmin(user),
    isStudent:    isStudent(user),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
