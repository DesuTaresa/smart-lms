'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, CheckCircle2, Clock, XCircle, KeyRound } from 'lucide-react';
import { StudentShell } from '@/components/StudentShell';
import { useAuth } from '@/components/AuthProvider';
import { apiRequest } from '@/lib/api';

interface AttendanceHistoryItem {
  sessionId: string;
  title: string;
  course: { code: string; title: string };
  trainerName: string;
  startTime: string;
  endTime: string;
  gracePeriodMins: number;
  sessionStatus: string;
  attendanceStatus: 'PRESENT' | 'LATE' | 'ABSENT' | 'UPCOMING';
  scannedAt: string | null;
}

interface AttendanceResponse {
  summary: {
    totalSessions: number;
    presentSessions: number;
    lateSessions: number;
    absentSessions: number;
    attendancePct: number;
  };
  history: AttendanceHistoryItem[];
}

export default function StudentAttendancePage() {
  const { t } = useAuth();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const scannerRef = useRef<{ stop: () => void; destroy: () => void } | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [manualToken, setManualToken] = useState('');
  const [scanSuccess, setScanSuccess] = useState('');
  const [scanError, setScanError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [data, setData] = useState<AttendanceResponse | null>(null);

  const loadAttendance = async () => {
    const res = await apiRequest<AttendanceResponse>('/attendance/my');
    setData(res);
  };

  useEffect(() => {
    loadAttendance().catch(() => {});
    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop();
        scannerRef.current.destroy();
      }
    };
  }, []);

  const submitScannedToken = async (tokenValue: string) => {
    if (!tokenValue.trim() || submitting) return;
    setSubmitting(true);
    setScanError('');
    setScanSuccess('');
    try {
      const res = await apiRequest<{ message: string; record: { status: string } }>('/attendance/scan', {
        method: 'POST',
        body: JSON.stringify({ token: tokenValue.trim() })
      });
      setScanSuccess(`${res.message} (Status: ${res.record.status})`);
      setManualToken('');
      await loadAttendance();
      stopCamera();
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Unable to record attendance');
    } finally {
      setSubmitting(false);
    }
  };

  const startCamera = async () => {
    setCameraError('');
    setScanError('');
    try {
      const QrScanner = (await import('qr-scanner')).default;
      QrScanner.WORKER_PATH = '/qr-scanner-worker.min.js';
      if (!videoRef.current) return;

      const scanner = new QrScanner(
        videoRef.current,
        (result) => {
          const decoded = typeof result === 'string' ? result : result.data;
          if (decoded) submitScannedToken(decoded);
        },
        {
          preferredCamera: 'environment',
          highlightScanRegion: true,
          highlightCodeOutline: true
        }
      );

      await scanner.start();
      scannerRef.current = scanner;
      setCameraActive(true);
    } catch (err) {
      setCameraActive(false);
      setCameraError(
        err instanceof Error
          ? `Camera access unavailable (${err.message}). Use the verified session token fallback on the right.`
          : 'Camera permission denied or unavailable. Use the token fallback below.'
      );
    }
  };

  const stopCamera = () => {
    if (scannerRef.current) {
      scannerRef.current.stop();
      scannerRef.current.destroy();
      scannerRef.current = null;
    }
    setCameraActive(false);
  };

  const badgeClass = (status: AttendanceHistoryItem['attendanceStatus']) => {
    if (status === 'PRESENT') return 'bg-emerald-100 text-emerald-800';
    if (status === 'LATE') return 'bg-amber-100 text-amber-800';
    if (status === 'ABSENT') return 'bg-red-100 text-red-800';
    return 'bg-slate-100 text-slate-700';
  };

  return (
    <StudentShell>
      <div className="space-y-6">
        {/* Scanner + Fallback Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">{t.attendanceTitle}</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Present: within 15 minutes of session start · Late: after 15 minutes · Absent: no valid scan before close
                </p>
              </div>
              {cameraActive ? (
                <button
                  onClick={stopCamera}
                  className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold flex items-center gap-2"
                >
                  <CameraOff className="h-4 w-4" />
                  <span>{t.stopCamera}</span>
                </button>
              ) : (
                <button
                  onClick={startCamera}
                  className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-2"
                >
                  <Camera className="h-4 w-4" />
                  <span>{t.startCamera}</span>
                </button>
              )}
            </div>

            <div className="relative rounded-2xl bg-slate-950 aspect-video max-h-80 w-full overflow-hidden flex items-center justify-center border border-slate-800">
              <video ref={videoRef} className="w-full h-full object-cover" muted playsInline />
              {!cameraActive && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400 text-xs gap-2 p-4 text-center">
                  <Camera className="h-8 w-8 text-slate-500" />
                  <span>Click &ldquo;{t.startCamera}&rdquo; and allow camera permission to scan the session QR code.</span>
                </div>
              )}
            </div>

            {cameraError && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">{cameraError}</div>
            )}
            {scanSuccess && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-semibold">
                {scanSuccess}
              </div>
            )}
            {scanError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{scanError}</div>
            )}
          </div>

          {/* Device fallback & rules */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 flex flex-col justify-between">
            <div className="space-y-3">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-blue-600" /> Camera Unavailable Fallback
              </h3>
              <p className="text-xs text-slate-500">
                If your device has no webcam, enter the official session QR token displayed by your trainer. Status is still evaluated strictly by backend server time.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submitScannedToken(manualToken);
                }}
                className="space-y-3"
              >
                <input
                  type="text"
                  required
                  value={manualToken}
                  onChange={(e) => setManualToken(e.target.value)}
                  placeholder="SES-QR-..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                >
                  {submitting ? 'Validating on server...' : 'Submit Attendance Token'}
                </button>
              </form>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
              <div className="flex items-center gap-2 text-emerald-700 font-semibold">
                <CheckCircle2 className="h-3.5 w-3.5" /> Present: Before or first 15 mins
              </div>
              <div className="flex items-center gap-2 text-amber-700 font-semibold">
                <Clock className="h-3.5 w-3.5" /> Late: More than 15 mins after start
              </div>
              <div className="flex items-center gap-2 text-red-700 font-semibold">
                <XCircle className="h-3.5 w-3.5" /> Absent: No valid scan before close
              </div>
            </div>
          </div>
        </div>

        {/* Summary KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {[
            { label: t.totalSessions, val: data?.summary.totalSessions ?? 0, tone: 'text-slate-900' },
            { label: t.present, val: data?.summary.presentSessions ?? 0, tone: 'text-emerald-600' },
            { label: t.late, val: data?.summary.lateSessions ?? 0, tone: 'text-amber-600' },
            { label: t.absent, val: data?.summary.absentSessions ?? 0, tone: 'text-red-600' },
            { label: t.attendancePct, val: `${data?.summary.attendancePct ?? 100}%`, tone: 'text-blue-600' }
          ].map((kpi) => (
            <div key={kpi.label} className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="text-[11px] text-slate-500">{kpi.label}</div>
              <div className={`text-xl font-bold mt-1 ${kpi.tone}`}>{kpi.val}</div>
            </div>
          ))}
        </div>

        {/* Attendance History */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <h3 className="font-bold text-sm text-slate-900">Training Session Attendance History</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3">Session</th>
                  <th className="py-2 pr-3">Course</th>
                  <th className="py-2 pr-3">Start Time</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Server Scan Time</th>
                </tr>
              </thead>
              <tbody>
                {data?.history.map((row) => (
                  <tr key={row.sessionId} className="border-b border-slate-100">
                    <td className="py-2.5 pr-3 font-semibold text-slate-900">{row.title}</td>
                    <td className="py-2.5 pr-3">{row.course.code}</td>
                    <td className="py-2.5 pr-3">{new Date(row.startTime).toLocaleString()}</td>
                    <td className="py-2.5 pr-3">
                      <span className={`px-2 py-0.5 rounded-full font-semibold ${badgeClass(row.attendanceStatus)}`}>
                        {row.attendanceStatus}
                      </span>
                    </td>
                    <td className="py-2.5 text-slate-500">{row.scannedAt ? new Date(row.scannedAt).toLocaleString() : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </StudentShell>
  );
}
