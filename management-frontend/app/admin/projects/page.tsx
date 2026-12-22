'use client';

import React, { useEffect, useState } from 'react';
import { FolderGit2, ExternalLink, Download, CheckCircle2, AlertTriangle, Send } from 'lucide-react';
import { ManagementShell } from '@/components/ManagementShell';
import { apiRawDownload, apiRequest } from '@/lib/api';

interface SubmissionItem {
  id: string;
  repoUrl?: string | null;
  liveUrl?: string | null;
  notes?: string | null;
  codeSnippet?: string | null;
  codeLanguage?: string | null;
  attachmentsJson?: Array<{ originalName: string; storedName: string; sizeBytes: number }>;
  autoTestResultJson?: {
    automatedScoreHint?: number;
    checks?: Array<{ name: string; passed: boolean; detail: string }>;
    sandboxResult?: { stdout: string; stderr: string; exitCode: number } | null;
  };
  aiReviewFeedback?: string | null;
  status: 'SUBMITTED' | 'NEEDS_REVISION' | 'APPROVED' | 'REJECTED';
  scorePct?: number | null;
  trainerFeedback?: string | null;
  attemptNumber: number;
  submittedAt: string;
  student: { user: { fullName: string; email: string } };
  assignment: {
    course: { id: string; code: string; title: string };
    project: { title: string; passingScorePct: number };
  };
}

