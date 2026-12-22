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
  FileQuestion
} from 'lucide-react';
import { StudentShell } from '@/components/StudentShell';
import { CodingPlayground } from '@/components/CodingPlayground';
import { apiRequest } from '@/lib/api';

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
    modules: Array<{ id: string; title: string; orderIndex: number; lessons: LessonSummary[] }>;
    quizzes: Array<{ id: string; title: string; description?: string; passingScorePct: number }>;
  };
  enrollment: { id: string; overallProgressPct: number; status: string } | null;
  certificate: { id: string; certificateNumber: string } | null;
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
      isEmbeddable: boolean;
    }>;
    quizzes: Array<{ id: string; title: string; passingScorePct: number }>;
  };
  previousLesson: { id: string; title: string } | null;
  nextLesson: { id: string; title: string } | null;
  studentProgress: { completed: boolean; savedCodeJson?: { code?: string } } | null;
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
  feedback: Array<{
    questionId: string;
    isCorrect: boolean;
    correctAnswer: string;
    explanation: string;
    pointsEarned: number;
    pointsPossible: number;
  }>;
}

export default function CourseLearningWorkspacePage() {
  const params = useParams<{ id: string }>();
  const courseId = params.id;

  const [syllabus, setSyllabus] = useState<SyllabusResponse | null>(null);
  const [activeLessonId, setActiveLessonId] = useState<string>('');
  const [lessonDetail, setLessonDetail] = useState<ActiveLessonDetail | null>(null);
  const [bannerMsg, setBannerMsg] = useState('');

  // Quiz & Final Exam Runner state
  const [activeQuiz, setActiveQuiz] = useState<{ id: string; title: string; isFinalExam: boolean; passingScorePct: number; questions: QuizQuestionItem[] } | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});
  const [quizResult, setQuizResult] = useState<QuizSubmissionResult | null>(null);
  const [submittingQuiz, setSubmittingQuiz] = useState(false);

  // In-lesson AI Tutor state
  const [aiOpen, setAiOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiMessages, setAiMessages] = useState<Array<{ role: 'USER' | 'ASSISTANT'; content: string }>>([]);
  const [aiLoading, setAiLoading] = useState(false);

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
  };

  useEffect(() => {
    if (activeLessonId) loadLesson(activeLessonId).catch(() => {});
  }, [activeLessonId]);

  const handleCompleteLesson = async () => {
    if (!lessonDetail) return;
    const res = await apiRequest<{ overallProgressPct: number; certificateAutoIssued: boolean }>(
      `/lessons/${lessonDetail.lesson.id}/complete`,
      { method: 'POST' }
    );
    await loadSyllabus(lessonDetail.lesson.id);
    await loadLesson(lessonDetail.lesson.id);
    setBannerMsg(
      res.certificateAutoIssued
        ? 'Course completed & Certificate Automatically Generated! Visit Certificates to download your PDF.'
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
        setBannerMsg('Congratulations! Passing this assessment automatically unlocked and generated your official Certificate PDF!');
      }
      await loadSyllabus(activeLessonId);
    } finally {
      setSubmittingQuiz(false);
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
          message: text
        })
      });
      setAiMessages((prev) => [...prev, { role: 'ASSISTANT', content: res.assistantMessage.content }]);
    } catch (err) {
      setAiMessages((prev) => [
        ...prev,
        { role: 'ASSISTANT', content: err instanceof Error ? err.message : 'Unable to get AI reply.' }
      ]);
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

  return (
    <StudentShell>
      <div className="space-y-5">
        {/* Course Header & Progress */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs">
              <span className="font-mono px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-semibold">{syllabus.course.code}</span>
              <span className="font-semibold text-slate-500">{syllabus.course.difficulty}</span>
              <span>· Progress: <strong className="text-blue-600">{syllabus.enrollment?.overallProgressPct ?? 0}%</strong></span>
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-1">{syllabus.course.title}</h2>
            {syllabus.course.objectives && syllabus.course.objectives.length > 0 && (
              <p className="text-xs text-slate-500 mt-1">
                Objectives: {syllabus.course.objectives.join(' · ')}
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {syllabus.certificate && (
              <Link href="/certificates" className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1.5">
                <Award className="h-4 w-4" /> Certificate Issued ({syllabus.certificate.certificateNumber})
              </Link>
            )}
            <button
              onClick={() => setAiOpen((o) => !o)}
              className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Bot className="h-4 w-4" /> Ask Lesson AI Tutor
            </button>
          </div>
        </div>

        {bannerMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-semibold flex items-center justify-between">
            <span>{bannerMsg}</span>
            <Link href="/certificates" className="underline text-emerald-800">Open Certificates</Link>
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
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                  <button
                    onClick={() => openQuiz(finalExam.id)}
                    className="w-full px-3 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <GraduationCap className="h-4 w-4" /> Take Final Course Exam
                  </button>
                </div>
              )}
            </div>
          </aside>

          {/* Main Interactive Lesson / Exam Stage */}
          <div className="lg:col-span-9 space-y-6">
            {/* In-Lesson AI Drawer */}
            {aiOpen && (
              <div className="bg-slate-950 text-white rounded-2xl border border-violet-500/40 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-violet-300">
                    <Bot className="h-4 w-4" /> Intelligent Lesson AI Tutor (Course Context &amp; Hints)
                  </div>
                  <div className="flex gap-2 text-[11px]">
                    <button
                      onClick={() => askLessonAi('Explain the key concepts in this lesson step by step.', undefined, false)}
                      className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700"
                    >
                      Explain Lesson
                    </button>
                    <button
                      onClick={() => askLessonAi('Generate 2 extra practice questions based on this lesson.', undefined, false)}
                      className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700"
                    >
                      Practice Questions
                    </button>
                  </div>
                </div>
                {aiMessages.length > 0 && (
                  <div className="max-h-52 overflow-y-auto space-y-2 text-xs">
                    {aiMessages.map((m, i) => (
                      <div key={i} className={`p-2.5 rounded-xl whitespace-pre-wrap ${m.role === 'USER' ? 'bg-blue-600/30 ml-8' : 'bg-slate-900 border border-slate-800 mr-8'}`}>
                        {m.content}
                      </div>
                    ))}
                  </div>
                )}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    askLessonAi();
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder="Ask about this lesson, an error message, or a quiz concept..."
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
                  <div
                    className={`p-4 rounded-xl border space-y-1 text-sm ${
                      quizResult.passed ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-red-50 border-red-200 text-red-900'
                    }`}
                  >
                    <div className="font-bold">
                      Score: {quizResult.scorePct}% ({quizResult.earnedPoints}/{quizResult.totalPoints} pts) — {quizResult.passed ? 'PASSED' : 'NOT PASSED YET'}
                    </div>
                    <div className="text-xs">
                      {quizResult.passed
                        ? 'Well done! Review detailed explanations below.'
                        : 'Review the explanations below and retake the quiz anytime.'}
                    </div>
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
                              <label key={opt} className="flex items-center gap-2.5 text-xs cursor-pointer p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800">
                                <input
                                  type="radio"
                                  name={q.id}
                                  value={opt}
                                  checked={quizAnswers[q.id] === opt}
                                  onChange={() => setQuizAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                                />
                                <span>{opt}</span>
                              </label>
                            ))}
                          </div>
                        ) : (
                          <textarea
                            rows={q.type === 'CODE_CHALLENGE' ? 4 : 2}
                            value={quizAnswers[q.id] || ''}
                            onChange={(e) => setQuizAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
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

                  <button
                    type="submit"
                    disabled={submittingQuiz}
                    className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
                  >
                    {submittingQuiz ? 'Grading...' : quizResult ? 'Retake & Submit Quiz' : 'Submit Answers'}
                  </button>
                </form>
              </div>
            ) : lessonDetail ? (
              <div className="space-y-6">
                {/* Lesson Controls */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-white">{lessonDetail.lesson.title}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">{lessonDetail.lesson.overview}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={handleBookmark}
                        className={`px-3 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 ${
                          lessonDetail.isBookmarked
                            ? 'bg-amber-50 border-amber-300 text-amber-800'
                            : 'border-slate-300 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <Bookmark className="h-3.5 w-3.5" /> {lessonDetail.isBookmarked ? 'Bookmarked' : 'Bookmark'}
                      </button>

                      <button
                        onClick={handleCompleteLesson}
                        className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                          lessonDetail.studentProgress?.completed
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-blue-600 hover:bg-blue-700 text-white'
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{lessonDetail.studentProgress?.completed ? 'Lesson Completed' : 'Mark Lesson Complete'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Lesson Explanation */}
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm whitespace-pre-wrap leading-relaxed text-slate-800 dark:text-slate-200">
                    {lessonDetail.lesson.explanationMarkdown}
                  </div>

                  {/* Educational Video Integration */}
                  {lessonDetail.lesson.videos.length > 0 && (
                    <div className="space-y-3 pt-2">
                      <div className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                        <PlayCircle className="h-4 w-4 text-red-600" /> Educational Video &amp; Documentation
                      </div>
                      {lessonDetail.lesson.videos.map((v) => (
                        <div key={v.id} className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <div className="font-bold text-sm text-slate-900 dark:text-white">{v.title}</div>
                              {v.description && <div className="text-xs text-slate-500">{v.description}</div>}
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

                {/* End-of-Lesson Quiz Trigger + Prev/Next Navigation */}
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
                      <FileQuestion className="h-4 w-4" />
                      <span>Take End-of-Lesson Quiz</span>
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
