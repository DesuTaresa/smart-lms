'use client';

import React, { useEffect, useState } from 'react';
import { QrCode, Download, RefreshCw } from 'lucide-react';
import { ManagementShell } from '@/components/ManagementShell';
import { apiRawDownload, apiRequest } from '@/lib/api';

interface TrainerSession {
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  status: string;
  course: { code: string; title: string };
  qrToken?: { token: string } | null;
  counts: { presentCount: number; lateCount: number; absentCount: number };
}

interface RosterRow {
  studentId: string;
  studentCode: string;
  fullName: string;
  email: string;
  status: string;
  scannedAt: string | null;
}

export default function TrainerAttendancePage() {
  const [sessions, setSessions] = useState<TrainerSession[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [qrSvg, setQrSvg] = useState<string | null>(null);
  const [token, setToken] = useState('');
  const [roster, setRoster] = useState<RosterRow[]>([]);

  useEffect(() => {
    apiRequest<TrainerSession[]>('/attendance/sessions')
      .then((list) => {
        setSessions(list);
        if (list.length > 0) setSelectedId(list[0].id);
      })
      .catch(() => {});
  }, []);

  const loadDetail = async (id: string) => {
    if (!id) return;
    const res = await apiRequest<{ session: { qrToken?: { token: string } | null }; qrSvg: string | null; roster: RosterRow[] }>(
      `/attendance/sessions/${id}`
    );
    setQrSvg(res.qrSvg);
    setToken(res.session.qrToken?.token || '');
    setRoster(res.roster);
  };

  useEffect(() => {
    if (selectedId) loadDetail(selectedId).catch(() => {});
  }, [selectedId]);

  return (
    <ManagementShell allowedRoles={['TRAINER']}>
      <div className="space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-lg font-bold text-slate-900">Assigned Training Sessions &amp; QR Attendance</h2>
          <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold">
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>{s.course.code}: {s.title} ({s.status})</option>
            ))}
          </select>
        </div>

        {selectedId && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col items-center text-center space-y-3">
              <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
                <QrCode className="h-4 w-4 text-indigo-600" /> Present Session QR to Students
              </div>
              {qrSvg && <div className="p-3 rounded-xl border border-slate-200" dangerouslySetInnerHTML={{ __html: qrSvg }} />}
              <div className="text-xs font-mono text-slate-700 bg-slate-100 px-3 py-1 rounded-lg select-all">{token}</div>
              <button
                onClick={() => apiRawDownload(`/attendance/sessions/${selectedId}/export?format=csv`, `attendance-${selectedId}.csv`)}
                className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold flex items-center gap-1.5"
              >
                <Download className="h-3.5 w-3.5" /> Export Attendance CSV
              </button>
            </div>

            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-slate-900">Student Attendance List</h3>
                <button onClick={() => loadDetail(selectedId)} className="text-xs text-indigo-600 flex items-center gap-1 font-semibold">
                  <RefreshCw className="h-3.5 w-3.5" /> Refresh
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3">Code</th>
                      <th className="py-2 pr-3">Name</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2">Scan Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {roster.map((r) => (
                      <tr key={r.studentId} className="border-b border-slate-100">
                        <td className="py-2.5 pr-3 font-mono">{r.studentCode}</td>
                        <td className="py-2.5 pr-3 font-semibold">{r.fullName}</td>
                        <td className="py-2.5 pr-3 font-bold">{r.status}</td>
                        <td className="py-2.5 text-slate-500">{r.scannedAt ? new Date(r.scannedAt).toLocaleTimeString() : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </ManagementShell>
  );
}
