'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  FolderGit2,
  Upload,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ExternalLink,
  Download,
  Lock,
  Send
} from 'lucide-react';
import { StudentShell } from '@/components/StudentShell';
import { apiRawDownload, apiRequest } from '@/lib/api';

interface RubricItem {
  name: string;
  weightPct: number;
  description: string;
}

interface CourseProjectSpec {
  id: string;
  title: string;
  description: string;
  objectives: string[];
  requiredFeatures: string[];
  technicalRequirements: string[];
  stepByStepInstructions: string[];
  expectedResult: string;
  evaluationCriteria: RubricItem[];
  deadlineDays?: number | null;
  submissionInstructions: string;
  passingScorePct: number;
}

interface SubmissionRecord {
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
  status: string;
  scorePct?: number | null;
  trainerFeedback?: string | null;
  missingRequirements?: string[];
  identifiedErrors?: string[];
  improvements?: string[];
  attemptNumber: number;
  submittedAt: string;
}

interface AssignmentRecord {
  id: string;
  status: 'ASSIGNED' | 'SUBMITTED' | 'NEEDS_REVISION' | 'APPROVED' | 'REJECTED';
  assignedAt: string;
  dueAt?: string | null;
  course: { id: string; code: string; title: string; difficulty: string };
  project: CourseProjectSpec;
  submissions: SubmissionRecord[];
}

