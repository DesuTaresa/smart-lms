'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Sparkles, Lightbulb, CheckCircle2, XCircle, TrendingUp, BookOpen } from 'lucide-react';
import { StudentShell } from '@/components/StudentShell';
import { apiRequest } from '@/lib/api';

interface WeakArea {
  topic: string;
  courseId: string;
  courseCode: string;
  lessonId: string | null;
  attempts: number;
  avgScore: number;
  recommendedDifficulty: 'EASY' | 'MEDIUM' | 'DIFFICULT' | 'ADVANCED';
  status: 'NEEDS_PRACTICE' | 'STRONG';
}

interface PracticeQuestion {
  id: string;
  type: string;
  difficulty: string;
  topic: string;
  prompt: string;
  options?: string[];
  hint: string;
  starterCode?: string;
  language?: string;
  points: number;
}

interface PracticeSet {
  id: string;
  weakTopic?: string;
  difficulty: 'EASY' | 'MEDIUM' | 'DIFFICULT' | 'ADVANCED';
  scorePct?: number | null;
  questionsJson: PracticeQuestion[];
  course?: { id: string; code: string; title: string };
  createdAt: string;
}

interface GradeResult {
  scorePct: number;
  earnedPoints: number;
  totalPoints: number;
  feedback: Array<{
    questionId: string;
    isCorrect: boolean;
    correctAnswer: string;
    explanation: string;
    encouragement: string;
    sandboxOutput?: string;
  }>;
}

