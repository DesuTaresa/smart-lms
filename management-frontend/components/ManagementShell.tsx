'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Shield,
  Users,
  BookOpen,
  Award,
  QrCode,
  Bell,
  FileCode2,
  UserCog,
  Wrench,
  Activity,
  Settings,
  LogOut,
  Globe,
  Menu,
  X,
  Briefcase,
  Video,
  FileQuestion,
  Sun,
  Moon,
  FolderGit2
} from 'lucide-react';
import { useAuth, ManagementRole, homeRouteForRole } from './AuthProvider';
import { LANGUAGE_LABELS, LangCode } from '@/lib/i18n';

interface NavLinkItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: string;
}

export function ManagementShell({
  allowedRoles,
  children
}: {
  allowedRoles: ManagementRole[];
  children: React.ReactNode;
}) {
  const { user, loading, lang, theme, toggleTheme, setLanguage, t, hasPermission, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    } else if (!loading && user && !allowedRoles.includes(user.role)) {
      router.replace(homeRouteForRole(user.role));
    }
  }, [loading, user, allowedRoles, router]);

  if (loading || !user || !allowedRoles.includes(user.role)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading SmartLMS Management Portal...
      </div>
    );
  }

  const trainerNav: NavLinkItem[] = [
    { href: '/trainer', label: t.trainerDashboard, icon: Briefcase },
    { href: '/trainer/live-classes', label: t.trainerLiveClasses, icon: Video },
    { href: '/trainer/modules', label: t.trainerModules, icon: FileCode2 },
    { href: '/admin/curriculum', label: 'Lessons, Videos & Quizzes', icon: FileQuestion },
    { href: '/admin/projects', label: 'Project Reviews', icon: FolderGit2 },
    { href: '/trainer/attendance', label: t.trainerAttendance, icon: QrCode },
    { href: '/trainer/students', label: t.trainerStudents, icon: Users },
    { href: '/trainer/profile', label: t.trainerProfile, icon: Wrench }
  ];

  const adminNav: NavLinkItem[] = [
    { href: '/admin', label: t.adminDashboard, icon: Shield },
    { href: '/admin/users', label: t.adminUsers, icon: Users, permission: 'MANAGE_STUDENTS' },
    { href: '/admin/courses', label: t.adminCourses, icon: BookOpen, permission: 'MANAGE_COURSES' },
    { href: '/admin/curriculum', label: 'Lessons, Videos & Quizzes', icon: FileQuestion, permission: 'MANAGE_COURSES' },
    { href: '/admin/projects', label: 'Project Reviews', icon: FolderGit2 },
    { href: '/admin/attendance', label: t.adminAttendance, icon: QrCode, permission: 'MANAGE_ATTENDANCE' },
    { href: '/admin/certificates', label: t.adminCertificates, icon: Award, permission: 'REVIEW_CERTIFICATES' },
    { href: '/admin/qr-codes', label: t.adminQrCodes, icon: QrCode, permission: 'GENERATE_QR' },
    { href: '/admin/communications', label: t.adminComms, icon: Bell, permission: 'SEND_NOTIFICATIONS' }
  ];

  const superAdminNav: NavLinkItem[] = [
    { href: '/superadmin', label: t.superDashboard, icon: Shield },
    { href: '/superadmin/admins', label: t.superAdmins, icon: UserCog },
    { href: '/superadmin/skills', label: t.superSkills, icon: Wrench },
    { href: '/superadmin/audit-logs', label: t.superAudit, icon: Activity },
    { href: '/superadmin/settings', label: t.superSettings, icon: Settings },
    ...adminNav.slice(1)
  ];

  const rawNav = user.role === 'SUPER_ADMIN' ? superAdminNav : user.role === 'ADMIN' ? adminNav : trainerNav;
  const navItems = rawNav.filter((item) => !item.permission || hasPermission(item.permission));

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  return (
    <div className="min-h-screen flex bg-slate-50">
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-slate-950 text-white">
        <div className="p-5 border-b border-slate-800 flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-indigo-600 flex items-center justify-center">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <div className="font-bold text-sm">{t.brand}</div>
            <div className="text-[11px] text-indigo-300 font-medium">{user.role.replace('_', ' ')}</div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition ${
                  active ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 text-xs text-slate-400 space-y-2">
          <div className="font-semibold text-white truncate">{user.fullName}</div>
          <div className="truncate">{user.email}</div>
          <button
            onClick={handleLogout}
            className="mt-2 w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-slate-800 hover:bg-red-600 text-white transition"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{t.signOut}</span>
          </button>
        </div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/60" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-64 max-w-full bg-slate-950 text-white flex flex-col z-10">
            <div className="p-4 flex items-center justify-between border-b border-slate-800">
              <span className="font-bold text-sm">{user.role}</span>
              <button onClick={() => setMobileOpen(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm ${
                      pathname === item.href ? 'bg-indigo-600 text-white' : 'text-slate-300'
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

      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-slate-200 px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-sm sm:text-base font-semibold text-slate-800 truncate">{t.portalName}</h1>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={toggleTheme}
              aria-label="Toggle dark or light theme"
              className="p-2 rounded-lg border border-slate-200 bg-slate-100 text-slate-700"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <div className="flex items-center gap-1.5 bg-slate-100 rounded-lg px-2.5 py-1.5 border border-slate-200">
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
            <button onClick={handleLogout} className="lg:hidden px-2.5 py-1.5 rounded-lg bg-slate-100 text-xs">
              {t.signOut}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
