'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { BookOpen, Users, FileCode2, Bell } from 'lucide-react';
import { ManagementShell } from '@/components/ManagementShell';
import { useAuth } from '@/components/AuthProvider';
import { apiRequest } from '@/lib/api';

interface OverviewData {
  assignedCourses: number;
  modulesUploaded: number;
  totalEnrolledStudents: number;
  assignments: Array<{
    id: string;
    matchScorePct: number;
    course: { id: string; code: string; title: string; _count: { enrollments: number; modules: number } };
  }>;
}

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  createdAt: string;
}

export default function TrainerDashboardPage() {
  const { user } = useAuth();
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  useEffect(() => {
    apiRequest<OverviewData>('/analytics/overview').then(setOverview).catch(() => {});
    apiRequest<NotificationItem[]>('/analytics/notifications').then((n) => setNotifications(n.slice(0, 5))).catch(() => {});
  }, []);

  return (
    <ManagementShell allowedRoles={['TRAINER']}>
      <div className="space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Trainer Workspace — {user?.fullName}</h2>
            <p className="text-xs text-slate-500 mt-1">{user?.trainerProfile?.specialization}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/trainer/live-classes" className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold">
              Manage Live Classes
            </Link>
            <Link href="/trainer/modules" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold">
              Upload Learning Module
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3">
            <BookOpen className="h-8 w-8 text-indigo-600 bg-indigo-50 p-1.5 rounded-lg" />
            <div>
              <div className="text-xs text-slate-500">Assigned Courses</div>
              <div className="text-xl font-bold text-slate-900">{overview?.assignedCourses ?? 0}</div>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3">
            <FileCode2 className="h-8 w-8 text-emerald-600 bg-emerald-50 p-1.5 rounded-lg" />
            <div>
              <div className="text-xs text-slate-500">Modules Uploaded</div>
              <div className="text-xl font-bold text-slate-900">{overview?.modulesUploaded ?? 0}</div>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3">
            <Users className="h-8 w-8 text-amber-600 bg-amber-50 p-1.5 rounded-lg" />
            <div>
              <div className="text-xs text-slate-500">Assigned Students</div>
              <div className="text-xl font-bold text-slate-900">{overview?.totalEnrolledStudents ?? 0}</div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h3 className="font-bold text-slate-900 text-sm">Assigned Courses</h3>
            {overview?.assignments?.length ? (
              overview.assignments.map((a) => (
                <div key={a.id} className="p-3.5 rounded-xl border border-slate-200 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-mono text-slate-500">{a.course.code}</div>
                    <div className="font-semibold text-sm text-slate-900">{a.course.title}</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {a.course._count.modules} modules · {a.course._count.enrollments} students
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700">
                    {a.matchScorePct}% Skill Match
                  </span>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-500">No active course assignments yet.</p>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <Bell className="h-4 w-4 text-indigo-600" />
              <span>Notifications</span>
            </h3>
            {notifications.length === 0 ? (
              <p className="text-xs text-slate-500">No notifications yet.</p>
            ) : (
              notifications.map((n) => (
                <div key={n.id} className="p-3 rounded-xl border border-slate-200 text-xs">
                  <div className="font-semibold text-slate-900">{n.title}</div>
                  <div className="text-slate-600 mt-1">{n.message}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </ManagementShell>
  );
}
