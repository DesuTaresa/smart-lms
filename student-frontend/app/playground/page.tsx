'use client';

import React, { useEffect, useState } from 'react';
import { StudentShell } from '@/components/StudentShell';
import { CodingPlayground } from '@/components/CodingPlayground';
import { apiRequest } from '@/lib/api';

interface SubmissionItem {
  id: string;
  language: string;
  passed: boolean;
  feedback?: string;
  createdAt: string;
  lesson?: { title: string } | null;
}

export default function StudentPlaygroundPage() {
  const [submissions, setSubmissions] = useState<SubmissionItem[]>([]);

  useEffect(() => {
    apiRequest<SubmissionItem[]>('/playground/submissions/my').then(setSubmissions).catch(() => {});
  }, []);

  return (
    <StudentShell>
      <div className="space-y-6">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Interactive Multi-Language Coding Playground</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Practice HTML, CSS, JavaScript with live preview OR execute Python, C, C++, Java, and PHP inside our isolated sandbox.
          </p>
        </div>

        <CodingPlayground initialLanguage="html" />

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white">Recent Challenge Submissions</h3>
          {submissions.length === 0 ? (
            <p className="text-xs text-slate-500">No challenge submissions yet. Open any course lesson to submit coding exercises.</p>
          ) : (
            <div className="space-y-2">
              {submissions.map((s) => (
                <div key={s.id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-mono font-bold uppercase text-blue-600">{s.language}</span> ·{' '}
                    <span className="font-semibold">{s.lesson?.title || 'Playground'}</span>
                    <div className="text-slate-500 mt-0.5">{s.feedback}</div>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full font-bold ${s.passed ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'}`}>
                    {s.passed ? 'PASSED' : 'TRY AGAIN'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </StudentShell>
  );
}
