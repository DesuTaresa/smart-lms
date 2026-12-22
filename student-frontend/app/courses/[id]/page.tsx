'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  PlayCircle,
  ExternalLink,
  Award,
  Bot,
  Send,
  GraduationCap,
  FileQuestion,
  Sparkles,
  Lightbulb,
  FolderGit2,
  AlertTriangle,
  BookOpen
} from 'lucide-react';
import { StudentShell } from '@/components/StudentShell';
import { CodingPlayground } from '@/components/CodingPlayground';
import { useAuth } from '@/components/AuthProvider';
import { apiRequest } from '@/lib/api';

interface LessonStructuredContent {
  introduction?: string;
  objectives?: string[];
  background?: string;
  detailedExplanation?: { whatItIs?: string; whyItMatters?: string; howItWorks?: string; whereItIsUsed?: string };
  stepByStep?: Array<{ step: number; title: string; detail: string }>;
  terminology?: Array<{ term: string; definition: string }>;
  practicalExamples?: Array<{ title: string; scenario: string; walkthrough: string }>;
  codeWalkthroughs?: Array<{
    title: string;
    language: string;
    code: string;
    lineByLine: Array<{ lines: string; explanation: string }>;
  }>;
  realWorldApps?: string[];
  commonMistakes?: Array<{ mistake: string; fix: string }>;
  bestPractices?: string[];
  exercises?: Array<{ title: string; prompt: string; hint: string; expectedOutcome: string }>;
  summaryTakeaways?: string[];
  practiceQuestions?: Array<{ question: string; answer: string; difficulty: string }>;
}

interface LessonSummary {
  id: string;
  title: string;
  overview: string;
  estimatedMins: number;
  quizzes: Array<{ id: string; title: string; passingScorePct: number }>;
}

interface SyllabusResponse {
  course: {
    id: string;
    code: string;
    title: string;
    description: string;
    overview?: string;
    difficulty: string;
    objectives?: string[];
    requireProjectForCertificate?: boolean;
    project?: { id: string; title: string; description: string } | null;
    modules: Array<{ id: string; title: string; orderIndex: number; lessons: LessonSummary[] }>;
    quizzes: Array<{ id: string; title: string; description?: string; passingScorePct: number }>;
  };
  enrollment: { id: string; overallProgressPct: number; status: string } | null;
  certificate: { id: string; certificateNumber: string } | null;
  readiness?: {
    lessonsDone: boolean;
    lessonQuizzesDone: boolean;
    finalExamDone: boolean;
    projectRequired: boolean;
    projectAssigned: boolean;
    projectApproved: boolean;
    projectStatus: string | null;
    eligibleForCertificate: boolean;
    missingRequirements: string[];
  } | null;
  lastAccessedLessonId: string | null;
  progressMap: Record<string, { completed: boolean }>;
  bookmarkedIds: string[];
}

interface ActiveLessonDetail {
  lesson: {
    id: string;
    title: string;
    overview: string;
    explanationMarkdown: string;
    structuredContent?: LessonStructuredContent | null;
    starterCodeJson?: Record<string, string>;
    challengePrompt?: string | null;
    challengeLanguage: string;
    videos: Array<{
      id: string;
      title: string;
      description?: string;
      videoUrl: string;
      embedUrl?: string;
      docsUrl?: string;
      source?: string;
      durationLabel?: string;
      verified?: boolean;
      isEmbeddable: boolean;
    }>;
    quizzes: Array<{ id: string; title: string; passingScorePct: number }>;
  };
  previousLesson: { id: string; title: string } | null;
  nextLesson: { id: string; title: string } | null;
  studentProgress: { completed: boolean } | null;
  isBookmarked: boolean;
}

interface QuizQuestionItem {
  id: string;
  type: 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | 'FILL_BLANK' | 'SHORT_ANSWER' | 'CODE_CHALLENGE';
  prompt: string;
  options?: string[];
  points: number;
}

interface QuizSubmissionResult {
  scorePct: number;
  earnedPoints: number;
  totalPoints: number;
  passed: boolean;
  certificateAutoIssued: boolean;
  projectAutoAssigned?: boolean;
  feedback: Array<{
    questionId: string;
    isCorrect: boolean;
    correctAnswer: string;
    explanation: string;
  }>;
}

interface PracticeSet {
  id: string;
  difficulty: string;
  questionsJson: Array<{
    id: string;
    type: string;
    prompt: string;
    options?: string[];
    hint: string;
    starterCode?: string;
    points: number;
  }>;
}

