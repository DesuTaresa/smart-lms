'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, getToken, setToken } from '@/lib/api';
import { LangCode, ManagementDict, translations } from '@/lib/i18n';

export type ManagementRole = 'TRAINER' | 'ADMIN' | 'SUPER_ADMIN';

export interface ManagementUser {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  role: ManagementRole;
  language: LangCode;
  permissions: string[];
  trainerProfile?: {
    id: string;
    experienceYears: number;
    specialization: string;
    bio: string;
    isAvailable: boolean;
    skills: Array<{ skillId: string; proficiencyLevel: string; yearsUsed: number; skill: { id: string; name: string } }>;
  } | null;
}

interface AuthContextValue {
  user: ManagementUser | null;
  loading: boolean;
  lang: LangCode;
  theme: 'light' | 'dark';
  t: ManagementDict;
  toggleTheme: () => void;
  hasPermission: (code: string) => boolean;
  setLanguage: (code: LangCode) => Promise<void>;
  refreshUser: () => Promise<void>;
  loginSuccess: (token: string, user: ManagementUser) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const LANG_STORAGE_KEY = 'smart_lms_mgmt_lang';
const THEME_STORAGE_KEY = 'smart_lms_mgmt_theme';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<ManagementUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [lang, setLang] = useState<LangCode>('EN');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  useEffect(() => {
    const saved = localStorage.getItem(LANG_STORAGE_KEY) as LangCode | null;
    if (saved === 'EN' || saved === 'OM' || saved === 'AM') setLang(saved);
    const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
    if (savedTheme === 'dark') {
      setTheme('dark');
      document.documentElement.classList.add('dark');
    }
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      localStorage.setItem(THEME_STORAGE_KEY, next);
      document.documentElement.classList.toggle('dark', next === 'dark');
      return next;
    });
  };

  const refreshUser = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await apiRequest<ManagementUser>('/auth/me');
      if (me.role !== 'TRAINER' && me.role !== 'ADMIN' && me.role !== 'SUPER_ADMIN') {
        setToken(null);
        setUser(null);
      } else {
        setUser(me);
        if (me.language === 'EN' || me.language === 'OM' || me.language === 'AM') {
          setLang(me.language);
          localStorage.setItem(LANG_STORAGE_KEY, me.language);
        }
      }
    } catch {
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const setLanguage = async (code: LangCode) => {
    setLang(code);
    localStorage.setItem(LANG_STORAGE_KEY, code);
    if (user) {
      try {
        await apiRequest('/users/me/language', { method: 'PATCH', body: JSON.stringify({ language: code }) });
      } catch {}
    }
  };

  const hasPermission = (code: string) => {
    if (!user) return false;
    if (user.role === 'SUPER_ADMIN' || user.permissions.includes('*')) return true;
    return user.permissions.includes(code);
  };

  const loginSuccess = (token: string, nextUser: ManagementUser) => {
    setToken(token);
    setUser(nextUser);
    if (nextUser.language) {
      setLang(nextUser.language);
      localStorage.setItem(LANG_STORAGE_KEY, nextUser.language);
    }
  };

  const logout = () => {
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        lang,
        theme,
        t: translations[lang] as ManagementDict,
        toggleTheme,
        hasPermission,
        setLanguage,
        refreshUser,
        loginSuccess,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

export function homeRouteForRole(role: ManagementRole): string {
  if (role === 'SUPER_ADMIN') return '/superadmin';
  if (role === 'ADMIN') return '/admin';
  return '/trainer';
}
