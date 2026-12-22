'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Award, Download, Clock, CheckCircle2, XCircle, ShieldAlert, Circle, FolderGit2 } from 'lucide-react';
import { StudentShell } from '@/components/StudentShell';
import { useAuth } from '@/components/AuthProvider';
import { apiRawDownload, apiRequest } from '@/lib/api';

interface CertEnrollment {
  enrollmentId: string;
  course: {
    id: string;
    code: string;
    title: string;
    minModulesRequired: number;
    totalModules: number;
  };
  completedModules: number;
  overallProgressPct: number;
  status: 'NOT_ELIGIBLE' | 'ELIGIBLE' | 'PENDING_VERIFICATION' | 'APPROVED' | 'REJECTED' | 'CERTIFICATE_ISSUED';
  readiness?: {
    lessonsDone: boolean;
    lessonsCompleted: number;
    lessonsTotal: number;
    lessonQuizzesDone: boolean;
    lessonQuizzesPassed: number;
    lessonQuizzesTotal: number;
    finalExamRequired: boolean;
    finalExamDone: boolean;
    projectRequired: boolean;
    projectAssigned: boolean;
    projectSubmitted: boolean;
    projectApproved: boolean;
    projectStatus: string | null;
    projectTitle: string | null;
    eligibleForCertificate: boolean;
    missingRequirements: string[];
  };
  request?: {
    id: string;
    rejectionReason?: string | null;
    certificate?: {
      id: string;
      certificateNumber: string;
      status: string;
      issuedAt: string;
      qrCode?: { token: string } | null;
    } | null;
  } | null;
}

export default function StudentCertificatesPage() {
  const { t } = useAuth();
  const [items, setItems] = useState<CertEnrollment[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const loadCertificates = async () => {
    const data = await apiRequest<CertEnrollment[]>('/certificates/my');
    setItems(data);
  };

  useEffect(() => {
    loadCertificates().catch(() => {});
  }, []);

  const handleRequestVerification = async (enrollmentId: string) => {
    setBusyId(enrollmentId);
    setError('');
    try {
      await apiRequest('/certificates/request', {
        method: 'POST',
        body: JSON.stringify({ enrollmentId })
      });
      await loadCertificates();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit request');
    } finally {
      setBusyId(null);
    }
  };

  const statusBadge = (status: CertEnrollment['status']) => {
    switch (status) {
      case 'CERTIFICATE_ISSUED':
      case 'APPROVED':
        return <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">{t.issued}</span>;
      case 'PENDING_VERIFICATION':
        return <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">{t.awaitingAdmin}</span>;
      case 'ELIGIBLE':
        return <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-800">{t.eligible}</span>;
      case 'REJECTED':
        return <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-800">{t.rejected}</span>;
      default:
        return <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">{t.notEligible}</span>;
    }
  };

  return (
    <StudentShell>
      <div className="space-y-6">
        <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 rounded-2xl p-4 flex items-start gap-3 text-xs text-blue-900 dark:text-blue-200">
          <ShieldAlert className="h-5 w-5 text-blue-600 shrink-0" />
          <div>
            <strong>6-Condition Certificate Eligibility Gate:</strong> Completing lessons and quizzes alone does not qualify you for a certificate. Certificates are generated once mandatory lessons, lesson quizzes, the Final Exam, and your assigned <strong>Practical Final Project</strong> evaluation are all passed/approved.
          </div>
        </div>

        {error && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}

        <div className="grid grid-cols-1 gap-4">
          {items.map((item) => {
            const cert = item.request?.certificate;
            return (
              <div key={item.enrollmentId} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono text-slate-500">{item.course.code}</div>
                    <h3 className="text-lg font-bold text-slate-900">{item.course.title}</h3>
                    <div className="text-xs text-slate-600 mt-1">
                      Completed Modules: {item.completedModules} / {item.course.totalModules} ({item.overallProgressPct}%)
                    </div>
                  </div>
                  {statusBadge(item.status)}
                </div>

                {item.readiness && (
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
                    <div className="font-bold text-slate-800 dark:text-slate-200">Certificate Requirements Checklist</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {[
                        { label: `Mandatory Lessons (${item.readiness.lessonsCompleted}/${item.readiness.lessonsTotal})`, ok: item.readiness.lessonsDone },
                        { label: `Lesson Quizzes (${item.readiness.lessonQuizzesPassed}/${item.readiness.lessonQuizzesTotal})`, ok: item.readiness.lessonQuizzesDone },
                        ...(item.readiness.finalExamRequired ? [{ label: 'Final Course Examination', ok: item.readiness.finalExamDone }] : []),
                        ...(item.readiness.projectRequired
                          ? [
                              { label: 'Practical Project Assigned', ok: item.readiness.projectAssigned },
                              { label: 'Practical Project Submitted', ok: item.readiness.projectSubmitted },
                              { label: `Project Approved (${item.readiness.projectStatus || 'Pending'})`, ok: item.readiness.projectApproved }
                            ]
                          : [])
                      ].map((req) => (
                        <div key={req.label} className={`flex items-center gap-1.5 ${req.ok ? 'text-emerald-700 dark:text-emerald-400 font-semibold' : 'text-slate-500'}`}>
                          {req.ok ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> : <Circle className="h-3.5 w-3.5 shrink-0" />}
                          <span>{req.label}</span>
                        </div>
                      ))}
                    </div>
                    {!item.readiness.eligibleForCertificate && item.readiness.missingRequirements.length > 0 && (
                      <div className="pt-1 text-[11px] text-amber-800 dark:text-amber-300">
                        Remaining: {item.readiness.missingRequirements.join(' · ')}
                      </div>
                    )}
                    {item.readiness.projectRequired && item.readiness.projectAssigned && !item.readiness.projectApproved && (
                      <Link href="/projects" className="inline-flex items-center gap-1.5 text-blue-600 font-semibold hover:underline pt-1">
                        <FolderGit2 className="h-3.5 w-3.5" /> Open Assigned Project: {item.readiness.projectTitle || 'Final Project'}
                      </Link>
                    )}
                  </div>
                )}

                {item.status === 'REJECTED' && item.request?.rejectionReason && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
                    <XCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <div>
                      <strong>Admin Rejection Reason:</strong> {item.request.rejectionReason}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {(item.status === 'ELIGIBLE' || item.status === 'REJECTED') && (
                    <button
                      onClick={() => handleRequestVerification(item.enrollmentId)}
                      disabled={busyId === item.enrollmentId}
                      className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-2"
                    >
                      <Award className="h-4 w-4" />
                      <span>{t.requestVerification}</span>
                    </button>
                  )}

                  {item.status === 'PENDING_VERIFICATION' && (
                    <div className="text-xs text-amber-700 flex items-center gap-1.5 font-medium">
                      <Clock className="h-4 w-4" />
                      <span>Your request is in the Administrator review queue.</span>
                    </div>
                  )}

                  {cert && (
                    <>
                      <button
                        onClick={() => apiRawDownload(`/certificates/${cert.id}/download`, `${cert.certificateNumber}.pdf`)}
                        className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-2"
                      >
                        <Download className="h-4 w-4" />
                        <span>
                          {t.downloadPdf} ({cert.certificateNumber})
                        </span>
                      </button>
                      {cert.qrCode?.token && (
                        <Link
                          href={`/verify/${cert.qrCode.token}`}
                          className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 flex items-center gap-1.5"
                        >
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                          <span>Verify Online</span>
                        </Link>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </StudentShell>
  );
}