interface UpcomingProject {
  course: { id: string; code: string; title: string; difficulty: string };
  project: CourseProjectSpec;
  overallProgressPct: number;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      resolve(result.includes(',') ? result.split(',')[1] : result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function StudentProjectsPage() {
  const [assignments, setAssignments] = useState<AssignmentRecord[]>([]);
  const [upcoming, setUpcoming] = useState<UpcomingProject[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const [repoUrl, setRepoUrl] = useState('');
  const [liveUrl, setLiveUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [codeLanguage, setCodeLanguage] = useState('javascript');
  const [codeSnippet, setCodeSnippet] = useState('');
  const [files, setFiles] = useState<File[]>([]);

  const loadProjects = async () => {
    setLoading(true);
    try {
      const data = await apiRequest<{ assignments: AssignmentRecord[]; upcomingCourseProjects: UpcomingProject[] }>('/projects/my');
      setAssignments(data.assignments);
      setUpcoming(data.upcomingCourseProjects);
      if (!selectedId && data.assignments.length > 0) setSelectedId(data.assignments[0].id);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProjects().catch(() => setLoading(false));
  }, []);

  const active = assignments.find((a) => a.id === selectedId) || null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!active) return;
    setSubmitting(true);
    setError('');
    setMsg('');
    try {
      const attachments = await Promise.all(
        files.map(async (f) => ({
          fileName: f.name,
          mimeType: f.type || 'application/octet-stream',
          contentBase64: await fileToBase64(f)
        }))
      );
      await apiRequest(`/projects/${active.id}/submit`, {
        method: 'POST',
        body: JSON.stringify({
          repoUrl: repoUrl.trim() || undefined,
          liveUrl: liveUrl.trim() || undefined,
          notes: notes.trim() || undefined,
          codeSnippet: codeSnippet.trim() || undefined,
          codeLanguage,
          attachments
        })
      });
      setMsg('Project submitted successfully! Automated pre-checks completed and reviewers have been notified.');
      setRepoUrl('');
      setLiveUrl('');
      setNotes('');
      setCodeSnippet('');
      setFiles([]);
      await loadProjects();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit project.');
    } finally {
      setSubmitting(false);
    }
  };

  const statusBadge = (status: AssignmentRecord['status']) => {
    const map: Record<string, string> = {
      APPROVED: 'bg-emerald-100 text-emerald-800',
      SUBMITTED: 'bg-amber-100 text-amber-800',
      NEEDS_REVISION: 'bg-orange-100 text-orange-800',
      REJECTED: 'bg-red-100 text-red-800',
      ASSIGNED: 'bg-blue-100 text-blue-800'
    };
    return (
      <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${map[status] || 'bg-slate-100 text-slate-700'}`}>
        {status.replace('_', ' ')}
      </span>
    );
  };

  return (
    <StudentShell>
      <div className="space-y-6">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FolderGit2 className="h-5 w-5 text-blue-600" /> Practical Final Projects
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Completing lessons and quizzes alone does not issue a certificate. Submit and pass your assigned practical final project to unlock your official PDF + QR credential.
            </p>
          </div>
          <Link href="/certificates" className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800">
            View Certificate Readiness
          </Link>
        </div>

        {loading && <div className="text-xs text-slate-500">Loading your projects...</div>}

        {msg && <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-semibold">{msg}</div>}
        {error && <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">{error}</div>}

        {assignments.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <aside className="lg:col-span-4 space-y-2.5">
              <div className="text-xs font-bold uppercase text-slate-500 px-1">Assigned Projects ({assignments.length})</div>
              {assignments.map((a) => (
                <button
                  key={a.id}
                  onClick={() => setSelectedId(a.id)}
                  className={`w-full text-left p-4 rounded-2xl border transition space-y-2 ${
                    a.id === selectedId
                      ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-500'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-blue-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-slate-500">{a.course.code}</span>
                    {statusBadge(a.status)}
                  </div>
                  <div className="font-bold text-sm text-slate-900 dark:text-white">{a.project.title}</div>
                  <div className="text-[11px] text-slate-500">
                    Attempts: {a.submissions.length} · Pass: {a.project.passingScorePct}%
                  </div>
                </button>
              ))}
            </aside>

            {active && (
              <div className="lg:col-span-8 space-y-6">
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                    <div>
                      <div className="text-xs font-mono text-blue-600">{active.course.code} · {active.course.title}</div>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">{active.project.title}</h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{active.project.description}</p>
                    </div>
                    <div className="text-right space-y-1">
                      {statusBadge(active.status)}
                      {active.dueAt && (
                        <div className="text-[11px] text-slate-500 flex items-center justify-end gap-1">
                          <Clock className="h-3 w-3" /> Due: {new Date(active.dueAt).toLocaleDateString()}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* All 10 Instruction Sections */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 space-y-1.5">
                      <div className="font-bold text-slate-900 dark:text-white">Objectives</div>
                      <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                        {active.project.objectives.map((x, i) => <li key={i}>{x}</li>)}
                      </ul>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 space-y-1.5">
                      <div className="font-bold text-slate-900 dark:text-white">Required Features</div>
                      <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                        {active.project.requiredFeatures.map((x, i) => <li key={i}>{x}</li>)}
                      </ul>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 space-y-1.5">
                      <div className="font-bold text-slate-900 dark:text-white">Technical Requirements</div>
                      <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                        {active.project.technicalRequirements.map((x, i) => <li key={i}>{x}</li>)}
                      </ul>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 space-y-1.5">
                      <div className="font-bold text-slate-900 dark:text-white">Step-by-Step Instructions</div>
                      <ol className="list-decimal pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                        {active.project.stepByStepInstructions.map((x, i) => <li key={i}>{x}</li>)}
                      </ol>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 text-xs space-y-1">
                    <div><strong>Expected Final Result:</strong> {active.project.expectedResult}</div>
                    <div><strong>Submission Instructions:</strong> {active.project.submissionInstructions}</div>
                  </div>

                  {/* Evaluation Rubric */}
                  <div className="space-y-2">
                    <div className="text-xs font-bold uppercase text-slate-500">Evaluation Criteria (Passing: {active.project.passingScorePct}%)</div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                        <thead className="bg-slate-100 dark:bg-slate-800 text-left">
                          <tr>
                            <th className="p-2.5">Criterion</th>
                            <th className="p-2.5">Weight</th>
                            <th className="p-2.5">Description</th>
                          </tr>
                        </thead>
                        <tbody>
                          {active.project.evaluationCriteria.map((c, i) => (
                            <tr key={i} className="border-t border-slate-200 dark:border-slate-800">
                              <td className="p-2.5 font-semibold">{c.name}</td>
                              <td className="p-2.5">{c.weightPct}%</td>
                              <td className="p-2.5 text-slate-600 dark:text-slate-300">{c.description}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>

                {/* Submission / Resubmission Form */}
                {active.status !== 'APPROVED' && (
                  <form onSubmit={handleSubmit} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                    <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                      <Upload className="h-4 w-4 text-blue-600" />
                      {active.submissions.length > 0 ? 'Resubmit Project Revision' : 'Submit Your Practical Project'}
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="url"
                        value={repoUrl}
                        onChange={(e) => setRepoUrl(e.target.value)}
                        placeholder="GitHub Repository URL (https://github.com/...)"
                        className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                      />
                      <input
                        type="url"
                        value={liveUrl}
                        onChange={(e) => setLiveUrl(e.target.value)}
                        placeholder="Live Demo URL (optional)"
                        className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <select
                        value={codeLanguage}
                        onChange={(e) => setCodeLanguage(e.target.value)}
                        className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                      >
                        {['html', 'css', 'javascript', 'python', 'c', 'cpp', 'java', 'php', 'sql', 'text'].map((l) => (
                          <option key={l} value={l}>{l.toUpperCase()}</option>
                        ))}
                      </select>
                      <label className="sm:col-span-2 flex items-center gap-2 rounded-xl border border-dashed border-slate-400 dark:border-slate-600 px-3 py-2 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                        <Upload className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                        <span className="truncate">
                          {files.length > 0 ? `${files.length} file(s): ${files.map((f) => f.name).join(', ')}` : 'Attach ZIP, PDF, screenshots, or source files (max 5 files, 15MB each)'}
                        </span>
                        <input
                          type="file"
                          multiple
                          className="hidden"
                          onChange={(e) => setFiles(Array.from(e.target.files || []).slice(0, 5))}
                        />
                      </label>
                    </div>
                    <textarea
                      rows={5}
                      value={codeSnippet}
                      onChange={(e) => setCodeSnippet(e.target.value)}
                      placeholder="Optional inline main source code snippet for automated sandbox pre-check..."
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono"
                    />
                    <textarea
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Brief notes describing implemented features, how to run, or changes made in this revision..."
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-2"
                    >
                      <Send className="h-3.5 w-3.5" />
                      {submitting ? 'Uploading & Running Pre-Checks...' : 'Submit Project'}
                    </button>
                  </form>
                )}

                {/* Submission & Evaluation History */}
                {active.submissions.length > 0 && (
                  <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                    <h4 className="font-bold text-sm text-slate-900 dark:text-white">Submission &amp; Evaluation History</h4>
                    {active.submissions.map((sub) => (
                      <div key={sub.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold">Attempt #{sub.attemptNumber} · {new Date(sub.submittedAt).toLocaleString()}</span>
                          <div className="flex items-center gap-2">
                            {sub.scorePct !== null && sub.scorePct !== undefined && (
                              <span className="font-bold text-blue-600">Score: {sub.scorePct}%</span>
                            )}
                            {statusBadge(sub.status as AssignmentRecord['status'])}
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-3">
                          {sub.repoUrl && (
                            <a href={sub.repoUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline flex items-center gap-1">
                              <ExternalLink className="h-3 w-3" /> GitHub Repo
                            </a>
                          )}
                          {sub.liveUrl && (
                            <a href={sub.liveUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline flex items-center gap-1">
                              <ExternalLink className="h-3 w-3" /> Live Demo
                            </a>
                          )}
                          {(sub.attachmentsJson || []).map((att) => (
                            <button
                              key={att.storedName}
                              type="button"
                              onClick={() => apiRawDownload(`/projects/files/${sub.id}/${att.storedName}`, att.originalName)}
                              className="text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1"
                            >
                              <Download className="h-3 w-3" /> {att.originalName}
                            </button>
                          ))}
                        </div>
                        {sub.aiReviewFeedback && (
                          <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            <strong>Automated &amp; AI Pre-Check:</strong> {sub.aiReviewFeedback}
                          </div>
                        )}
                        {sub.autoTestResultJson?.checks && sub.autoTestResultJson.checks.length > 0 && (
                          <div className="space-y-1">
                            {sub.autoTestResultJson.checks.map((ck, i) => (
                              <div key={i} className="flex items-center gap-2 text-[11px]">
                                {ck.passed ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" /> : <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" />}
                                <span><strong>{ck.name}:</strong> {ck.detail}</span>
                              </div>
                            ))}
                          </div>
                        )}
                        {sub.trainerFeedback && (
                          <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 space-y-1">
                            <div><strong>Reviewer Feedback:</strong> {sub.trainerFeedback}</div>
                            {sub.missingRequirements && sub.missingRequirements.length > 0 && (
                              <div><strong>Missing Requirements:</strong> {sub.missingRequirements.join('; ')}</div>
                            )}
                            {sub.identifiedErrors && sub.identifiedErrors.length > 0 && (
                              <div><strong>Identified Errors:</strong> {sub.identifiedErrors.join('; ')}</div>
                            )}
                            {sub.improvements && sub.improvements.length > 0 && (
                              <div><strong>Suggested Improvements:</strong> {sub.improvements.join('; ')}</div>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Upcoming / Locked Course Projects */}
        {upcoming.length > 0 && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
              <Lock className="h-4 w-4 text-slate-500" /> Upcoming Course Projects (Auto-Assigned After Lessons, Quizzes &amp; Final Exam)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {upcoming.map((u) => (
                <Link
                  key={u.course.id}
                  href={`/courses/${u.course.id}`}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-blue-400 transition space-y-1.5"
                >
                  <div className="text-[11px] font-mono text-slate-500">{u.course.code} · Progress: {u.overallProgressPct}%</div>
                  <div className="font-bold text-sm text-slate-900 dark:text-white">{u.project.title}</div>
                  <div className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">{u.project.description}</div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {!loading && assignments.length === 0 && upcoming.length === 0 && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">No enrolled course projects yet.</p>
            <Link href="/courses" className="inline-block px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold">
              Browse Courses &amp; Enroll
            </Link>
          </div>
        )}
      </div>
    </StudentShell>
  );
}
