'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  BookOpen,
  Compass,
  Code2,
  Video,
  Bot,
  Award,
  QrCode,
  Camera,
  ShieldCheck,
  UserCircle,
  LogOut,
  Menu,
  X,
  Globe,
  GraduationCap,
  Sun,
  Moon,
  FolderGit2,
  Sparkles
} from 'lucide-react';
import { useAuth } from './AuthProvider';
import { LANGUAGE_LABELS, LangCode } from '@/lib/i18n';

export function StudentShell({ children }: { children: React.ReactNode }) {
  const { user, loading, lang, theme, toggleTheme, setLanguage, t, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="text-sm font-medium text-slate-500 dark:text-slate-400">Loading SmartLMS Student Portal...</div>
      </div>
    );
  }

  const navItems = [
    { href: '/dashboard', label: t.dashboard, icon: LayoutDashboard },
    { href: '/courses', label: t.coursesCatalog, icon: BookOpen },
    { href: '/paths', label: t.learningPaths, icon: Compass },
    { href: '/playground', label: t.playground, icon: Code2 },
    { href: '/projects', label: 'Final Projects', icon: FolderGit2 },
    { href: '/practice', label: 'AI Practice', icon: Sparkles },
    { href: '/live-classes', label: t.liveClasses, icon: Video },
    { href: '/attendance', label: t.attendance, icon: Camera },
    { href: '/assistant', label: t.assistant, icon: Bot },
    { href: '/certificates', label: t.certificates, icon: Award },
    { href: '/qr-code', label: t.qrCode, icon: QrCode },
    { href: '/verify', label: t.verify, icon: ShieldCheck },
    { href: '/profile', label: t.profile, icon: UserCircle }
  ];

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-slate-900 text-white no-print">
        <div className="p-5 flex items-center gap-3 border-b border-slate-800">
          <div className="h-9 w-9 rounded-lg bg-blue-600 flex items-center justify-center">
            <GraduationCap className="h-5 w-5 text-white" />
          </div>
          <div>
            <div className="font-bold tracking-tight text-sm">{t.brand}</div>
            <div className="text-[11px] text-slate-400">{t.portalName}</div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(item.href + '/');
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition ${
                  active ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 text-xs text-slate-400 space-y-2">
          <div className="font-medium text-white truncate">{user.fullName}</div>
          <div className="truncate">{user.email}</div>
          <div className="text-[11px] text-blue-300">{user.studentProfile?.studentCode}</div>
          <button
            onClick={handleLogout}
            className="mt-2 w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-slate-800 hover:bg-red-600/90 text-white transition"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{t.signOut}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="fixed inset-0 bg-slate-900/60" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-64 max-w-full bg-slate-900 text-white flex flex-col z-10">
            <div className="p-4 flex items-center justify-between border-b border-slate-800">
              <span className="font-bold text-sm">{t.brand}</span>
              <button onClick={() => setMobileOpen(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href || pathname.startsWith(item.href + '/');
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm ${
                      active ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 h-16 flex items-center justify-between no-print">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-sm sm:text-base font-semibold text-slate-800 dark:text-slate-100 truncate">{t.portalName}</h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={toggleTheme}
              aria-label="Toggle dark or light theme"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-amber-300"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 rounded-lg px-2.5 py-1.5 border border-slate-200 dark:border-slate-700">
              <Globe className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
              <select
                value={lang}
                onChange={(e) => setLanguage(e.target.value as LangCode)}
                className="bg-transparent text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none"
                aria-label="Language switcher"
              >
                {(['EN', 'OM', 'AM'] as LangCode[]).map((code) => (
                  <option key={code} value={code} className="text-slate-900">
                    {LANGUAGE_LABELS[code]}
                  </option>
                ))}
              </select>
            </div>
            <button
              onClick={handleLogout}
              className="lg:hidden px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              {t.signOut}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
