'use client';

import React, { useEffect, useState } from 'react';
import { ManagementShell } from '@/components/ManagementShell';
import { apiRequest } from '@/lib/api';

interface AuditItem {
  id: string;
  action: string;
  entityType: string;
  entityId?: string;
  ipAddress?: string;
  createdAt: string;
  actor?: { fullName: string; email: string } | null;
}

export default function SuperAdminAuditLogsPage() {
  const [logs, setLogs] = useState<AuditItem[]>([]);

  useEffect(() => {
    apiRequest<AuditItem[]>('/analytics/audit-logs?limit=120').then(setLogs).catch(() => {});
  }, []);

  return (
    <ManagementShell allowedRoles={['SUPER_ADMIN']}>
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <h2 className="text-lg font-bold text-slate-900">Security &amp; Activity Audit Logs</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3">Timestamp</th>
                <th className="py-2 pr-3">Action</th>
                <th className="py-2 pr-3">Entity</th>
                <th className="py-2 pr-3">Actor</th>
                <th className="py-2">IP</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id} className="border-b border-slate-100">
                  <td className="py-2 pr-3 text-slate-500">{new Date(l.createdAt).toLocaleString()}</td>
                  <td className="py-2 pr-3 font-mono font-semibold text-indigo-700">{l.action}</td>
                  <td className="py-2 pr-3">{l.entityType}</td>
                  <td className="py-2 pr-3">{l.actor?.email || 'System'}</td>
                  <td className="py-2 font-mono text-slate-400">{l.ipAddress || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </ManagementShell>
  );
}
