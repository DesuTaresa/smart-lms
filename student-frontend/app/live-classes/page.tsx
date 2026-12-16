'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Video, Calendar, Clock, ExternalLink, PlayCircle, QrCode, X } from 'lucide-react';
import { StudentShell } from '@/components/StudentShell';
import { useAuth } from '@/components/AuthProvider';
import { apiRequest } from '@/lib/api';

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
  course: { id: string; code: string; title: string };
  trainer: { user: { fullName: string; email: string } };
  attendance?: Array<{ status: string }>;
}

export default function StudentLiveClassesPage() {
  const { t } = useAuth();
  const [sessions, setSessions] = useState<LiveSession[]>([]);
  const [activeRoom, setActiveRoom] = useState<{ title: string; meetingUrl: string; attendanceStatus: string | null } | null>(null);
  const [error, setError] = useState('');
  const [joiningId, setJoiningId] = useState<string | null>(null);

  const loadSessions = async () => {
    const list = await apiRequest<LiveSession[]>('/attendance/sessions');
    setSessions(list);
  };

  useEffect(() => {
    loadSessions().catch(() => {});
  }, []);

  const handleJoinClass = async (ses: LiveSession) => {
    setError('');
    setJoiningId(ses.id);
    try {
      const res = await apiRequest<{ meetingUrl: string; attendanceStatus: string | null }>(
        `/attendance/sessions/${ses.id}/join`,
        { method: 'POST' }
      );
      setActiveRoom({
        title: ses.title,
        meetingUrl: res.meetingUrl,
        attendanceStatus: res.attendanceStatus
      });
      await loadSessions();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to join live class');
    } finally {
      setJoiningId(null);
    }
  };

  const statusBadge = (status: LiveSession['status']) => {
    if (status === 'ACTIVE') return 'bg-emerald-100 text-emerald-800';
    if (status === 'SCHEDULED') return 'bg-blue-100 text-blue-800';
    if (status === 'CANCELLED') return 'bg-red-100 text-red-700';
    return 'bg-slate-200 text-slate-700';
  };

  return (
    <StudentShell>
      <div className="space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Video className="h-5 w-5 text-blue-600" />
              <span>{t.liveClasses}</span>
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Live online classes scheduled by trainers for your enrolled courses. Click Join Class to enter the live Jitsi Meet room.
            </p>
          </div>
          <Link href="/attendance" className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-50">
            <QrCode className="h-4 w-4 text-blue-600" />
            <span>{t.attendance}</span>
          </Link>
        </div>

        {error && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}

        {/* Active Meeting Room Embed */}
        {activeRoom && (
          <div className="bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden text-white">
            <div className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800">
              <div>
                <div className="font-bold text-sm">{activeRoom.title} — Live Classroom</div>
                {activeRoom.attendanceStatus && (
                  <div className="text-xs text-emerald-400">Attendance Status: {activeRoom.attendanceStatus}</div>
                )}
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={activeRoom.meetingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold flex items-center gap-1.5"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Open in New Tab</span>
                </a>
                <button
                  onClick={() => setActiveRoom(null)}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700"
                  aria-label="Leave classroom view"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <iframe
              src={activeRoom.meetingUrl}
              allow="camera; microphone; fullscreen; display-capture; autoplay"
              className="w-full h-[480px] border-0 bg-slate-900"
              title={activeRoom.title}
            />
          </div>
        )}

        {/* Sessions List */}
        {sessions.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            No live online classes scheduled for your enrolled courses yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {sessions.map((ses) => {
              const myAtt = ses.attendance?.[0]?.status;
              const joinable = ses.status === 'ACTIVE' || ses.status === 'SCHEDULED';
              return (
                <div key={ses.id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700">{ses.course.code}</span>
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${statusBadge(ses.status)}`}>
                        {ses.status === 'ACTIVE' ? 'LIVE NOW' : ses.status}
                      </span>
                    </div>
                    <h3 className="font-bold text-base text-slate-900">{ses.title}</h3>
                    <div className="text-xs text-slate-600">
                      Trainer: <strong>{ses.trainer.user.fullName}</strong> · {ses.course.title}
                    </div>
                    {ses.description && <p className="text-xs text-slate-600">{ses.description}</p>}
                    {ses.learningObjectives && (
                      <div className="text-xs bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-slate-700">
                        <strong>Learning Objectives:</strong> {ses.learningObjectives}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-3 text-[11px] text-slate-500 pt-1">
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" /> {new Date(ses.startTime).toLocaleString()}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" /> {ses.durationMins} mins
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                    {myAtt ? (
                      <span className="text-xs font-semibold text-emerald-700">Attendance: {myAtt}</span>
                    ) : (
                      <span className="text-xs text-slate-400">Not checked in</span>
                    )}

                    <div className="flex gap-2">
                      {joinable && (
                        <button
                          onClick={() => handleJoinClass(ses)}
                          disabled={joiningId === ses.id}
                          className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5"
                        >
                          <Video className="h-3.5 w-3.5" />
                          <span>{joiningId === ses.id ? 'Joining...' : 'Join Class'}</span>
                        </button>
                      )}
                      {ses.recordingUrl && (
                        <a
                          href={ses.recordingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3.5 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-50"
                        >
                          <PlayCircle className="h-3.5 w-3.5 text-indigo-600" />
                          <span>Recording</span>
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </StudentShell>
  );
}
