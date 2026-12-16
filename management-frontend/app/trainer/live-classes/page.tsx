'use client';

import React, { useEffect, useState } from 'react';
import {
  Video,
  Plus,
  Play,
  XCircle,
  Edit3,
  ExternalLink,
  QrCode,
  Lock,
  Download,
  RefreshCw,
  Users
} from 'lucide-react';
import { ManagementShell } from '@/components/ManagementShell';
import { apiRawDownload, apiRequest } from '@/lib/api';

interface CourseOption {
  id: string;
  code: string;
  title: string;
}

interface LiveSession {
  id: string;
  title: string;
  description?: string | null;
  learningObjectives?: string | null;
  startTime: string;
  endTime: string;
  durationMins: number;
  status: 'SCHEDULED' | 'ACTIVE' | 'CLOSED' | 'CANCELLED';
  meetingProvider: string;
  meetingUrl?: string | null;
  recordingUrl?: string | null;
  isPublished: boolean;
  course: { id: string; code: string; title: string };
  qrToken?: { token: string; isActive: boolean } | null;
  qrSvg?: string;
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

export default function TrainerLiveClassesPage() {
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [sessions, setSessions] = useState<LiveSession[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [roster, setRoster] = useState<RosterRow[]>([]);
  const [activeQrSvg, setActiveQrSvg] = useState<string | null>(null);
  const [activeToken, setActiveToken] = useState('');

  // Create form state
  const [courseId, setCourseId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [learningObjectives, setLearningObjectives] = useState('');
  const [startTime, setStartTime] = useState(() => new Date(Date.now() + 10 * 60_000).toISOString().slice(0, 16));
  const [durationMins, setDurationMins] = useState(60);
  const [meetingProvider, setMeetingProvider] = useState<'JITSI' | 'CUSTOM'>('JITSI');
  const [customMeetingUrl, setCustomMeetingUrl] = useState('');
  const [isPublished, setIsPublished] = useState(true);
  const [startImmediately, setStartImmediately] = useState(false);

  // Edit / reschedule state
  const [editingSession, setEditingSession] = useState<LiveSession | null>(null);
  const [editStartTime, setEditStartTime] = useState('');
  const [editDurationMins, setEditDurationMins] = useState(60);
  const [editRecordingUrl, setEditRecordingUrl] = useState('');

  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadData = async () => {
    const [cs, ses] = await Promise.all([
      apiRequest<CourseOption[]>('/courses'),
      apiRequest<LiveSession[]>('/attendance/sessions')
    ]);
    setCourses(cs);
    setSessions(ses);
    if (!courseId && cs.length > 0) setCourseId(cs[0].id);
    if (!selectedId && ses.length > 0) setSelectedId(ses[0].id);
  };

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
    loadData().catch(() => {});
  }, []);

  useEffect(() => {
    if (selectedId) loadSessionDetail(selectedId).catch(() => {});
  }, [selectedId]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      const created = await apiRequest<{ id: string }>('/attendance/sessions', {
        method: 'POST',
        body: JSON.stringify({
          courseId,
          title,
          description,
          learningObjectives,
          startTime: new Date(startTime).toISOString(),
          durationMins: Number(durationMins),
          meetingProvider,
          meetingUrl: meetingProvider === 'CUSTOM' ? customMeetingUrl : undefined,
          isPublished,
          startImmediately
        })
      });
      setTitle('');
      setDescription('');
      setLearningObjectives('');
      setCustomMeetingUrl('');
      setMessage('Live class session created with secure meeting room & QR code!');
      await loadData();
      setSelectedId(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create live class');
    }
  };

  const handleAction = async (id: string, action: 'start' | 'cancel' | 'close') => {
    setMessage('');
    setError('');
    try {
      await apiRequest(`/attendance/sessions/${id}/${action}`, { method: 'POST' });
      setMessage(`Session ${action} successful.`);
      await loadData();
      await loadSessionDetail(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to ${action} session`);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSession) return;
    setMessage('');
    setError('');
    try {
      await apiRequest(`/attendance/sessions/${editingSession.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          startTime: editStartTime ? new Date(editStartTime).toISOString() : undefined,
          durationMins: Number(editDurationMins),
          recordingUrl: editRecordingUrl.trim() || undefined,
          isPublished: true
        })
      });
      setEditingSession(null);
      setMessage('Live session updated and enrolled students notified.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update session');
    }
  };

  const activeSession = sessions.find((s) => s.id === selectedId);

  return (
    <ManagementShell allowedRoles={['TRAINER']}>
      <div className="space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Video className="h-5 w-5 text-indigo-600" /> Live Online Classes &amp; Attendance Control
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Schedule, publish, start, reschedule, cancel, and monitor Jitsi Meet live classes exclusively for your assigned courses.
            </p>
          </div>
        </div>

        {message && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{message}</div>}
        {error && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Create Live Session Form */}
          <form onSubmit={handleCreate} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3.5">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <Plus className="h-4 w-4 text-indigo-600" /> Schedule New Live Online Class
            </h3>

            {courses.length === 0 ? (
              <div className="p-3 rounded-xl bg-amber-50 text-amber-800 text-xs">
                You are not assigned to any courses yet. An Admin must assign you to a course before scheduling live classes.
              </div>
            ) : (
              <>
                <select
                  value={courseId}
                  onChange={(e) => setCourseId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code}: {c.title}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Session Title (e.g. Week 3: REST APIs & JWT Security)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />

                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Session description..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />

                <input
                  type="text"
                  value={learningObjectives}
                  onChange={(e) => setLearningObjectives(e.target.value)}
                  placeholder="Learning objectives (e.g. Build protected routes and validate JWT tokens)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Start Date &amp; Time</label>
                    <input
                      type="datetime-local"
                      required
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Duration (minutes)</label>
                    <input
                      type="number"
                      min={10}
                      max={480}
                      required
                      value={durationMins}
                      onChange={(e) => setDurationMins(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    value={meetingProvider}
                    onChange={(e) => setMeetingProvider(e.target.value as 'JITSI' | 'CUSTOM')}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  >
                    <option value="JITSI">Auto-Generate Secure Jitsi Meet Room</option>
                    <option value="CUSTOM">Custom Meeting URL (Zoom / Google Meet)</option>
                  </select>
                  {meetingProvider === 'CUSTOM' && (
                    <input
                      type="url"
                      required
                      value={customMeetingUrl}
                      onChange={(e) => setCustomMeetingUrl(e.target.value)}
                      placeholder="https://meet.google.com/..."
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                  )}
                </div>

                <div className="flex flex-wrap gap-4 text-xs text-slate-700">
                  <label className="flex items-center gap-1.5">
                    <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} />
                    <span>Publish immediately &amp; notify students</span>
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input type="checkbox" checked={startImmediately} onChange={(e) => setStartImmediately(e.target.checked)} />
                    <span>Start live now</span>
                  </label>
                </div>

                <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold">
                  Create Live Class Session
                </button>
              </>
            )}
          </form>

          {/* Trainer's Sessions List */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h3 className="font-bold text-sm text-slate-900">Your Scheduled &amp; Completed Live Classes ({sessions.length})</h3>
            <div className="space-y-2.5 max-h-[380px] overflow-y-auto">
              {sessions.map((s) => (
                <div
                  key={s.id}
                  onClick={() => setSelectedId(s.id)}
                  className={`p-3.5 rounded-xl border cursor-pointer transition space-y-2 ${
                    selectedId === s.id ? 'border-indigo-500 bg-indigo-50/70' : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-900">{s.title}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-800">
                      {s.status} {s.isPublished ? '· Published' : '· Draft'}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-600">
                    {s.course.code} · {new Date(s.startTime).toLocaleString()} ({s.durationMins}m) · Present: {s.counts.presentCount} · Late: {s.counts.lateCount} · Absent: {s.counts.absentCount}
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1" onClick={(e) => e.stopPropagation()}>
                    {s.status === 'SCHEDULED' && (
                      <button
                        onClick={() => handleAction(s.id, 'start')}
                        className="px-2.5 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold flex items-center gap-1"
                      >
                        <Play className="h-3 w-3" /> Start Live
                      </button>
                    )}
                    {s.meetingUrl && s.status !== 'CANCELLED' && (
                      <a
                        href={s.meetingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded bg-indigo-600 text-white text-[11px] font-semibold flex items-center gap-1"
                      >
                        <ExternalLink className="h-3 w-3" /> Host Meeting
                      </a>
                    )}
                    {(s.status === 'SCHEDULED' || s.status === 'ACTIVE' || s.status === 'CLOSED') && (
                      <button
                        onClick={() => {
                          setEditingSession(s);
                          setEditStartTime(new Date(s.startTime).toISOString().slice(0, 16));
                          setEditDurationMins(s.durationMins);
                          setEditRecordingUrl(s.recordingUrl || '');
                        }}
                        className="px-2.5 py-1 rounded border border-slate-300 bg-white text-[11px] font-semibold flex items-center gap-1"
                      >
                        <Edit3 className="h-3 w-3" /> Reschedule / Recording
                      </button>
                    )}
                    {(s.status === 'SCHEDULED' || s.status === 'ACTIVE') && (
                      <button
                        onClick={() => handleAction(s.id, 'cancel')}
                        className="px-2.5 py-1 rounded border border-red-300 text-red-700 bg-white text-[11px] font-semibold flex items-center gap-1"
                      >
                        <XCircle className="h-3 w-3" /> Cancel
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Reschedule / Add Recording Modal Inline */}
        {editingSession && (
          <form onSubmit={handleSaveEdit} className="bg-indigo-50 border border-indigo-200 rounded-2xl p-5 space-y-3">
            <h3 className="font-bold text-sm text-indigo-950">Update / Reschedule: {editingSession.title}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">Start Date &amp; Time</label>
                <input
                  type="datetime-local"
                  value={editStartTime}
                  onChange={(e) => setEditStartTime(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs bg-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">Duration (mins)</label>
                <input
                  type="number"
                  min={10}
                  max={480}
                  value={editDurationMins}
                  onChange={(e) => setEditDurationMins(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs bg-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">Recording URL (optional)</label>
                <input
                  type="url"
                  value={editRecordingUrl}
                  onChange={(e) => setEditRecordingUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs bg-white"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold">
                Save Changes &amp; Notify Students
              </button>
              <button type="button" onClick={() => setEditingSession(null)} className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs">
                Close
              </button>
            </div>
          </form>
        )}

        {/* Selected Session QR Display + Enrolled Student Attendance Roster */}
        {activeSession && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col items-center text-center space-y-3">
              <div className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <QrCode className="h-4 w-4 text-indigo-600" /> Session Attendance QR
              </div>
              {activeQrSvg && <div className="p-3 border border-slate-200 rounded-xl" dangerouslySetInnerHTML={{ __html: activeQrSvg }} />}
              <div className="text-xs font-mono bg-slate-100 px-3 py-1 rounded select-all">{activeToken}</div>
              <div className="flex flex-wrap justify-center gap-2">
                {activeSession.status === 'ACTIVE' && (
                  <button
                    onClick={() => handleAction(activeSession.id, 'close')}
                    className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold flex items-center gap-1"
                  >
                    <Lock className="h-3.5 w-3.5" /> End Class &amp; Mark Absent
                  </button>
                )}
                <button
                  onClick={() => apiRawDownload(`/attendance/sessions/${activeSession.id}/export?format=csv`, `attendance-${activeSession.id}.csv`)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold flex items-center gap-1"
                >
                  <Download className="h-3.5 w-3.5" /> CSV
                </button>
              </div>
            </div>

            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                  <Users className="h-4 w-4 text-indigo-600" /> Enrolled Students &amp; Attendance ({roster.length})
                </h3>
                <button onClick={() => loadSessionDetail(activeSession.id)} className="text-xs text-indigo-600 flex items-center gap-1 font-semibold">
                  <RefreshCw className="h-3.5 w-3.5" /> Refresh
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3">Code</th>
                      <th className="py-2 pr-3">Student Name</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2">Server Check-in</th>
                    </tr>
                  </thead>
                  <tbody>
                    {roster.map((r) => (
                      <tr key={r.studentId} className="border-b border-slate-100">
                        <td className="py-2.5 pr-3 font-mono">{r.studentCode}</td>
                        <td className="py-2.5 pr-3 font-semibold text-slate-900">{r.fullName}</td>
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