export default function ManagementProjectReviewsPage() {
  const [submissions, setSubmissions] = useState<SubmissionItem[]>([]);
  const [statusFilter, setStatusFilter] = useState('SUBMITTED');
  const [selectedId, setSelectedId] = useState('');
  const [decision, setDecision] = useState<'APPROVED' | 'NEEDS_REVISION' | 'REJECTED'>('APPROVED');
  const [scorePct, setScorePct] = useState(85);
  const [feedback, setFeedback] = useState('');
  const [missingReq, setMissingReq] = useState('');
  const [errorsText, setErrorsText] = useState('');
  const [improvementsText, setImprovementsText] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const loadSubmissions = async (st = statusFilter) => {
    const query = st === 'ALL' ? '' : `?status=${encodeURIComponent(st)}`;
    const data = await apiRequest<SubmissionItem[]>(`/projects/submissions${query}`);
    setSubmissions(data);
    if (data.length > 0 && !data.find((d) => d.id === selectedId)) {
      setSelectedId(data[0].id);
    }
  };

  useEffect(() => {
    loadSubmissions(statusFilter).catch(() => {});
  }, [statusFilter]);

  const active = submissions.find((s) => s.id === selectedId) || null;

  const handleReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!active) return;
    setSaving(true);
    setMsg('');
    setError('');
    try {
      const splitLines = (s: string) =>
        s
          .split(/\n|;/)
          .map((x) => x.trim())
          .filter(Boolean);

      const res = await apiRequest<{ certificateAutoIssued: boolean }>(`/projects/submissions/${active.id}/review`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          scorePct: Number(scorePct),
          trainerFeedback: feedback,
          missingRequirements: splitLines(missingReq),
          identifiedErrors: splitLines(errorsText),
          improvements: splitLines(improvementsText)
        })
      });
      setMsg(
        res.certificateAutoIssued
          ? 'Project Approved! All 6 certificate conditions passed — official PDF + QR Certificate has been automatically issued!'
          : `Review saved (${decision.replace('_', ' ')}). Student has been notified.`
      );
      setFeedback('');
      setMissingReq('');
      setErrorsText('');
      setImprovementsText('');
      await loadSubmissions(statusFilter);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save review');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ManagementShell allowedRoles={['TRAINER', 'ADMIN', 'SUPER_ADMIN']}>
      <div className="space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <FolderGit2 className="h-5 w-5 text-indigo-600" /> Practical Project Submissions &amp; Evaluation Queue
            </h2>
            <p className="text-xs text-slate-500">
              AI pre-checks assist evaluation only. Approving a passing project triggers the 6-condition certificate eligibility check.
            </p>
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold"
          >
            {['SUBMITTED', 'NEEDS_REVISION', 'APPROVED', 'REJECTED', 'ALL'].map((st) => (
              <option key={st} value={st}>{st.replace('_', ' ')}</option>
            ))}
          </select>
        </div>

        {msg && <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-semibold">{msg}</div>}
        {error && <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">{error}</div>}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <aside className="lg:col-span-4 space-y-2.5">
            {submissions.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 text-xs text-slate-500">
                No submissions found for filter &ldquo;{statusFilter}&rdquo;.
              </div>
            ) : (
              submissions.map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    setSelectedId(s.id);
                    setScorePct(s.scorePct ?? 85);
                  }}
                  className={`w-full text-left p-4 rounded-2xl border transition space-y-1.5 ${
                    s.id === selectedId ? 'bg-indigo-50 border-indigo-500' : 'bg-white border-slate-200 hover:border-indigo-300'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-mono text-slate-500">{s.assignment.course.code}</span>
                    <span className="font-bold text-indigo-700">{s.status.replace('_', ' ')}</span>
                  </div>
                  <div className="font-bold text-sm text-slate-900">{s.student.user.fullName}</div>
                  <div className="text-xs text-slate-600 truncate">{s.assignment.project.title}</div>
                  <div className="text-[11px] text-slate-400">Attempt #{s.attemptNumber} · {new Date(s.submittedAt).toLocaleDateString()}</div>
                </button>
              ))
            )}
          </aside>

          {active && (
            <div className="lg:col-span-8 space-y-5">
              <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <div className="font-mono text-indigo-600">{active.assignment.course.code} — {active.assignment.course.title}</div>
                    <h3 className="text-base font-bold text-slate-900">{active.assignment.project.title}</h3>
                    <div className="text-slate-600">Student: <strong>{active.student.user.fullName}</strong> ({active.student.user.email}) · Pass: {active.assignment.project.passingScorePct}%</div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-slate-100 font-bold">Attempt #{active.attemptNumber}</span>
                </div>

                <div className="flex flex-wrap gap-3">
                  {active.repoUrl && (
                    <a href={active.repoUrl} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50 text-blue-700 font-semibold flex items-center gap-1">
                      <ExternalLink className="h-3.5 w-3.5" /> Open GitHub Repo
                    </a>
                  )}
                  {active.liveUrl && (
                    <a href={active.liveUrl} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 font-semibold flex items-center gap-1">
                      <ExternalLink className="h-3.5 w-3.5" /> Open Live Demo
                    </a>
                  )}
                  {(active.attachmentsJson || []).map((att) => (
                    <button
                      key={att.storedName}
                      type="button"
                      onClick={() => apiRawDownload(`/projects/files/${active.id}/${att.storedName}`, att.originalName)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 font-semibold flex items-center gap-1"
                    >
                      <Download className="h-3.5 w-3.5" /> {att.originalName}
                    </button>
                  ))}
                </div>

                {active.notes && (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <strong>Student Notes:</strong> {active.notes}
                  </div>
                )}

                {active.codeSnippet && (
                  <pre className="p-3.5 rounded-xl bg-slate-950 text-slate-100 font-mono overflow-x-auto max-h-60">
                    {active.codeSnippet}
                  </pre>
                )}

                {active.aiReviewFeedback && (
                  <div className="p-3 rounded-xl bg-violet-50 border border-violet-200 text-violet-900 space-y-1.5">
                    <div className="font-bold">Automated &amp; AI Pre-Review Summary (Assistive Only)</div>
                    <p>{active.aiReviewFeedback}</p>
                    {(active.autoTestResultJson?.checks || []).map((ck, i) => (
                      <div key={i} className="flex items-center gap-1.5 text-[11px]">
                        {ck.passed ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />}
                        <span><strong>{ck.name}:</strong> {ck.detail}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <form onSubmit={handleReview} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 text-xs">
                <h4 className="font-bold text-sm text-slate-900">Submit Evaluation Decision</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Decision</label>
                    <select
                      value={decision}
                      onChange={(e) => setDecision(e.target.value as typeof decision)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 font-semibold"
                    >
                      <option value="APPROVED">APPROVE (Eligible for Certificate Check)</option>
                      <option value="NEEDS_REVISION">NEEDS REVISION (Allow Resubmission)</option>
                      <option value="REJECTED">REJECT</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Rubric Score (%)</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      required
                      value={scorePct}
                      onChange={(e) => setScorePct(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 font-semibold"
                    />
                  </div>
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Detailed Reviewer Feedback</label>
                  <textarea
                    rows={3}
                    required
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    placeholder="Provide clear, constructive feedback referencing rubric criteria..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <textarea rows={2} value={missingReq} onChange={(e) => setMissingReq(e.target.value)} placeholder="Missing requirements (; or newline)" className="rounded-lg border border-slate-300 px-3 py-2" />
                  <textarea rows={2} value={errorsText} onChange={(e) => setErrorsText(e.target.value)} placeholder="Identified errors (; or newline)" className="rounded-lg border border-slate-300 px-3 py-2" />
                  <textarea rows={2} value={improvementsText} onChange={(e) => setImprovementsText(e.target.value)} placeholder="Improvements (; or newline)" className="rounded-lg border border-slate-300 px-3 py-2" />
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold flex items-center gap-2"
                >
                  <Send className="h-3.5 w-3.5" />
                  {saving ? 'Saving Evaluation...' : 'Record Evaluation'}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </ManagementShell>
  );
}