interface PracticeGradeResult {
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

export default function CourseLearningWorkspacePage() {
  const params = useParams<{ id: string }>();
  const courseId = params.id;
  const { lang } = useAuth();

  const [syllabus, setSyllabus] = useState<SyllabusResponse | null>(null);
  const [activeLessonId, setActiveLessonId] = useState<string>('');
  const [lessonDetail, setLessonDetail] = useState<ActiveLessonDetail | null>(null);
  const [bannerMsg, setBannerMsg] = useState('');
  const [revealedSelfCheck, setRevealedSelfCheck] = useState<Record<number, boolean>>({});

  // Quiz / Final Exam state
  const [activeQuiz, setActiveQuiz] = useState<{
    id: string;
    title: string;
    isFinalExam: boolean;
    passingScorePct: number;
    questions: QuizQuestionItem[];
  } | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});
  const [quizResult, setQuizResult] = useState<QuizSubmissionResult | null>(null);
  const [submittingQuiz, setSubmittingQuiz] = useState(false);

  // In-lesson AI Tutor + "Explain This Lesson with AI"
  const [aiOpen, setAiOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiMessages, setAiMessages] = useState<Array<{ role: 'USER' | 'ASSISTANT'; content: string }>>([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [explainOutput, setExplainOutput] = useState<{ mode: string; sourceMode: string; explanation: string } | null>(null);
  const [explainLoading, setExplainLoading] = useState(false);
  const [compareTarget, setCompareTarget] = useState('');

  // Inline Practice Question Generator
  const [practiceDiff, setPracticeDiff] = useState<'EASY' | 'MEDIUM' | 'DIFFICULT' | 'ADVANCED'>('MEDIUM');
  const [practiceSet, setPracticeSet] = useState<PracticeSet | null>(null);
  const [practiceAnswers, setPracticeAnswers] = useState<Record<string, string>>({});
  const [practiceHints, setPracticeHints] = useState<Record<string, boolean>>({});
  const [practiceResult, setPracticeResult] = useState<PracticeGradeResult | null>(null);
  const [practiceBusy, setPracticeBusy] = useState(false);

  const loadSyllabus = async (preferredLessonId?: string) => {
    const res = await apiRequest<SyllabusResponse>(`/lessons/course/${courseId}`);
    setSyllabus(res);
    if (!res.enrollment) {
      await apiRequest(`/courses/${courseId}/enroll`, { method: 'POST' });
    }
    const firstLesson = res.course.modules.flatMap((m) => m.lessons)[0]?.id || '';
    const nextTarget = preferredLessonId || activeLessonId || res.lastAccessedLessonId || firstLesson;
    if (nextTarget) setActiveLessonId(nextTarget);
  };

  useEffect(() => {
    loadSyllabus().catch(() => {});
  }, [courseId]);

  const loadLesson = async (lid: string) => {
    if (!lid) return;
    const detail = await apiRequest<ActiveLessonDetail>(`/lessons/${lid}`);
    setLessonDetail(detail);
    setActiveQuiz(null);
    setQuizResult(null);
    setExplainOutput(null);
    setRevealedSelfCheck({});
    setPracticeSet(null);
    setPracticeResult(null);
  };

  useEffect(() => {
    if (activeLessonId) loadLesson(activeLessonId).catch(() => {});
  }, [activeLessonId]);

  const handleCompleteLesson = async () => {
    if (!lessonDetail) return;
    const res = await apiRequest<{ overallProgressPct: number; certificateAutoIssued: boolean; projectAutoAssigned?: boolean }>(
      `/lessons/${lessonDetail.lesson.id}/complete`,
      { method: 'POST' }
    );
    await loadSyllabus(lessonDetail.lesson.id);
    await loadLesson(lessonDetail.lesson.id);
    setBannerMsg(
      res.certificateAutoIssued
        ? 'Course completed & Certificate issued! Visit Certificates to download your PDF.'
        : res.projectAutoAssigned
        ? 'All lessons, quizzes & exam complete — your Practical Final Project is now assigned in Final Projects!'
        : `Lesson marked complete! Course progress: ${res.overallProgressPct}%`
    );
  };

  const handleBookmark = async () => {
    if (!lessonDetail) return;
    await apiRequest(`/lessons/${lessonDetail.lesson.id}/bookmark`, { method: 'POST' });
    await loadLesson(lessonDetail.lesson.id);
    await loadSyllabus(lessonDetail.lesson.id);
  };

  const openQuiz = async (quizId: string) => {
    const res = await apiRequest<{ quiz: typeof activeQuiz }>(`/quizzes/${quizId}`);
    setActiveQuiz(res.quiz);
    setQuizAnswers({});
    setQuizResult(null);
  };

  const submitQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeQuiz) return;
    setSubmittingQuiz(true);
    try {
      const res = await apiRequest<QuizSubmissionResult>(`/quizzes/${activeQuiz.id}/submit`, {
        method: 'POST',
        body: JSON.stringify({ answers: quizAnswers })
      });
      setQuizResult(res);
      if (res.certificateAutoIssued) {
        setBannerMsg('Congratulations! All requirements met — your PDF Certificate has been generated!');
      } else if (res.projectAutoAssigned) {
        setBannerMsg('Great work! Your course Practical Final Project has been unlocked. Open Final Projects to submit your work.');
      }
      await loadSyllabus(activeLessonId);
    } finally {
      setSubmittingQuiz(false);
    }
  };

  const handleExplainLesson = async (mode: 'simpler' | 'detailed' | 'examples' | 'step_by_step' | 'real_world' | 'compare' | 'translate') => {
    if (!lessonDetail || explainLoading) return;
    setExplainLoading(true);
    try {
      const res = await apiRequest<{ mode: string; sourceMode: string; explanation: string }>('/ai/explain-lesson', {
        method: 'POST',
        body: JSON.stringify({
          lessonId: lessonDetail.lesson.id,
          mode,
          compareWith: mode === 'compare' ? compareTarget.trim() || undefined : undefined,
          language: lang
        })
      });
      setExplainOutput(res);
    } finally {
      setExplainLoading(false);
    }
  };

  const handleGeneratePractice = async () => {
    if (!lessonDetail || practiceBusy) return;
    setPracticeBusy(true);
    setPracticeResult(null);
    setPracticeAnswers({});
    setPracticeHints({});
    try {
      const res = await apiRequest<PracticeSet>('/ai/practice-questions', {
        method: 'POST',
        body: JSON.stringify({ courseId, lessonId: lessonDetail.lesson.id, difficulty: practiceDiff, count: 5 })
      });
      setPracticeSet(res);
    } finally {
      setPracticeBusy(false);
    }
  };

  const handleGradePractice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!practiceSet) return;
    setPracticeBusy(true);
    try {
      const res = await apiRequest<PracticeGradeResult>(`/ai/practice-questions/${practiceSet.id}/submit`, {
        method: 'POST',
        body: JSON.stringify({ answers: practiceAnswers })
      });
      setPracticeResult(res);
    } finally {
      setPracticeBusy(false);
    }
  };

  const askLessonAi = async (customText?: string, studentCode?: string, hintMode = false) => {
    const text = (customText ?? aiPrompt).trim();
    if (!text || aiLoading) return;
    setAiOpen(true);
    if (!customText) setAiPrompt('');
    setAiLoading(true);
    setAiMessages((prev) => [...prev, { role: 'USER', content: text }]);
    try {
      const res = await apiRequest<{ assistantMessage: { content: string } }>('/ai/chat', {
        method: 'POST',
        body: JSON.stringify({
          courseId,
          lessonId: lessonDetail?.lesson.id,
          studentCode,
          hintMode,
          language: lang,
          message: text
        })
      });
      setAiMessages((prev) => [...prev, { role: 'ASSISTANT', content: res.assistantMessage.content }]);
    } catch (err) {
      setAiMessages((prev) => [...prev, { role: 'ASSISTANT', content: err instanceof Error ? err.message : 'Unable to get AI reply.' }]);
    } finally {
      setAiLoading(false);
    }
  };

  if (!syllabus) {
    return (
      <StudentShell>
        <div className="p-8 text-sm text-slate-500">Loading interactive course workspace...</div>
      </StudentShell>
    );
  }

  const finalExam = syllabus.course.quizzes?.[0];
  const sc = lessonDetail?.lesson.structuredContent;

  return (
    <StudentShell>
      <div className="space-y-5">
        {/* Course Header */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs">
              <span className="font-mono px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-semibold">{syllabus.course.code}</span>
              <span className="font-semibold text-slate-500">{syllabus.course.difficulty}</span>
              <span>· Progress: <strong className="text-blue-600">{syllabus.enrollment?.overallProgressPct ?? 0}%</strong></span>
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-1">{syllabus.course.title}</h2>
            {syllabus.course.objectives && syllabus.course.objectives.length > 0 && (
              <p className="text-xs text-slate-500 mt-1">Objectives: {syllabus.course.objectives.join(' · ')}</p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {syllabus.certificate && (
              <Link href="/certificates" className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1.5">
                <Award className="h-4 w-4" /> Certificate ({syllabus.certificate.certificateNumber})
              </Link>
            )}
            <Link href="/projects" className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5">
              <FolderGit2 className="h-4 w-4" /> Final Project
            </Link>
            <button
              onClick={() => setAiOpen((o) => !o)}
              className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Bot className="h-4 w-4" /> Ask Lesson AI Tutor
            </button>
          </div>
        </div>

        {bannerMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-semibold flex flex-wrap items-center justify-between gap-2">
            <span>{bannerMsg}</span>
            <div className="flex gap-3">
              <Link href="/projects" className="underline text-indigo-700">Open Final Projects</Link>
              <Link href="/certificates" className="underline text-emerald-800">Open Certificates</Link>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Curriculum Sidebar */}
          <aside className="lg:col-span-3 space-y-4">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-4">
              <div className="font-bold text-sm text-slate-900 dark:text-white">Course Curriculum</div>
              {syllabus.course.modules.map((mod) => (
                <div key={mod.id} className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{mod.title}</div>
                  {mod.lessons.map((l) => {
                    const done = syllabus.progressMap[l.id]?.completed;
                    const active = l.id === activeLessonId && !activeQuiz?.isFinalExam;
                    const bookmarked = syllabus.bookmarkedIds.includes(l.id);
                    return (
                      <button
                        key={l.id}
                        onClick={() => setActiveLessonId(l.id)}
                        className={`w-full text-left px-3 py-2 rounded-xl text-xs flex items-center justify-between gap-2 transition ${
                          active
                            ? 'bg-blue-600 text-white font-semibold'
                            : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <span className="truncate">{l.title}</span>
                        <span className="flex items-center gap-1 shrink-0">
                          {bookmarked && <Bookmark className="h-3 w-3 fill-amber-400 text-amber-400" />}
                          {done && <CheckCircle2 className={`h-3.5 w-3.5 ${active ? 'text-white' : 'text-emerald-600'}`} />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))}

              {finalExam && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  <button
                    onClick={() => openQuiz(finalExam.id)}
                    className="w-full px-3 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <GraduationCap className="h-4 w-4" /> Take Final Course Exam
                  </button>
                  {syllabus.course.project && (
                    <Link
                      href="/projects"
                      className="w-full px-3 py-2 rounded-xl border border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold flex items-center justify-center gap-1.5"
                    >
                      <FolderGit2 className="h-3.5 w-3.5" /> Project: {syllabus.readiness?.projectStatus || 'Locked'}
                    </Link>
                  )}
                </div>
              )}
            </div>
          </aside>

          {/* Main Stage */}
          <div className="lg:col-span-9 space-y-6">
            {/* In-Lesson AI Chat Drawer */}
            {aiOpen && (
              <div className="bg-slate-950 text-white rounded-2xl border border-violet-500/40 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-violet-300">
                    <Bot className="h-4 w-4" /> Intelligent Lesson AI Tutor
                  </div>
                  <div className="flex gap-2 text-[11px]">
                    <button onClick={() => askLessonAi('Explain the key concepts in this lesson step by step.', undefined, false)} className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700">
                      Explain Lesson
                    </button>
                    <button onClick={() => askLessonAi('Give me another practical example of this topic.', undefined, false)} className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700">
                      More Examples
                    </button>
                  </div>
                </div>
                {aiMessages.length > 0 && (
                  <div className="max-h-56 overflow-y-auto space-y-2 text-xs">
                    {aiMessages.map((m, i) => (
                      <div key={i} className={`p-2.5 rounded-xl whitespace-pre-wrap ${m.role === 'USER' ? 'bg-blue-600/30 ml-8' : 'bg-slate-900 border border-slate-800 mr-8'}`}>
                        {m.content}
                      </div>
                    ))}
                  </div>
                )}
                <form onSubmit={(e) => { e.preventDefault(); askLessonAi(); }} className="flex gap-2">
                  <input
                    type="text"
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder="Ask anything about this lesson, an error message, or a follow-up question..."
                    className="flex-1 rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-white"
                  />
                  <button type="submit" disabled={aiLoading} className="px-3.5 py-2 rounded-lg bg-violet-600 text-xs font-semibold flex items-center gap-1">
                    <Send className="h-3.5 w-3.5" /> {aiLoading ? '...' : 'Ask'}
                  </button>
                </form>
              </div>
            )}

            {/* Quiz or Final Exam View */}
            {activeQuiz ? (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                  <div>
                    <span className="text-[11px] font-bold uppercase text-amber-600">
                      {activeQuiz.isFinalExam ? 'Final Course Examination' : 'Lesson Quiz'} · Passing Score: {activeQuiz.passingScorePct}%
                    </span>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">{activeQuiz.title}</h3>
                  </div>
                  <button onClick={() => setActiveQuiz(null)} className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs">
                    Back to Lesson
                  </button>
                </div>

                {quizResult && (
                  <div className={`p-4 rounded-xl border text-sm ${quizResult.passed ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-red-50 border-red-200 text-red-900'}`}>
                    <div className="font-bold">
                      Score: {quizResult.scorePct}% ({quizResult.earnedPoints}/{quizResult.totalPoints} pts) — {quizResult.passed ? 'PASSED' : 'NOT PASSED YET'}
                    </div>
                    {quizResult.passed && quizResult.projectAutoAssigned && !quizResult.certificateAutoIssued && (
                      <div className="text-xs mt-1">
                        Next step: <Link href="/projects" className="underline font-bold">Submit your Practical Final Project</Link> to unlock your certificate.
                      </div>
                    )}
                  </div>
                )}

                <form onSubmit={submitQuiz} className="space-y-5">
                  {activeQuiz.questions.map((q, idx) => {
                    const fb = quizResult?.feedback.find((f) => f.questionId === q.id);
                    return (
                      <div key={q.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-blue-600">Question {idx + 1} ({q.type.replace('_', ' ')})</span>
                          <span className="text-slate-500">{q.points} pts</span>
                        </div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-white">{q.prompt}</div>
                        {(q.type === 'MULTIPLE_CHOICE' || q.type === 'TRUE_FALSE') && q.options ? (
                          <div className="space-y-2">
                            {q.options.map((opt) => (
                              <label key={opt} className="flex items-center gap-2.5 text-xs cursor-pointer p-2 rounded-lg border border-slate-200 dark:border-slate-700">
                                <input type="radio" name={q.id} value={opt} checked={quizAnswers[q.id] === opt} onChange={() => setQuizAnswers((p) => ({ ...p, [q.id]: opt }))} />
                                <span>{opt}</span>
                              </label>
                            ))}
                          </div>
                        ) : (
                          <textarea
                            rows={q.type === 'CODE_CHALLENGE' ? 4 : 2}
                            value={quizAnswers[q.id] || ''}
                            onChange={(e) => setQuizAnswers((p) => ({ ...p, [q.id]: e.target.value }))}
                            placeholder={q.type === 'CODE_CHALLENGE' ? 'Paste your working code or expected snippet...' : 'Type your answer...'}
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono"
                          />
                        )}
                        {fb && (
                          <div className={`p-2.5 rounded-lg text-xs ${fb.isCorrect ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'}`}>
                            <strong>{fb.isCorrect ? 'Correct:' : `Expected "${fb.correctAnswer}":`}</strong> {fb.explanation}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  <button type="submit" disabled={submittingQuiz} className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold">
                    {submittingQuiz ? 'Grading...' : quizResult ? 'Retake & Submit Quiz' : 'Submit Answers'}
                  </button>
                </form>
              </div>
            ) : lessonDetail ? (
              <div className="space-y-6">
                {/* 17-Part Rich Lesson Card */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-6">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                    <div>
                      <span className="text-[11px] font-bold uppercase text-blue-600">Comprehensive Lesson</span>
                      <h3 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">{lessonDetail.lesson.title}</h3>
                      <p className="text-xs text-slate-500 mt-1">{lessonDetail.lesson.overview}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={handleBookmark}
                        className={`px-3 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 ${
                          lessonDetail.isBookmarked ? 'bg-amber-50 border-amber-300 text-amber-800' : 'border-slate-300 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <Bookmark className="h-3.5 w-3.5" /> {lessonDetail.isBookmarked ? 'Bookmarked' : 'Bookmark'}
                      </button>
                      <button
                        onClick={handleCompleteLesson}
                        className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                          lessonDetail.studentProgress?.completed ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-600 hover:bg-blue-700 text-white'
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{lessonDetail.studentProgress?.completed ? 'Lesson Completed' : 'Mark Lesson Complete'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Explain This Lesson with AI Toolbar */}
                  <div className="p-4 rounded-xl bg-violet-50 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-800 space-y-3">
                    <div className="text-xs font-bold text-violet-900 dark:text-violet-200 flex items-center gap-1.5">
                      <Sparkles className="h-4 w-4" /> Explain This Lesson with AI
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {[
                        { mode: 'simpler', label: 'Simpler Explanation' },
                        { mode: 'detailed', label: 'More Detailed' },
                        { mode: 'examples', label: 'More Examples' },
                        { mode: 'step_by_step', label: 'Step-by-Step' },
                        { mode: 'real_world', label: 'Real-World Example' },
                        { mode: 'translate', label: `Explain in ${lang}` }
                      ].map((btn) => (
                        <button
                          key={btn.mode}
                          onClick={() => handleExplainLesson(btn.mode as never)}
                          disabled={explainLoading}
                          className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-violet-300 dark:border-violet-700 text-xs font-semibold hover:bg-violet-100 dark:hover:bg-violet-900/50"
                        >
                          {btn.label}
                        </button>
                      ))}
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={compareTarget}
                          onChange={(e) => setCompareTarget(e.target.value)}
                          placeholder="Compare with..."
                          className="w-32 rounded-lg border border-violet-300 dark:border-violet-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs"
                        />
                        <button
                          onClick={() => handleExplainLesson('compare')}
                          disabled={explainLoading}
                          className="px-3 py-1.5 rounded-lg bg-violet-600 text-white text-xs font-semibold"
                        >
                          Compare
                        </button>
                      </div>
                    </div>
                    {explainLoading && <div className="text-xs text-violet-700">Preparing grounded explanation...</div>}
                    {explainOutput && (
                      <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-violet-200 dark:border-violet-800 text-xs whitespace-pre-wrap leading-relaxed">
                        <div className="text-[10px] font-bold uppercase text-violet-600 mb-1">
                          {explainOutput.mode.replace('_', ' ')} · {explainOutput.sourceMode}
                        </div>
                        {explainOutput.explanation}
                      </div>
                    )}
                  </div>

                  {/* Structured 17-Part Sections */}
                  {sc ? (
                    <div className="space-y-5 text-sm text-slate-800 dark:text-slate-200">
                      {sc.introduction && (
                        <section className="space-y-1.5">
                          <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5"><BookOpen className="h-4 w-4 text-blue-600" /> Introduction</h4>
                          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">{sc.introduction}</p>
                        </section>
                      )}

                      {sc.objectives && sc.objectives.length > 0 && (
                        <section className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900 space-y-1.5">
                          <h4 className="font-bold text-xs uppercase text-blue-800 dark:text-blue-300">Learning Objectives</h4>
                          <ul className="list-disc pl-5 text-xs space-y-1">
                            {sc.objectives.map((o, i) => <li key={i}>{o}</li>)}
                          </ul>
                        </section>
                      )}

                      {sc.background && (
                        <section className="space-y-1">
                          <h4 className="font-bold text-sm">Background &amp; Fundamental Concepts</h4>
                          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">{sc.background}</p>
                        </section>
                      )}

                      {sc.detailedExplanation && (
                        <section className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 space-y-1"><strong>What It Is</strong><p>{sc.detailedExplanation.whatItIs}</p></div>
                          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 space-y-1"><strong>Why It Matters</strong><p>{sc.detailedExplanation.whyItMatters}</p></div>
                          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 space-y-1"><strong>How It Works</strong><p>{sc.detailedExplanation.howItWorks}</p></div>
                          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 space-y-1"><strong>Where It Is Used</strong><p>{sc.detailedExplanation.whereItIsUsed}</p></div>
                        </section>
                      )}

                      {sc.stepByStep && sc.stepByStep.length > 0 && (
                        <section className="space-y-2">
                          <h4 className="font-bold text-sm">Step-by-Step Guide</h4>
                          <div className="space-y-2">
                            {sc.stepByStep.map((st) => (
                              <div key={st.step} className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 flex gap-3 text-xs">
                                <span className="h-6 w-6 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center shrink-0">{st.step}</span>
                                <div><strong className="text-slate-900 dark:text-white">{st.title}:</strong> {st.detail}</div>
                              </div>
                            ))}
                          </div>
                        </section>
                      )}

                      {sc.terminology && sc.terminology.length > 0 && (
                        <section className="space-y-2">
                          <h4 className="font-bold text-sm">Important Terminology</h4>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                            {sc.terminology.map((term, i) => (
                              <div key={i} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                                <strong className="text-blue-700 dark:text-blue-400">{term.term}:</strong> {term.definition}
                              </div>
                            ))}
                          </div>
                        </section>
                      )}

                      {sc.practicalExamples && sc.practicalExamples.length > 0 && (
                        <section className="space-y-2">
                          <h4 className="font-bold text-sm">Practical Examples</h4>
                          {sc.practicalExamples.map((ex, i) => (
                            <div key={i} className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs space-y-1">
                              <div className="font-bold">{ex.title}</div>
                              <div><strong>Scenario:</strong> {ex.scenario}</div>
                              <div><strong>Walkthrough:</strong> {ex.walkthrough}</div>
                            </div>
                          ))}
                        </section>
                      )}

                      {sc.codeWalkthroughs && sc.codeWalkthroughs.length > 0 && (
                        <section className="space-y-3">
                          <h4 className="font-bold text-sm">Code Walkthrough (Line-by-Line)</h4>
                          {sc.codeWalkthroughs.map((cw, i) => (
                            <div key={i} className="rounded-xl overflow-hidden border border-slate-700 bg-slate-950 text-slate-100">
                              <div className="px-3.5 py-2 bg-slate-900 border-b border-slate-800 text-xs font-bold flex items-center justify-between">
                                <span>{cw.title}</span>
                                <span className="font-mono text-slate-400">{cw.language}</span>
                              </div>
                              <pre className="p-3.5 text-xs font-mono overflow-x-auto">{cw.code}</pre>
                              <div className="bg-slate-900/90 p-3 space-y-1.5 border-t border-slate-800 text-[11px]">
                                {cw.lineByLine.map((lb, idx) => (
                                  <div key={idx}><span className="font-mono text-blue-400 font-bold">Lines {lb.lines}:</span> {lb.explanation}</div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </section>
                      )}

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                        {sc.commonMistakes && (
                          <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900 space-y-2">
                            <h4 className="font-bold text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                              <AlertTriangle className="h-4 w-4" /> Common Mistakes &amp; Fixes
                            </h4>
                            {sc.commonMistakes.map((cm, i) => (
                              <div key={i}><strong>Mistake:</strong> {cm.mistake}<br /><strong>Fix:</strong> {cm.fix}</div>
                            ))}
                          </div>
                        )}
                        {sc.bestPractices && (
                          <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900 space-y-2">
                            <h4 className="font-bold text-emerald-900 dark:text-emerald-300">Best Practices</h4>
                            <ul className="list-disc pl-4 space-y-1">{sc.bestPractices.map((bp, i) => <li key={i}>{bp}</li>)}</ul>
                          </div>
                        )}
                      </div>

                      {sc.realWorldApps && (
                        <section className="space-y-1.5 text-xs">
                          <h4 className="font-bold text-sm">Real-World Applications</h4>
                          <ul className="list-disc pl-5 space-y-1">{sc.realWorldApps.map((rw, i) => <li key={i}>{rw}</li>)}</ul>
                        </section>
                      )}

                      {sc.exercises && (
                        <section className="space-y-2 text-xs">
                          <h4 className="font-bold text-sm">Practical Exercises</h4>
                          {sc.exercises.map((ex, i) => (
                            <div key={i} className="p-3.5 rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/50 dark:bg-indigo-950/20 space-y-1">
                              <div className="font-bold">{ex.title}</div>
                              <p>{ex.prompt}</p>
                              <p className="text-slate-600 dark:text-slate-400"><strong>Hint:</strong> {ex.hint}</p>
                              <p className="text-emerald-700 dark:text-emerald-400"><strong>Expected:</strong> {ex.expectedOutcome}</p>
                            </div>
                          ))}
                        </section>
                      )}

                      {sc.summaryTakeaways && (
                        <section className="p-4 rounded-xl bg-slate-100 dark:bg-slate-800 space-y-1.5 text-xs">
                          <h4 className="font-bold text-sm">Summary &amp; Key Takeaways</h4>
                          <ul className="list-disc pl-5 space-y-1">{sc.summaryTakeaways.map((st, i) => <li key={i}>{st}</li>)}</ul>
                        </section>
                      )}

                      {sc.practiceQuestions && sc.practiceQuestions.length > 0 && (
                        <section className="space-y-2 text-xs">
                          <h4 className="font-bold text-sm">Lesson Self-Check Practice Questions</h4>
                          {sc.practiceQuestions.map((pq, i) => (
                            <div key={i} className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold">{pq.question}</span>
                                <button
                                  type="button"
                                  onClick={() => setRevealedSelfCheck((prev) => ({ ...prev, [i]: !prev[i] }))}
                                  className="text-blue-600 hover:underline shrink-0"
                                >
                                  {revealedSelfCheck[i] ? 'Hide Answer' : 'Show Answer'}
                                </button>
                              </div>
                              {revealedSelfCheck[i] && <div className="p-2 rounded bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200">{pq.answer}</div>}
                            </div>
                          ))}
                        </section>
                      )}
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm whitespace-pre-wrap">
                      {lessonDetail.lesson.explanationMarkdown}
                    </div>
                  )}

                  {/* Educational Video & Documentation */}
                  {lessonDetail.lesson.videos.length > 0 && (
                    <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                      <div className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                        <PlayCircle className="h-4 w-4 text-red-600" /> Educational Video &amp; Official Documentation
                      </div>
                      {lessonDetail.lesson.videos.map((v) => (
                        <div key={v.id} className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <div className="font-bold text-sm text-slate-900 dark:text-white">{v.title}</div>
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                {v.source && <span>Source: {v.source}</span>}
                                {v.durationLabel && <span> · {v.durationLabel}</span>}
                              </div>
                              {v.description && <div className="text-xs text-slate-500 mt-0.5">{v.description}</div>}
                            </div>
                            <div className="flex gap-2">
                              <a href={v.videoUrl} target="_blank" rel="noopener noreferrer" className="px-3 py-1 rounded-lg border border-slate-300 text-xs font-semibold flex items-center gap-1">
                                <ExternalLink className="h-3 w-3" /> Tutorial Link
                              </a>
                              {v.docsUrl && (
                                <a href={v.docsUrl} target="_blank" rel="noopener noreferrer" className="px-3 py-1 rounded-lg border border-blue-200 bg-blue-50 text-blue-700 text-xs font-semibold flex items-center gap-1">
                                  <ExternalLink className="h-3 w-3" /> Official Docs
                                </a>
                              )}
                            </div>
                          </div>
                          {v.isEmbeddable && v.embedUrl && (
                            <div className="aspect-video w-full rounded-xl overflow-hidden bg-slate-950">
                              <iframe
                                src={v.embedUrl}
                                title={v.title}
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                allowFullScreen
                                className="w-full h-full border-0"
                              />
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Inline AI Practice Question Generator */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-violet-200 dark:border-violet-800 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                        <Sparkles className="h-4 w-4 text-violet-600" /> AI Practice Question Generator
                      </h4>
                      <p className="text-[11px] text-slate-500">Generate tailored MC, True/False, Fill-in-Blank, Short-Answer &amp; Sandbox Coding questions from this lesson.</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={practiceDiff}
                        onChange={(e) => setPracticeDiff(e.target.value as typeof practiceDiff)}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs"
                      >
                        {['EASY', 'MEDIUM', 'DIFFICULT', 'ADVANCED'].map((d) => <option key={d} value={d}>{d}</option>)}
                      </select>
                      <button
                        onClick={handleGeneratePractice}
                        disabled={practiceBusy}
                        className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold"
                      >
                        {practiceBusy ? 'Working...' : 'Generate Practice Questions'}
                      </button>
                    </div>
                  </div>

                  {practiceSet && (
                    <form onSubmit={handleGradePractice} className="space-y-3 text-xs pt-2 border-t border-slate-200 dark:border-slate-800">
                      {practiceResult && (
                        <div className="p-3 rounded-lg bg-blue-50 text-blue-900 font-bold">
                          Practice Score: {practiceResult.scorePct}% ({practiceResult.earnedPoints}/{practiceResult.totalPoints} pts)
                        </div>
                      )}
                      {practiceSet.questionsJson.map((pq, idx) => {
                        const fb = practiceResult?.feedback.find((f) => f.questionId === pq.id);
                        return (
                          <div key={pq.id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
                            <div className="flex justify-between items-center">
                              <span className="font-bold text-violet-600">Q{idx + 1} · {pq.type.replace('_', ' ')}</span>
                              <button type="button" onClick={() => setPracticeHints((h) => ({ ...h, [pq.id]: !h[pq.id] }))} className="text-amber-600 hover:underline flex items-center gap-1">
                                <Lightbulb className="h-3 w-3" /> {practiceHints[pq.id] ? 'Hide Hint' : 'Hint'}
                              </button>
                            </div>
                            <div className="font-semibold">{pq.prompt}</div>
                            {practiceHints[pq.id] && <div className="p-2 rounded bg-amber-50 text-amber-900">Hint: {pq.hint}</div>}
                            {(pq.type === 'MULTIPLE_CHOICE' || pq.type === 'TRUE_FALSE') && pq.options ? (
                              <div className="space-y-1">
                                {pq.options.map((opt) => (
                                  <label key={opt} className="flex items-center gap-2 cursor-pointer">
                                    <input type="radio" name={pq.id} value={opt} checked={practiceAnswers[pq.id] === opt} onChange={() => setPracticeAnswers((p) => ({ ...p, [pq.id]: opt }))} />
                                    <span>{opt}</span>
                                  </label>
                                ))}
                              </div>
                            ) : (
                              <textarea
                                rows={pq.type === 'CODE_CHALLENGE' ? 3 : 2}
                                value={practiceAnswers[pq.id] ?? (pq.starterCode || '')}
                                onChange={(e) => setPracticeAnswers((p) => ({ ...p, [pq.id]: e.target.value }))}
                                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 font-mono"
                              />
                            )}
                            {fb && (
                              <div className={`p-2 rounded ${fb.isCorrect ? 'bg-emerald-50 text-emerald-900' : 'bg-amber-50 text-amber-900'}`}>
                                <strong>{fb.isCorrect ? 'Correct:' : `Answer "${fb.correctAnswer}":`}</strong> {fb.explanation} <em>{fb.encouragement}</em>
                                {fb.sandboxOutput && <pre className="mt-1 p-1.5 rounded bg-slate-900 text-slate-100 text-[10px]">{fb.sandboxOutput}</pre>}
                              </div>
                            )}
                          </div>
                        );
                      })}
                      <button type="submit" disabled={practiceBusy} className="px-4 py-2 rounded-lg bg-violet-600 text-white font-bold">
                        Evaluate Practice Answers
                      </button>
                    </form>
                  )}
                </div>

                {/* Integrated Coding Playground */}
                <CodingPlayground
                  lessonId={lessonDetail.lesson.id}
                  initialLanguage={lessonDetail.lesson.challengeLanguage}
                  starterCode={lessonDetail.lesson.starterCodeJson}
                  challengePrompt={lessonDetail.lesson.challengePrompt}
                  onAskAi={(code, hint) =>
                    askLessonAi('Can you give me a step-by-step hint on my code without giving away the answer?', code, hint)
                  }
                />

                {/* Bottom Navigation & Lesson Quiz */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex gap-2">
                    <button
                      disabled={!lessonDetail.previousLesson}
                      onClick={() => lessonDetail.previousLesson && setActiveLessonId(lessonDetail.previousLesson.id)}
                      className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-40 text-xs font-semibold flex items-center gap-1"
                    >
                      <ChevronLeft className="h-4 w-4" /> Previous Lesson
                    </button>
                    <button
                      disabled={!lessonDetail.nextLesson}
                      onClick={() => lessonDetail.nextLesson && setActiveLessonId(lessonDetail.nextLesson.id)}
                      className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-40 text-xs font-semibold flex items-center gap-1"
                    >
                      Next Lesson <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                  {lessonDetail.lesson.quizzes[0] && (
                    <button
                      onClick={() => openQuiz(lessonDetail.lesson.quizzes[0].id)}
                      className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-2"
                    >
                      <FileQuestion className="h-4 w-4" /> Take End-of-Lesson Quiz
                    </button>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </StudentShell>
  );
}
