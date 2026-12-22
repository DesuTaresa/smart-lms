'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Users, Briefcase, BookOpen, Award, Clock } from 'lucide-react';
import { ManagementShell } from '@/components/ManagementShell';
import { useAuth } from '@/components/AuthProvider';
import { apiRequest } from '@/lib/api';

interface AdminOverview {
  totalStudents: number;
  totalTrainers: number;
  totalCourses: number;
  pendingCertificates: number;
  issuedCertificates: number;
}

export default function AdminDashboardPage() {
  const { user, hasPermission } = useAuth();
  const [data, setData] = useState<AdminOverview | null>(null);

  useEffect(() => {
    apiRequest<AdminOverview>('/analytics/overview').then(setData).catch(() => {});
  }, []);

  return (
    <ManagementShell allowedRoles={['ADMIN', 'SUPER_ADMIN']}>
      <div className="space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Admin Dashboard — {user?.fullName}</h2>
            <p className="text-xs text-slate-500 mt-1">
              {user?.email} {user?.phone ? `· Phone: ${user.phone}` : ''} · Active Permissions: {user?.role === 'SUPER_ADMIN' ? 'Full System Oversight (*)' : user?.permissions.join(', ') || 'None'}
            </p>
          </div>
          {hasPermission('REVIEW_CERTIFICATES') && (
            <Link href="/admin/certificates" className="px-4 py-2 rounded-lg bg-amber-600 text-white text-xs font-semibold">
              Review Pending Certificates ({data?.pendingCertificates ?? 0})
            </Link>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[
            { label: 'Total Students', value: data?.totalStudents ?? 0, icon: Users, color: 'text-blue-600 bg-blue-50' },
            { label: 'Total Trainers', value: data?.totalTrainers ?? 0, icon: Briefcase, color: 'text-indigo-600 bg-indigo-50' },
            { label: 'Total Courses', value: data?.totalCourses ?? 0, icon: BookOpen, color: 'text-emerald-600 bg-emerald-50' },
            { label: 'Pending Certificates', value: data?.pendingCertificates ?? 0, icon: Clock, color: 'text-amber-600 bg-amber-50' },
            { label: 'Issued Certificates', value: data?.issuedCertificates ?? 0, icon: Award, color: 'text-violet-600 bg-violet-50' }
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div key={stat.label} className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3">
                <div className={`h-10 w-10 rounded-lg flex items-center justify-center ${stat.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">{stat.label}</div>
                  <div className="text-xl font-bold text-slate-900">{stat.value}</div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link href="/admin/courses" className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-indigo-400 transition">
            <h3 className="font-bold text-slate-900 text-sm">Courses &amp; Skill-Based Trainer Assignment</h3>
            <p className="text-xs text-slate-500 mt-1">Create courses, define required skills, and assign best-matched trainers.</p>
          </Link>
          <Link href="/admin/certificates" className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-indigo-400 transition">
            <h3 className="font-bold text-slate-900 text-sm">Certificate Verification Queue</h3>
            <p className="text-xs text-slate-500 mt-1">Inspect eligibility, approve PDF + QR issuance, or reject with reason.</p>
          </Link>
          <Link href="/admin/qr-codes" className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-indigo-400 transition">
            <h3 className="font-bold text-slate-900 text-sm">Student QR Code Registry</h3>
            <p className="text-xs text-slate-500 mt-1">View and regenerate verifiable student QR identity tokens.</p>
          </Link>
        </div>
      </div>
    </ManagementShell>
  );
}
