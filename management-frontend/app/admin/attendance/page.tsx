'use client';

import React, { useEffect, useState } from 'react';
import { QrCode, Plus, Download, Lock, RefreshCw } from 'lucide-react';
import { ManagementShell } from '@/components/ManagementShell';
import { apiRawDownload, apiRequest } from '@/lib/api';

interface CourseItem {
  id: string;
  code: string;
  title: string;
}

interface TrainerOption {
  id: string;
  user: { fullName: string; email: string };
}

interface SessionItem {
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  gracePeriodMins: number;
  status: string;
  course: { id: string; code: string; title: string };
  trainer: { user: { fullName: string } };
  qrToken?: { token: string; isActive: boolean } | null;
  qrSvg?: string;
  counts: { presentCount: number; lateCount: number; absentCount: number };
}

interface RosterRow {
  studentId: string;
  studentCode: string;
  fullName: string;
  email: string;
  status: 'PRESENT' | 'LATE' | 'ABSENT' | 'PENDING';
  scannedAt: string | null;
  correctionReason: string | null;
}

export default function AdminAttendancePage() {
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [trainers, setTrainers] = useState<TrainerOption[]>([]);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string>('');
  const [roster, setRoster] = useState<RosterRow[]>([]);
  const [activeQrSvg, setActiveQrSvg] = useState<string | null>(null);
  const [activeToken, setActiveToken] = useState<string>('');

  const [courseId, setCourseId] = useState('');
  const [trainerId, setTrainerId] = useState('');
  const [title, setTitle] = useState('');
  const [startTime, setStartTime] = useState(() => new Date().toISOString().slice(0, 16));
  const [endTime, setEndTime] = useState(() => new Date(Date.now() + 2 * 3600 * 1000).toISOString().slice(0, 16));
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadBase = async () => {
    const [cs, trs, ses] = await Promise.all([
      apiRequest<CourseItem[]>('/courses'),
      apiRequest<TrainerOption[]>('/skills/trainers/match'),
      apiRequest<SessionItem[]>('/attendance/sessions')
    ]);
    setCourses(cs);
    setTrainers(trs);
    setSessions(ses);
    if (!courseId && cs.length > 0) setCourseId(cs[0].id);
    if (!trainerId && trs.length > 0) setTrainerId(trs[0].id);
    if (!selectedSessionId && ses.length > 0) setSelectedSessionId(ses[0].id);
  };

  useEffect(() => {
    loadBase().catch(() => {});
  }, []);

  const loadSessionDetail = async (id: string) => {
    if (!id) return;
    const detail = await apiRequest<{
      session: { qrToken?: { token: string } | null };
      qrSvg: string | null;
      roster: RosterRow[];
    }>(`/attendance/sessions/${id}`);
    setRoster(detail.roster);
    setActiveQrSvg(detail.qrSvg);
    setActiveToken(detail.session.qrToken?.token || '');
  };

  useEffect(() => {
    if (selectedSessionId) loadSessionDetail(selectedSessionId).catch(() => {});
  }, [selectedSessionId]);

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      const created = await apiRequest<{ id: string }>('/attendance/sessions', {
        method: 'POST',
        body: JSON.stringify({
          courseId,
          trainerId,
          title,
          startTime: new Date(startTime).toISOString(),
          endTime: new Date(endTime).toISOString(),
          gracePeriodMins: 15
        })
      });
      setTitle('');
      setMessage('Training session created with unique QR code!');
      await loadBase();
      setSelectedSessionId(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create session');
    }
  };

  const handleCloseSession = async () => {
    if (!selectedSessionId) return;
    const res = await apiRequest<{ autoMarkedAbsentCount: number }>(`/attendance/sessions/${selectedSessionId}/close`, {
      method: 'POST'
    });
    setMessage(`Session closed. ${res.autoMarkedAbsentCount} students without scans automatically marked ABSENT.`);
    await loadBase();
    await loadSessionDetail(selectedSessionId);
  };

  const handleManualCorrect = async (studentId: string, nextStatus: 'PRESENT' | 'LATE' | 'ABSENT') => {
    const reason = window.prompt(`Enter audit reason for changing status to ${nextStatus}:`);
    if (!reason || reason.trim().length < 3) return;
    await apiRequest(`/attendance/sessions/${selectedSessionId}/correct`, {
      method: 'POST',
      body: JSON.stringify({ studentId, status: nextStatus, reason })
    });
    setMessage(`Updated attendance status to ${nextStatus} with audit log.`);
    await loadSessionDetail(selectedSessionId);
    await loadBase();
  };

  const activeSession = sessions.find((s) => s.id === selectedSessionId);

  return (
    <ManagementShell allowedRoles={['ADMIN', 'SUPER_ADMIN']}>
      <div className="space-y-6">
        {message && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{message}</div>}
        {error && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Create Training Session */}
          <form onSubmit={handleCreateSession} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3.5">
            <h2 className="font-bold text-base text-slate-900 flex items-center gap-2">
              <Plus className="h-4 w-4 text-indigo-600" /> Create Training Session &amp; Generate QR
            </h2>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Session Title (e.g. React Hooks Live Workshop)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select value={courseId} onChange={(e) => setCourseId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs">
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>{c.code}: {c.title}</option>
                ))}
              </select>
              <select value={trainerId} onChange={(e) => setTrainerId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs">
                {trainers.map((tr) => (
                  <option key={tr.id} value={tr.id}>{tr.user.fullName}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Start Time</label>
                <input type="datetime-local" required value={startTime} onChange={(e) => setStartTime(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Attendance Close Deadline</label>
                <input type="datetime-local" required value={endTime} onChange={(e) => setEndTime(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs" />
              </div>
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold">
              Create Session &amp; Unique QR Code
            </button>
          </form>

          {/* Session selector */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="font-bold text-base text-slate-900">Training Sessions ({sessions.length})</h2>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {sessions.map((s) => (
                <div
                  key={s.id}
                  onClick={() => setSelectedSessionId(s.id)}
                  className={`p-3 rounded-xl border cursor-pointer transition ${
                    selectedSessionId === s.id ? 'border-indigo-500 bg-indigo-50/70' : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-900">{s.title}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${s.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'}`}>
                      {s.status}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    {s.course.code} · {s.trainer.user.fullName} · Present: {s.counts.presentCount} · Late: {s.counts.lateCount} · Absent: {s.counts.absentCount}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Display QR + Real-Time Roster */}
        {activeSession && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col items-center text-center space-y-3">
              <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
                <QrCode className="h-4 w-4 text-indigo-600" /> Display Session QR Code
              </div>
              {activeQrSvg && <div className="p-3 rounded-xl border border-slate-200" dangerouslySetInnerHTML={{ __html: activeQrSvg }} />}
              <div className="text-xs font-mono text-slate-700 bg-slate-100 px-3 py-1 rounded-lg select-all">{activeToken}</div>
              <p className="text-[11px] text-slate-500">
                Starts: {new Date(activeSession.startTime).toLocaleTimeString()} · Ends: {new Date(activeSession.endTime).toLocaleTimeString()}
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                {activeSession.status !== 'CLOSED' && (
                  <button
                    onClick={handleCloseSession}
                    className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold flex items-center gap-1"
                  >
                    <Lock className="h-3.5 w-3.5" /> Close &amp; Mark Absent
                  </button>
                )}
                <button
                  onClick={() => apiRawDownload(`/attendance/sessions/${activeSession.id}/export?format=csv`, `attendance-${activeSession.id}.csv`)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold flex items-center gap-1"
                >
                  <Download className="h-3.5 w-3.5" /> CSV
                </button>
                <button
                  onClick={() => apiRawDownload(`/attendance/sessions/${activeSession.id}/export?format=pdf`, `attendance-${activeSession.id}.pdf`)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold flex items-center gap-1"
                >
                  <Download className="h-3.5 w-3.5" /> PDF
                </button>
              </div>
            </div>

            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-slate-900">Real-Time Session Attendance Monitor</h3>
                <button onClick={() => loadSessionDetail(activeSession.id)} className="text-xs text-indigo-600 flex items-center gap-1 font-semibold">
                  <RefreshCw className="h-3.5 w-3.5" /> Refresh
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3">Student</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 pr-3">Server Scan Time</th>
                      <th className="py-2">Admin Override</th>
                    </tr>
                  </thead>
                  <tbody>
                    {roster.map((r) => (
                      <tr key={r.studentId} className="border-b border-slate-100">
                        <td className="py-2.5 pr-3">
                          <div className="font-semibold text-slate-900">{r.fullName}</div>
                          <div className="text-[11px] text-slate-500 font-mono">{r.studentCode}</div>
                        </td>
                        <td className="py-2.5 pr-3 font-bold">{r.status}</td>
                        <td className="py-2.5 pr-3 text-slate-500">{r.scannedAt ? new Date(r.scannedAt).toLocaleTimeString() : '—'}</td>
                        <td className="py-2.5 flex gap-1">
                          {(['PRESENT', 'LATE', 'ABSENT'] as const).map((st) => (
                            <button
                              key={st}
                              onClick={() => handleManualCorrect(r.studentId, st)}
                              className="px-2 py-0.5 rounded border border-slate-200 hover:bg-slate-100 text-[10px]"
                            >
                              {st}
                            </button>
                          ))}
                        </td>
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
