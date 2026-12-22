'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiRequest, getToken, setToken } from '@/lib/api';
import { LangCode, translations, TranslationDict } from '@/lib/i18n';

export interface StudentUser {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  role: 'STUDENT';
  language: LangCode;
  studentProfile?: {
    id: string;
    studentCode: string;
    cohortName?: string | null;
    bio?: string | null;
  };
}

interface AuthContextValue {
  user: StudentUser | null;
  loading: boolean;
  lang: LangCode;
  theme: 'light' | 'dark';
  t: TranslationDict;
  toggleTheme: () => void;
  setLanguage: (code: LangCode) => Promise<void>;
  refreshUser: () => Promise<void>;
  loginSuccess: (token: string, user: StudentUser) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const LANG_STORAGE_KEY = 'smart_lms_student_lang';
const THEME_STORAGE_KEY = 'smart_lms_student_theme';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<StudentUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [lang, setLang] = useState<LangCode>('EN');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  useEffect(() => {
    const saved = localStorage.getItem(LANG_STORAGE_KEY) as LangCode | null;
    if (saved === 'EN' || saved === 'OM' || saved === 'AM') {
      setLang(saved);
    }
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
      const me = await apiRequest<StudentUser>('/auth/me');
      if (me.role !== 'STUDENT') {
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
        await apiRequest('/users/me/language', {
          method: 'PATCH',
          body: JSON.stringify({ language: code })
        });
      } catch {
        // local preference already saved
      }
    }
  };

  const loginSuccess = (token: string, nextUser: StudentUser) => {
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
        t: translations[lang] as TranslationDict,
        toggleTheme,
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