export default function StudentAiPracticePage() {
  const [weakAreas, setWeakAreas] = useState<WeakArea[]>([]);
  const [strongAreas, setStrongAreas] = useState<WeakArea[]>([]);
  const [nextRec, setNextRec] = useState('');
  const [sets, setSets] = useState<PracticeSet[]>([]);
  const [courses, setCourses] = useState<Array<{ id: string; code: string; title: string }>>([]);

  const [courseId, setCourseId] = useState('');
  const [difficulty, setDifficulty] = useState<'EASY' | 'MEDIUM' | 'DIFFICULT' | 'ADVANCED'>('MEDIUM');
  const [weakTopic, setWeakTopic] = useState('');
  const [generating, setGenerating] = useState(false);

  const [activeSet, setActiveSet] = useState<PracticeSet | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [shownHints, setShownHints] = useState<Record<string, boolean>>({});
  const [result, setResult] = useState<GradeResult | null>(null);
  const [grading, setGrading] = useState(false);

  const loadAll = async () => {
    const [wa, ps, ov] = await Promise.all([
      apiRequest<{ weakAreas: WeakArea[]; strongAreas: WeakArea[]; recommendedNextActivity: string }>('/ai/weak-areas'),
      apiRequest<PracticeSet[]>('/ai/practice-questions/my'),
      apiRequest<{ enrollments: Array<{ course: { id: string; code: string; title: string } }> }>('/analytics/overview')
    ]);
    setWeakAreas(wa.weakAreas);
    setStrongAreas(wa.strongAreas);
    setNextRec(wa.recommendedNextActivity);
    setSets(ps);
    const enrolled = ov.enrollments.map((e) => e.course);
    setCourses(enrolled);
    if (!courseId && enrolled.length > 0) setCourseId(enrolled[0].id);
  };

  useEffect(() => {
    loadAll().catch(() => {});
  }, []);

  const handleGenerate = async (overrideCourseId?: string, overrideDiff?: 'EASY' | 'MEDIUM' | 'DIFFICULT' | 'ADVANCED', overrideTopic?: string) => {
    setGenerating(true);
    setResult(null);
    setAnswers({});
    setShownHints({});
    try {
      const created = await apiRequest<PracticeSet>('/ai/practice-questions', {
        method: 'POST',
        body: JSON.stringify({
          courseId: overrideCourseId || courseId || undefined,
          difficulty: overrideDiff || difficulty,
          weakTopic: (overrideTopic ?? weakTopic).trim() || undefined,
          count: 5
        })
      });
      setActiveSet(created);
      await loadAll();
    } finally {
      setGenerating(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSet) return;
    setGrading(true);
    try {
      const graded = await apiRequest<GradeResult>(`/ai/practice-questions/${activeSet.id}/submit`, {
        method: 'POST',
        body: JSON.stringify({ answers })
      });
      setResult(graded);
      await loadAll();
    } finally {
      setGrading(false);
    }
  };

  return (
    <StudentShell>
      <div className="space-y-6">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-violet-600" /> Personalized AI Practice &amp; Weak-Area Coach
            </h2>
            <p className="text-xs text-slate-500 mt-1">{nextRec || 'Generate targeted practice questions from your actual course materials and track improvement over time.'}</p>
          </div>
          <Link href="/assistant" className="px-4 py-2 rounded-lg bg-violet-600 text-white text-xs font-semibold hover:bg-violet-700">
            Open Full AI Tutor Chat
          </Link>
        </div>

        {/* Weak & Strong Areas */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
            <h3 className="font-bold text-sm text-rose-700 dark:text-rose-400">Weak Areas Needing Practice</h3>
            {weakAreas.length === 0 ? (
              <p className="text-xs text-slate-500">No weak areas detected yet. Take lesson quizzes to unlock adaptive recommendations!</p>
            ) : (
              weakAreas.map((w) => (
                <div key={`${w.courseId}-${w.topic}`} className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-bold">{w.topic} ({w.courseCode})</div>
                    <div className="text-slate-600 dark:text-slate-300">Average: {w.avgScore}% ({w.attempts} attempts)</div>
                  </div>
                  <button
                    onClick={() => handleGenerate(w.courseId, w.recommendedDifficulty, w.topic)}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold shrink-0"
                  >
                    Practice ({w.recommendedDifficulty})
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
            <h3 className="font-bold text-sm text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
              <TrendingUp className="h-4 w-4" /> Strong Topics
            </h3>
            {strongAreas.length === 0 ? (
              <p className="text-xs text-slate-500">Strong topics (&ge;75%) will appear here as you pass quizzes.</p>
            ) : (
              strongAreas.map((s) => (
                <div key={`${s.courseId}-${s.topic}`} className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-bold">{s.topic} ({s.courseCode})</div>
                    <div className="text-slate-600 dark:text-slate-300">Average: {s.avgScore}%</div>
                  </div>
                  <button
                    onClick={() => handleGenerate(s.courseId, 'ADVANCED', s.topic)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold"
                  >
                    Challenge (ADVANCED)
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Custom Generator */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white">Generate Practice Questions</h3>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <select
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>{c.code} — {c.title}</option>
              ))}
            </select>
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
            >
              {['EASY', 'MEDIUM', 'DIFFICULT', 'ADVANCED'].map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
            <input
              type="text"
              value={weakTopic}
              onChange={(e) => setWeakTopic(e.target.value)}
              placeholder="Optional focus topic (e.g. Flexbox, SQL JOIN)"
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
            />
            <button
              onClick={() => handleGenerate()}
              disabled={generating || courses.length === 0}
              className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {generating ? 'Generating...' : 'Generate Practice Questions'}
            </button>
          </div>
        </div>

        {/* Active Runner */}
        {activeSet && (
          <form onSubmit={handleSubmit} className="bg-white dark:bg-slate-900 rounded-2xl border border-violet-300 dark:border-violet-800 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <span className="text-[11px] font-bold text-violet-600">{activeSet.difficulty} PRACTICE SET</span>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">{activeSet.weakTopic}</h3>
              </div>
              {result && (
                <div className="px-3 py-1 rounded-full bg-blue-100 text-blue-800 text-xs font-bold">
                  Score: {result.scorePct}% ({result.earnedPoints}/{result.totalPoints} pts)
                </div>
              )}
            </div>

            {activeSet.questionsJson.map((q, idx) => {
              const fb = result?.feedback.find((f) => f.questionId === q.id);
              return (
                <div key={q.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-violet-600">Q{idx + 1} · {q.type.replace('_', ' ')} ({q.points} pts)</span>
                    <button
                      type="button"
                      onClick={() => setShownHints((h) => ({ ...h, [q.id]: !h[q.id] }))}
                      className="text-amber-600 hover:underline flex items-center gap-1"
                    >
                      <Lightbulb className="h-3.5 w-3.5" /> {shownHints[q.id] ? 'Hide Hint' : 'Show Hint'}
                    </button>
                  </div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">{q.prompt}</div>
                  {shownHints[q.id] && (
                    <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200">
                      <strong>Hint:</strong> {q.hint}
                    </div>
                  )}

                  {(q.type === 'MULTIPLE_CHOICE' || q.type === 'TRUE_FALSE') && q.options ? (
                    <div className="space-y-1.5">
                      {q.options.map((opt) => (
                        <label key={opt} className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                          <input
                            type="radio"
                            name={q.id}
                            value={opt}
                            checked={answers[q.id] === opt}
                            onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                          />
                          <span>{opt}</span>
                        </label>
                      ))}
                    </div>
                  ) : (
                    <textarea
                      rows={q.type === 'CODE_CHALLENGE' ? 4 : 2}
                      value={answers[q.id] ?? (q.starterCode || '')}
                      onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                      placeholder={q.type === 'CODE_CHALLENGE' ? 'Write code to run inside isolated sandbox...' : 'Type your answer...'}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono text-xs"
                    />
                  )}

                  {fb && (
                    <div className={`p-3 rounded-lg space-y-1 ${fb.isCorrect ? 'bg-emerald-50 text-emerald-900' : 'bg-amber-50 text-amber-900'}`}>
                      <div className="font-bold flex items-center gap-1.5">
                        {fb.isCorrect ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <XCircle className="h-4 w-4 text-amber-600" />}
                        <span>{fb.isCorrect ? 'Correct!' : `Review Needed — Expected: "${fb.correctAnswer}"`}</span>
                      </div>
                      <div>{fb.explanation}</div>
                      <div className="italic opacity-90">{fb.encouragement}</div>
                      {fb.sandboxOutput && (
                        <pre className="p-2 rounded bg-slate-900 text-slate-100 text-[11px] overflow-x-auto">{fb.sandboxOutput}</pre>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            <button
              type="submit"
              disabled={grading}
              className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold"
            >
              {grading ? 'Evaluating (Running Sandbox Tests)...' : 'Check My Answers'}
            </button>
          </form>
        )}

        {/* Saved Practice History */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-blue-600" /> Practice History
          </h3>
          {sets.length === 0 ? (
            <p className="text-xs text-slate-500">Generated practice sets will appear here so you can track improvement over time.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {sets.map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    setActiveSet(s);
                    setAnswers({});
                    setResult(null);
                  }}
                  className="text-left p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-violet-400 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-violet-600">{s.difficulty}</span>
                    <span className="font-bold">{s.scorePct !== null && s.scorePct !== undefined ? `${s.scorePct}%` : 'Pending'}</span>
                  </div>
                  <div className="font-semibold truncate">{s.weakTopic || s.course?.title}</div>
                  <div className="text-[11px] text-slate-500">{new Date(s.createdAt).toLocaleDateString()}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </StudentShell>
  );
}
