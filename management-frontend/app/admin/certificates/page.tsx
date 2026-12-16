'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, XCircle, Download, Ban } from 'lucide-react';
import { ManagementShell } from '@/components/ManagementShell';
import { apiRawDownload, apiRequest } from '@/lib/api';

interface CertReqRow {
  id: string;
  status: string;
  requestedAt?: string;
  rejectionReason?: string | null;
  eligibilitySnapshot?: { completedModules?: number; totalModules?: number; overallProgressPct?: number };
  student: { studentCode: string; user: { fullName: string; email: string } };
  course: { code: string; title: string };
  enrollment: { overallProgressPct: number };
  certificate?: { id: string; certificateNumber: string; status: string; qrCode?: { token: string } } | null;
}

export default function AdminCertificatesPage() {
  const [requests, setRequests] = useState<CertReqRow[]>([]);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [reasonInput, setReasonInput] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadRequests = async () => {
    const list = await apiRequest<CertReqRow[]>('/certificates/requests');
    setRequests(list);
  };

  useEffect(() => {
    loadRequests().catch(() => {});
  }, []);

  const handleApprove = async (id: string) => {
    setError('');
    setMessage('');
    try {
      await apiRequest(`/certificates/requests/${id}/review`, {
        method: 'POST',
        body: JSON.stringify({ decision: 'APPROVE' })
      });
      setMessage('Certificate approved and generated with official PDF + QR code.');
      await loadRequests();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Approval failed');
    }
  };

  const handleReject = async (id: string) => {
    setError('');
    setMessage('');
    try {
      await apiRequest(`/certificates/requests/${id}/review`, {
        method: 'POST',
        body: JSON.stringify({ decision: 'REJECT', rejectionReason: reasonInput })
      });
      setRejectingId(null);
      setReasonInput('');
      setMessage('Certificate request rejected with reason sent to student.');
      await loadRequests();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rejection failed');
    }
  };

  const handleRevoke = async (certId: string) => {
    const reason = window.prompt('Enter official reason to revoke this certificate:');
    if (!reason || reason.trim().length < 5) return;
    await apiRequest(`/certificates/${certId}/revoke`, {
      method: 'POST',
      body: JSON.stringify({ reason })
    });
    setMessage('Certificate revoked.');
    await loadRequests();
  };

  return (
    <ManagementShell allowedRoles={['ADMIN', 'SUPER_ADMIN']}>
      <div className="space-y-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <h2 className="text-lg font-bold text-slate-900">Certificate Verification &amp; Approval Queue</h2>
          <p className="text-xs text-slate-500 mt-1">
            Certificates are NEVER auto-issued. Review student progress below before approving PDF + QR generation or rejecting with a reason.
          </p>
        </div>

        {message && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{message}</div>}
        {error && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}

        <div className="space-y-3">
          {requests.map((r) => (
            <div key={r.id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-mono text-slate-500">
                    {r.student.studentCode} · {r.student.user.email}
                  </div>
                  <div className="font-bold text-base text-slate-900">
                    {r.student.user.fullName} — {r.course.title} ({r.course.code})
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5">
                    Progress: <strong>{r.enrollment.overallProgressPct}%</strong> · Modules Completed:{' '}
                    {r.eligibilitySnapshot?.completedModules ?? '-'} / {r.eligibilitySnapshot?.totalModules ?? '-'}
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-800 w-fit">
                  {r.status}
                </span>
              </div>

              {r.rejectionReason && (
                <div className="text-xs text-red-700 bg-red-50 p-2.5 rounded-lg">
                  Rejection Reason: {r.rejectionReason}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {r.status === 'PENDING_VERIFICATION' && (
                  <>
                    <button
                      onClick={() => handleApprove(r.id)}
                      className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Approve &amp; Issue PDF + QR</span>
                    </button>
                    <button
                      onClick={() => {
                        setRejectingId(r.id);
                        setReasonInput('');
                      }}
                      className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold flex items-center gap-1.5"
                    >
                      <XCircle className="h-4 w-4" />
                      <span>Reject with Reason</span>
                    </button>
                  </>
                )}

                {r.certificate && (
                  <>
                    <button
                      onClick={() => apiRawDownload(`/certificates/${r.certificate!.id}/download`, `${r.certificate!.certificateNumber}.pdf`)}
                      className="px-3.5 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download PDF ({r.certificate.certificateNumber})</span>
                    </button>
                    {r.certificate.status === 'ACTIVE' && (
                      <button
                        onClick={() => handleRevoke(r.certificate!.id)}
                        className="px-3.5 py-2 rounded-lg border border-red-300 text-red-700 text-xs font-semibold flex items-center gap-1.5"
                      >
                        <Ban className="h-3.5 w-3.5" />
                        <span>Revoke Certificate</span>
                      </button>
                    )}
                  </>
                )}
              </div>

              {rejectingId === r.id && (
                <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-100">
                  <input
                    type="text"
                    value={reasonInput}
                    onChange={(e) => setReasonInput(e.target.value)}
                    placeholder="Enter mandatory rejection reason for the student..."
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                  <button
                    onClick={() => handleReject(r.id)}
                    className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold"
                  >
                    Confirm Rejection
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </ManagementShell>
  );
}
