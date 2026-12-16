'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { BookOpen, Award, Bell, TrendingUp, UserCheck } from 'lucide-react';
import { StudentShell } from '@/components/StudentShell';
import { useAuth } from '@/components/AuthProvider';
import { apiRequest } from '@/lib/api';

interface CourseOverview {
  id: string;
  code: string;
  title: string;
  assignments: Array<{
    trainer: {
      specialization: string;
      user: { fullName: string; email: string; phone?: string };
    };
  }>;
  enrollments?: Array<{
    overallProgressPct: number;
    status: string;
    certificateRequest?: { status: string } | null;
  }>;
}

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

export default function StudentDashboardPage() {
  const { user, t } = useAuth();
  const [overview, setOverview] = useState<{
    enrolledCourses: number;
    averageProgressPct: number;
    issuedCertificates: number;
    unreadNotifications: number;
  } | null>(null);
  const [courses, setCourses] = useState<CourseOverview[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  useEffect(() => {
    Promise.all([
      apiRequest<typeof overview>('/analytics/overview'),
      apiRequest<CourseOverview[]>('/courses'),
      apiRequest<NotificationItem[]>('/analytics/notifications')
    ])
      .then(([ov, cs, notifs]) => {
        setOverview(ov);
        setCourses(cs);
        setNotifications(notifs.slice(0, 6));
      })
      .catch(() => {});
  }, []);

  const markRead = async (id: string) => {
    await apiRequest(`/analytics/notifications/${id}/read`, { method: 'PATCH' });
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
  };

  const enrolled = courses.filter((c) => c.enrollments && c.enrollments.length > 0);

  return (
    <StudentShell>
      <div className="space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Welcome, {user?.fullName}</h2>
            <p className="text-xs text-slate-500 mt-1">
              {user?.email} · {user?.studentProfile?.studentCode} · {user?.studentProfile?.cohortName}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/modules"
              className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
            >
              {t.modules}
            </Link>
            <Link
              href="/assistant"
              className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
            >
              {t.assistant}
            </Link>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs text-slate-500">{t.enrolledCourses}</div>
              <div className="text-xl font-bold text-slate-900">{overview?.enrolledCourses ?? 0}</div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <TrendingUp className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs text-slate-500">{t.averageProgress}</div>
              <div className="text-xl font-bold text-slate-900">{overview?.averageProgressPct ?? 0}%</div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <Award className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs text-slate-500">{t.issuedCertificates}</div>
              <div className="text-xl font-bold text-slate-900">{overview?.issuedCertificates ?? 0}</div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-violet-50 text-violet-600 flex items-center justify-center">
              <Bell className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs text-slate-500">{t.unreadAlerts}</div>
              <div className="text-xl font-bold text-slate-900">{overview?.unreadNotifications ?? 0}</div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Course progress & Assigned Trainers */}
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <h3 className="font-bold text-slate-900 text-base">Course Progress &amp; {t.assignedTrainers}</h3>
            {enrolled.length === 0 ? (
              <p className="text-sm text-slate-500">
                You are not enrolled in any course yet. Visit <Link href="/modules" className="text-blue-600 underline">Modules</Link> to enroll.
              </p>
            ) : (
              <div className="space-y-4">
                {enrolled.map((c) => {
                  const enr = c.enrollments![0];
                  const trainer = c.assignments?.[0]?.trainer;
                  return (
                    <div key={c.id} className="rounded-xl border border-slate-200 p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700">{c.code}</span>
                          <h4 className="font-semibold text-slate-900 mt-1">{c.title}</h4>
                        </div>
                        <span className="text-sm font-bold text-blue-600">{enr.overallProgressPct}%</span>
                      </div>

                      <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                        <div className="bg-blue-600 h-full transition-all" style={{ width: `${enr.overallProgressPct}%` }} />
                      </div>

                      <div className="flex items-center gap-2 text-xs text-slate-600 pt-1">
                        <UserCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                        {trainer ? (
                          <span>
                            Trainer: <strong>{trainer.user.fullName}</strong> ({trainer.user.email}) — {trainer.specialization}
                          </span>
                        ) : (
                          <span>{t.noTrainerYet}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Notifications */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <h3 className="font-bold text-slate-900 text-base">{t.notifications}</h3>
            {notifications.length === 0 ? (
              <p className="text-xs text-slate-500">No notifications yet.</p>
            ) : (
              <div className="space-y-2.5">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    onClick={() => !n.isRead && markRead(n.id)}
                    className={`p-3 rounded-xl border text-xs cursor-pointer transition ${
                      n.isRead ? 'bg-slate-50 border-slate-200 text-slate-600' : 'bg-blue-50 border-blue-200 text-slate-900'
                    }`}
                  >
                    <div className="font-semibold">{n.title}</div>
                    <div className="mt-1">{n.message}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </StudentShell>
  );
}
