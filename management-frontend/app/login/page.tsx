'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Shield, AlertCircle, Globe, Eye, EyeOff } from 'lucide-react';
import { apiRequest } from '@/lib/api';
import { homeRouteForRole, ManagementUser, useAuth } from '@/components/AuthProvider';
import { isValidManagementEmail, LANGUAGE_LABELS, LangCode } from '@/lib/i18n';

const REMEMBER_EMAIL_KEY = 'smart_lms_mgmt_remembered_email';

export default function ManagementLoginPage() {
  const { loginSuccess, lang, setLanguage, t } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(REMEMBER_EMAIL_KEY);
    if (saved) {
      setEmail(saved);
      setRememberMe(true);
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!isValidManagementEmail(email)) {
      setError(t.emailError);
      return;
    }

    setSubmitting(true);
    try {
      const result = await apiRequest<{ token: string; user: ManagementUser }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password, portal: 'MANAGEMENT' })
      });
      if (rememberMe) {
        localStorage.setItem(REMEMBER_EMAIL_KEY, email.trim().toLowerCase());
      } else {
        localStorage.removeItem(REMEMBER_EMAIL_KEY);
      }
      loginSuccess(result.token, result.user);
      router.push(homeRouteForRole(result.user.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <div className="font-bold text-slate-900 text-sm">{t.brand}</div>
              <div className="text-[11px] text-slate-500">{t.portalName}</div>
            </div>
          </Link>
          <div className="flex items-center gap-1 bg-slate-100 rounded-lg px-2 py-1">
            <Globe className="h-3.5 w-3.5 text-slate-500" />
            <select
              value={lang}
              onChange={(e) => setLanguage(e.target.value as LangCode)}
              className="bg-transparent text-xs font-medium text-slate-700 focus:outline-none"
              aria-label="Language switcher"
            >
              {(['EN', 'OM', 'AM'] as LangCode[]).map((c) => (
                <option key={c} value={c}>
                  {LANGUAGE_LABELS[c]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <h1 className="text-xl font-bold text-slate-900">{t.signIn}</h1>
          <p className="text-xs text-slate-500 mt-1">{t.emailHint}</p>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-lg bg-red-50 border border-red-200 p-3 text-xs text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="namefathername@role.dev"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-slate-700">Password</label>
              <Link href="/forgot-password" className="text-xs text-indigo-600 hover:underline">
                {t.forgotPassword}
              </Link>
            </div>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 pr-10 text-sm focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>Remember my email</span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold transition"
          >
            {submitting ? 'Signing in...' : t.signIn}
          </button>
        </form>

        <div className="pt-3 border-t border-slate-100 text-center text-xs text-slate-600">
          New Trainer?{' '}
          <Link href="/register-trainer" className="text-indigo-600 font-semibold hover:underline">
            {t.trainerRegister}
          </Link>
        </div>
      </div>
    </div>
  );
}
