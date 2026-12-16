'use client';

import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { ManagementShell } from '@/components/ManagementShell';
import { apiRequest } from '@/lib/api';

interface StudentQrRow {
  id: string;
  studentCode: string;
  user: { fullName: string; email: string };
  qrCodes: Array<{ id: string; token: string; type: string; svg: string; regeneratedCount: number }>;
}

export default function AdminQrCodesPage() {
  const [students, setStudents] = useState<StudentQrRow[]>([]);
  const [message, setMessage] = useState('');

  const loadQrs = async () => {
    const list = await apiRequest<StudentQrRow[]>('/certificates/qr/students');
    setStudents(list);
  };

  useEffect(() => {
    loadQrs().catch(() => {});
  }, []);

  const handleRegenerate = async (studentId: string) => {
    await apiRequest(`/certificates/qr/students/${studentId}/regenerate`, { method: 'POST' });
    setMessage('Student identity QR code regenerated.');
    await loadQrs();
  };

  return (
    <ManagementShell allowedRoles={['ADMIN', 'SUPER_ADMIN']}>
      <div className="space-y-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <h2 className="text-lg font-bold text-slate-900">Student QR Code Management</h2>
          <p className="text-xs text-slate-500 mt-1">View active QR tokens or regenerate a student QR code when required.</p>
        </div>

        {message && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{message}</div>}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {students.map((s) => {
            const identityQr = s.qrCodes.find((q) => q.type === 'STUDENT_IDENTITY') || s.qrCodes[0];
            return (
              <div key={s.id} className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col items-center text-center space-y-3">
                <div>
                  <div className="font-bold text-sm text-slate-900">{s.user.fullName}</div>
                  <div className="text-xs text-slate-500 font-mono">
                    {s.studentCode} · {s.user.email}
                  </div>
                </div>
                {identityQr ? (
                  <>
                    <div className="p-2 border border-slate-200 rounded-xl" dangerouslySetInnerHTML={{ __html: identityQr.svg }} />
                    <div className="text-[11px] font-mono text-slate-500">{identityQr.token}</div>
                  </>
                ) : (
                  <div className="text-xs text-slate-400 py-8">No QR code generated yet</div>
                )}
                <button
                  onClick={() => handleRegenerate(s.id)}
                  className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>{identityQr ? 'Regenerate QR' : 'Generate QR'}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </ManagementShell>
  );
}
