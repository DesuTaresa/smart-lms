'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { GraduationCap, AlertCircle, Globe } from 'lucide-react';
import { apiRequest } from '@/lib/api';
import { useAuth, StudentUser } from '@/components/AuthProvider';
import { isValidStudentEmail, LANGUAGE_LABELS, LangCode } from '@/lib/i18n';

export default function StudentLoginPage() {
  const { loginSuccess, lang, setLanguage, t } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!isValidStudentEmail(email)) {
      setError(t.emailError);
      return;
    }

    setSubmitting(true);
    try {
      const result = await apiRequest<{ token: string; user: StudentUser }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password, portal: 'STUDENT' })
      });
      loginSuccess(result.token, result.user);
      router.push('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-blue-600 flex items-center justify-center text-white">
              <GraduationCap className="h-5 w-5" />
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
          <h1 className="text-xl font-bold text-slate-900">{t.welcomeBack}</h1>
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
            <label className="block text-xs font-semibold text-slate-700 mb-1">{t.emailLabel}</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="abebegeta@student.dev"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-slate-700">{t.password}</label>
              <Link href="/forgot-password" className="text-xs text-blue-600 hover:underline">
                {t.forgotPassword}
              </Link>
            </div>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold transition"
          >
            {submitting ? 'Signing in...' : t.signIn}
          </button>
        </form>

        <div className="pt-3 border-t border-slate-100 text-center text-xs text-slate-600 space-y-2">
          <div>
            New student?{' '}
            <Link href="/register" className="text-blue-600 font-semibold hover:underline">
              {t.register}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
