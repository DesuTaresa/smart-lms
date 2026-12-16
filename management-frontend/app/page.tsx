'use client';

import Link from 'next/link';
import { Shield, Briefcase, UserCog, ArrowRight, Globe } from 'lucide-react';
import { useAuth, homeRouteForRole } from '@/components/AuthProvider';
import { LANGUAGE_LABELS, LangCode } from '@/lib/i18n';

export default function ManagementHomePage() {
  const { user, lang, setLanguage, t } = useAuth();
  const studentUrl = process.env.NEXT_PUBLIC_STUDENT_APP_URL || 'http://localhost:3000';

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col">
      <header className="max-w-6xl mx-auto w-full px-4 sm:px-6 py-5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-indigo-600 flex items-center justify-center">
            <Shield className="h-6 w-6 text-white" />
          </div>
          <div>
            <div className="font-bold text-lg">{t.brand}</div>
            <div className="text-xs text-indigo-300">{t.portalName}</div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 bg-slate-900 rounded-lg px-2.5 py-1.5 border border-slate-800">
            <Globe className="h-3.5 w-3.5 text-slate-300" />
            <select
              value={lang}
              onChange={(e) => setLanguage(e.target.value as LangCode)}
              className="bg-transparent text-xs font-medium text-white focus:outline-none"
            >
              {(['EN', 'OM', 'AM'] as LangCode[]).map((c) => (
                <option key={c} value={c} className="text-slate-900">
                  {LANGUAGE_LABELS[c]}
                </option>
              ))}
            </select>
          </div>
          <Link
            href={user ? homeRouteForRole(user.role) : '/login'}
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs sm:text-sm font-semibold"
          >
            {user ? 'Open Dashboard' : t.signIn}
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-12 flex flex-col justify-center space-y-10">
        <div className="max-w-3xl space-y-5">
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight">
            Trainer, Administrator &amp; Super Admin Control Center
          </h1>
          <p className="text-slate-300 text-base sm:text-lg leading-relaxed">
            Manage skill-matched trainer assignments, upload indexed learning modules for AI RAG, verify student
            eligibility before certificate PDF/QR issuance, and audit platform security.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href={user ? homeRouteForRole(user.role) : '/login'}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-semibold text-sm"
            >
              <span>{user ? 'Go to Workspace' : t.signIn}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/register-trainer"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 font-semibold text-sm"
            >
              {t.trainerRegister}
            </Link>
          </div>
          <p className="text-xs text-slate-400">
            Looking for the Student Learning Portal?{' '}
            <a href={studentUrl} className="text-indigo-300 underline hover:text-indigo-200">
              Open Student Portal ({studentUrl})
            </a>
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="p-5 rounded-2xl bg-white/5 border border-white/10 space-y-2">
            <Briefcase className="h-6 w-6 text-indigo-400" />
            <h2 className="font-semibold">Trainer Workspace</h2>
            <p className="text-xs text-slate-300">
              Register technical skills across Frontend, Backend, Database &amp; DevOps, upload modules &amp; files, and track assigned students.
            </p>
          </div>
          <div className="p-5 rounded-2xl bg-white/5 border border-white/10 space-y-2">
            <Shield className="h-6 w-6 text-emerald-400" />
            <h2 className="font-semibold">Admin Operations</h2>
            <p className="text-xs text-slate-300">
              Skill-matched trainer recommendation engine, mandatory certificate verification approval/rejection queue, and student QR management.
            </p>
          </div>
          <div className="p-5 rounded-2xl bg-white/5 border border-white/10 space-y-2">
            <UserCog className="h-6 w-6 text-amber-400" />
            <h2 className="font-semibold">Super Admin Oversight</h2>
            <p className="text-xs text-slate-300">
              Provision Admin accounts securely, assign granular permissions, manage skill categories, inspect security audit logs, and configure templates.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
