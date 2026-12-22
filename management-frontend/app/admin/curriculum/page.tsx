'use client';

import React, { useEffect, useState } from 'react';
import { BookOpen, Video, Sparkles, CheckCircle2, Plus } from 'lucide-react';
import { ManagementShell } from '@/components/ManagementShell';
import { apiRequest } from '@/lib/api';

interface CourseItem {
  id: string;
  code: string;
  title: string;
  modules: Array<{ id: string; title: string }>;
}

interface QuizMgmtItem {
  id: string;
  title: string;
  status: 'DRAFT' | 'PUBLISHED';
  aiGenerated: boolean;
  isFinalExam: boolean;
  course: { code: string; title: string };
  _count: { questions: number; attempts: number };
}

interface AttemptRow {
  id: string;
  scorePct: number;
  passed: boolean;
  submittedAt: string;
  student: { user: { fullName: string; email: string } };
  quiz: { title: string; course: { code: string } };
}

export default function CurriculumAndQuizManagerPage() {
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [lessons, setLessons] = useState<Array<{ id: string; title: string; moduleId: string }>>([]);
  const [selectedModuleId, setSelectedModuleId] = useState('');
  const [selectedLessonId, setSelectedLessonId] = useState('');

  // Add lesson state
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonOverview, setLessonOverview] = useState('');
  const [lessonMarkdown, setLessonMarkdown] = useState('');
  const [challengeLang, setChallengeLang] = useState('python');
  const [challengePrompt, setChallengePrompt] = useState('');

  // Add video state
  const [videoTitle, setVideoTitle] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [embedUrl, setEmbedUrl] = useState('');
  const [docsUrl, setDocsUrl] = useState('');

  // Quizzes & performance
  const [quizzes, setQuizzes] = useState<QuizMgmtItem[]>([]);
  const [attempts, setAttempts] = useState<AttemptRow[]>([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadBase = async () => {
    const [cs, qm] = await Promise.all([
      apiRequest<CourseItem[]>('/courses'),
      apiRequest<{ quizzes: QuizMgmtItem[]; recentAttempts: AttemptRow[] }>('/quizzes/management/all')
    ]);
    setCourses(cs);
    setQuizzes(qm.quizzes);
    setAttempts(qm.recentAttempts);
    if (!selectedCourseId && cs.length > 0) setSelectedCourseId(cs[0].id);
  };

  useEffect(() => {
    loadBase().catch(() => {});
  }, []);

  const loadSyllabus = async (cid: string) => {
    if (!cid) return;
    const res = await apiRequest<{
      course: { modules: Array<{ id: string; title: string; lessons: Array<{ id: string; title: string }> }> };
    }>(`/lessons/course/${cid}`);
    const mods = res.course.modules || [];
    if (mods.length > 0) setSelectedModuleId(mods[0].id);
    const flat = mods.flatMap((m) => m.lessons.map((l) => ({ ...l, moduleId: m.id })));
    setLessons(flat);
    if (flat.length > 0) setSelectedLessonId(flat[0].id);
  };

  useEffect(() => {
    if (selectedCourseId) loadSyllabus(selectedCourseId).catch(() => {});
  }, [selectedCourseId]);

  const handleAddLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      await apiRequest(`/lessons/module/${selectedModuleId}`, {
        method: 'POST',
        body: JSON.stringify({
          title: lessonTitle,
          overview: lessonOverview,
          explanationMarkdown: lessonMarkdown,
          challengeLanguage: challengeLang,
          challengePrompt: challengePrompt || undefined
        })
      });
      setLessonTitle('');
      setLessonOverview('');
      setLessonMarkdown('');
      setMessage('Interactive lesson added.');
      await loadSyllabus(selectedCourseId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create lesson');
    }
  };

  const handleAddVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      await apiRequest(`/lessons/${selectedLessonId}/videos`, {
        method: 'POST',
        body: JSON.stringify({
          title: videoTitle,
          videoUrl,
          embedUrl: embedUrl || undefined,
          docsUrl: docsUrl || undefined,
          isEmbeddable: Boolean(embedUrl)
        })
      });
      setVideoTitle('');
      setVideoUrl('');
      setEmbedUrl('');
      setDocsUrl('');
      setMessage('Educational video resource attached to lesson.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add video');
    }
  };

  const handleGenerateAiDraftQuiz = async () => {
    if (!selectedLessonId) return;
    setMessage('');
    await apiRequest('/quizzes/generate-draft', {
      method: 'POST',
      body: JSON.stringify({ lessonId: selectedLessonId })
    });
    setMessage('AI-assisted draft quiz generated! Review and click Publish below before students can take it.');
    await loadBase();
  };

  const handlePublishQuiz = async (quizId: string) => {
    await apiRequest(`/quizzes/${quizId}/publish`, { method: 'POST' });
    setMessage('Quiz reviewed and published to students.');
    await loadBase();
  };

  const activeCourse = courses.find((c) => c.id === selectedCourseId);

  return (
    <ManagementShell allowedRoles={['TRAINER', 'ADMIN', 'SUPER_ADMIN']}>
      <div className="space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Lessons, Educational Videos &amp; Quiz Review Manager</h2>
            <p className="text-xs text-slate-500">Add interactive lessons &amp; videos, generate AI draft quizzes, publish reviewed assessments, and view student scores.</p>
          </div>
          <select
            value={selectedCourseId}
            onChange={(e) => setSelectedCourseId(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold"
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>{c.code}: {c.title}</option>
            ))}
          </select>
        </div>

        {message && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{message}</div>}
        {error && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Add Lesson */}
          <form onSubmit={handleAddLesson} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <Plus className="h-4 w-4 text-indigo-600" /> Add Interactive Lesson
            </h3>
            <select
              value={selectedModuleId}
              onChange={(e) => setSelectedModuleId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold"
            >
              {(activeCourse?.modules || []).map((m) => (
                <option key={m.id} value={m.id}>{m.title}</option>
              ))}
            </select>
            <input
              type="text"
              required
              value={lessonTitle}
              onChange={(e) => setLessonTitle(e.target.value)}
              placeholder="Lesson Title"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="text"
              required
              value={lessonOverview}
              onChange={(e) => setLessonOverview(e.target.value)}
              placeholder="Short lesson overview"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <textarea
              rows={4}
              required
              value={lessonMarkdown}
              onChange={(e) => setLessonMarkdown(e.target.value)}
              placeholder="Detailed lesson explanation & code examples (Markdown)..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select value={challengeLang} onChange={(e) => setChallengeLang(e.target.value)} className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs">
                <option value="html">HTML / CSS / JS</option>
                <option value="javascript">JavaScript</option>
                <option value="python">Python</option>
                <option value="c">C</option>
                <option value="cpp">C++</option>
                <option value="java">Java</option>
                <option value="php">PHP</option>
              </select>
              <input
                type="text"
                value={challengePrompt}
                onChange={(e) => setChallengePrompt(e.target.value)}
                placeholder="Interactive coding challenge prompt..."
                className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              />
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold">
              Publish Lesson
            </button>
          </form>

          {/* Add Video & AI Draft Quiz */}
          <div className="space-y-5">
            <form onSubmit={handleAddVideo} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <Video className="h-4 w-4 text-red-600" /> Attach Educational Video to Lesson
              </h3>
              <select
                value={selectedLessonId}
                onChange={(e) => setSelectedLessonId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold"
              >
                {lessons.map((l) => (
                  <option key={l.id} value={l.id}>{l.title}</option>
                ))}
              </select>
              <input
                type="text"
                required
                value={videoTitle}
                onChange={(e) => setVideoTitle(e.target.value)}
                placeholder="Video Title"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="url"
                required
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="External Video / Tutorial URL (https://...)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="url"
                value={embedUrl}
                onChange={(e) => setEmbedUrl(e.target.value)}
                placeholder="Embed URL (optional e.g. https://www.youtube.com/embed/...)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="url"
                value={docsUrl}
                onChange={(e) => setDocsUrl(e.target.value)}
                placeholder="Official Documentation URL (optional)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <div className="flex flex-wrap gap-2">
                <button type="submit" className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold">
                  Save Video Resource
                </button>
                <button
                  type="button"
                  onClick={handleGenerateAiDraftQuiz}
                  className="px-4 py-2 rounded-lg bg-violet-600 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <Sparkles className="h-3.5 w-3.5" /> Generate AI Draft Quiz for Lesson
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Draft Review & Quiz Publishing */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-indigo-600" /> Quizzes &amp; Draft Approvals ({quizzes.length})
            </h3>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {quizzes.map((q) => (
                <div key={q.id} className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-semibold text-slate-900">{q.title}</div>
                    <div className="text-slate-500">
                      {q.course.code} · {q._count.questions} questions · {q._count.attempts} attempts {q.aiGenerated ? '· AI Draft' : ''}
                    </div>
                  </div>
                  {q.status === 'DRAFT' ? (
                    <button
                      onClick={() => handlePublishQuiz(q.id)}
                      className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold flex items-center gap-1 shrink-0"
                    >
                      <CheckCircle2 className="h-3 w-3" /> Approve &amp; Publish
                    </button>
                  ) : (
                    <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold text-[10px]">PUBLISHED</span>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h3 className="font-bold text-sm text-slate-900">Recent Student Quiz &amp; Exam Performance</h3>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {attempts.length === 0 ? (
                <p className="text-xs text-slate-500">No student quiz submissions recorded yet.</p>
              ) : (
                attempts.map((a) => (
                  <div key={a.id} className="p-3 rounded-xl border border-slate-200 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-semibold text-slate-900">{a.student.user.fullName}</div>
                      <div className="text-slate-500">{a.quiz.course.code} — {a.quiz.title}</div>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full font-bold ${a.passed ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'}`}>
                      {a.scorePct}% ({a.passed ? 'PASS' : 'FAIL'})
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </ManagementShell>
  );
}
