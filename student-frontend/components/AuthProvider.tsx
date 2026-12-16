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
  t: TranslationDict;
  setLanguage: (code: LangCode) => Promise<void>;
  refreshUser: () => Promise<void>;
  loginSuccess: (token: string, user: StudentUser) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const LANG_STORAGE_KEY = 'smart_lms_student_lang';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<StudentUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [lang, setLang] = useState<LangCode>('EN');

  useEffect(() => {
    const saved = localStorage.getItem(LANG_STORAGE_KEY) as LangCode | null;
    if (saved === 'EN' || saved === 'OM' || saved === 'AM') {
      setLang(saved);
    }
  }, []);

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
        t: translations[lang] as TranslationDict,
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
