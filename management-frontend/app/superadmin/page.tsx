'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Shield, Users, Briefcase, UserCog, Award, Activity } from 'lucide-react';
import { ManagementShell } from '@/components/ManagementShell';
import { apiRequest } from '@/lib/api';

interface SuperOverview {
  totalStudents: number;
  totalTrainers: number;
  totalAdmins: number;
  totalCourses: number;
  pendingCertificates: number;
  issuedCertificates: number;
  recentAuditLogs: Array<{
    id: string;
    action: string;
    entityType: string;
    createdAt: string;
    actor?: { fullName: string; email: string } | null;
  }>;
}

export default function SuperAdminDashboardPage() {
  const [data, setData] = useState<SuperOverview | null>(null);

  useEffect(() => {
    apiRequest<SuperOverview>('/analytics/overview').then(setData).catch(() => {});
  }, []);

  return (
    <ManagementShell allowedRoles={['SUPER_ADMIN']}>
      <div className="space-y-6">
        <div className="bg-slate-950 text-white rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Shield className="h-8 w-8 text-indigo-400" />
            <div>
              <h2 className="text-xl font-bold">Super Admin System Oversight</h2>
              <p className="text-xs text-slate-300">Complete governance over admins, permissions, skills, audit logs, and credentials</p>
            </div>
          </div>
          <Link href="/superadmin/admins" className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold">
            Provision Admin &amp; Permissions
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[
            { label: 'Students', value: data?.totalStudents ?? 0, icon: Users },
            { label: 'Trainers', value: data?.totalTrainers ?? 0, icon: Briefcase },
            { label: 'Admins', value: data?.totalAdmins ?? 0, icon: UserCog },
            { label: 'Pending Certs', value: data?.pendingCertificates ?? 0, icon: Award },
            { label: 'Issued Certs', value: data?.issuedCertificates ?? 0, icon: Award }
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3">
                <Icon className="h-8 w-8 text-indigo-600 bg-indigo-50 p-1.5 rounded-lg" />
                <div>
                  <div className="text-xs text-slate-500">{item.label}</div>
                  <div className="text-xl font-bold text-slate-900">{item.value}</div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <Activity className="h-4 w-4 text-indigo-600" /> Recent Security &amp; System Audit Events
            </h3>
            <Link href="/superadmin/audit-logs" className="text-xs text-indigo-600 font-semibold hover:underline">
              View All Audit Logs
            </Link>
          </div>
          <div className="space-y-2">
            {data?.recentAuditLogs?.map((log) => (
              <div key={log.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                <div>
                  <span className="font-mono font-semibold text-indigo-700">{log.action}</span>{' '}
                  <span className="text-slate-600">({log.entityType})</span>
                </div>
                <div className="text-slate-500">
                  {log.actor?.email || 'System'} · {new Date(log.createdAt).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </ManagementShell>
  );
}
