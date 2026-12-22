'use client';

import React, { useEffect, useState } from 'react';
import { BookOpen, Video, Sparkles, CheckCircle2, Plus, Trash2, ExternalLink, FolderGit2, ShieldCheck } from 'lucide-react';
import { ManagementShell } from '@/components/ManagementShell';
import { apiRequest } from '@/lib/api';

interface CourseItem {
  id: string;
  code: string;
  title: string;
  certificateAutoIssue?: boolean;
  requireProjectForCertificate?: boolean;
  requireFinalExamForCertificate?: boolean;
  minQuizScorePct?: number;
  modules: Array<{ id: string; title: string }>;
}

interface VideoRecItem {
  title: string;
  source: string;
  url: string;
  type: string;
  note: string;
}

interface LessonVideoItem {
  id: string;
  title: string;
  source?: string;
  durationLabel?: string;
  videoUrl: string;
  embedUrl?: string;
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
  const [lessons, setLessons] = useState<Array<{ id: string; title: string; moduleId: string; videos?: LessonVideoItem[] }>>([]);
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
  const [videoSource, setVideoSource] = useState('');
  const [videoDuration, setVideoDuration] = useState('');
  const [existingVideos, setExistingVideos] = useState<LessonVideoItem[]>([]);
  const [videoRecs, setVideoRecs] = useState<VideoRecItem[]>([]);

  // Certificate rules state
  const [requireProject, setRequireProject] = useState(true);
  const [requireFinalExam, setRequireFinalExam] = useState(true);
  const [autoIssueCert, setAutoIssueCert] = useState(true);
  const [minQuizScore, setMinQuizScore] = useState(70);

  // Course Final Project state
  const [projTitle, setProjTitle] = useState('');
  const [projDesc, setProjDesc] = useState('');
  const [projObjectives, setProjObjectives] = useState('');
  const [projFeatures, setProjFeatures] = useState('');
  const [projTech, setProjTech] = useState('');
  const [projSteps, setProjSteps] = useState('');
  const [projExpected, setProjExpected] = useState('');
  const [projInstructions, setProjInstructions] = useState('');
  const [projDeadline, setProjDeadline] = useState('14');
  const [projPassScore, setProjPassScore] = useState('70');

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
      course: {
        certificateAutoIssue?: boolean;
        requireProjectForCertificate?: boolean;
        requireFinalExamForCertificate?: boolean;
        minQuizScorePct?: number;
        modules: Array<{
          id: string;
          title: string;
          lessons: Array<{ id: string; title: string; videos?: LessonVideoItem[] }>;
        }>;
        project?: {
          title: string;
          description: string;
          objectives: string[];
          requiredFeatures: string[];
          technicalRequirements: string[];
          stepByStepInstructions: string[];
          expectedResult: string;
          submissionInstructions: string;
          deadlineDays?: number | null;
          passingScorePct: number;
        } | null;
      };
    }>(`/lessons/course/${cid}`);
    const mods = res.course.modules || [];
    if (mods.length > 0) setSelectedModuleId(mods[0].id);
    const flat = mods.flatMap((m) => m.lessons.map((l) => ({ ...l, moduleId: m.id })));
    setLessons(flat);
    if (flat.length > 0) {
      setSelectedLessonId(flat[0].id);
      setExistingVideos(flat[0].videos || []);
    }
    setRequireProject(res.course.requireProjectForCertificate ?? true);
    setRequireFinalExam(res.course.requireFinalExamForCertificate ?? true);
    setAutoIssueCert(res.course.certificateAutoIssue ?? true);
    setMinQuizScore(res.course.minQuizScorePct ?? 70);
    if (res.course.project) {
      setProjTitle(res.course.project.title);
      setProjDesc(res.course.project.description);
      setProjObjectives((res.course.project.objectives || []).join('\n'));
      setProjFeatures((res.course.project.requiredFeatures || []).join('\n'));
      setProjTech((res.course.project.technicalRequirements || []).join('\n'));
      setProjSteps((res.course.project.stepByStepInstructions || []).join('\n'));
      setProjExpected(res.course.project.expectedResult);
      setProjInstructions(res.course.project.submissionInstructions);
      setProjDeadline(String(res.course.project.deadlineDays || 14));
      setProjPassScore(String(res.course.project.passingScorePct || 70));
    }
  };

  useEffect(() => {
    if (selectedCourseId) loadSyllabus(selectedCourseId).catch(() => {});
  }, [selectedCourseId]);

  useEffect(() => {
    const match = lessons.find((l) => l.id === selectedLessonId);
    if (match) setExistingVideos(match.videos || []);
  }, [selectedLessonId, lessons]);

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
          source: videoSource || undefined,
          durationLabel: videoDuration || undefined,
          isEmbeddable: Boolean(embedUrl)
        })
      });
      setVideoTitle('');
      setVideoUrl('');
      setEmbedUrl('');
      setDocsUrl('');
      setVideoSource('');
      setVideoDuration('');
      setMessage('Educational video resource attached to lesson.');
      await loadSyllabus(selectedCourseId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add video');
    }
  };

  const handleRecommendVideos = async () => {
    if (!selectedLessonId) return;
    const res = await apiRequest<{ recommendations: VideoRecItem[] }>('/ai/recommend-videos', {
      method: 'POST',
      body: JSON.stringify({ lessonId: selectedLessonId })
    });
    setVideoRecs(res.recommendations);
  };

  const handleDeleteVideo = async (videoId: string) => {
    await apiRequest(`/lessons/videos/${videoId}`, { method: 'DELETE' });
    setMessage('Video removed from lesson.');
    await loadSyllabus(selectedCourseId);
  };

  const handleSaveCertRules = async () => {
    setMessage('');
    setError('');
    try {
      await apiRequest(`/courses/${selectedCourseId}`, {
        method: 'PUT',
        body: JSON.stringify({
          requireProjectForCertificate: requireProject,
          requireFinalExamForCertificate: requireFinalExam,
          certificateAutoIssue: autoIssueCert,
          minQuizScorePct: Number(minQuizScore)
        })
      });
      setMessage('Course certificate eligibility rules updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Only Administrators can update course certificate rules.');
    }
  };

  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');
    const toList = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);
    try {
      await apiRequest(`/projects/course/${selectedCourseId}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: projTitle,
          description: projDesc,
          objectives: toList(projObjectives),
          requiredFeatures: toList(projFeatures),
          technicalRequirements: toList(projTech),
          stepByStepInstructions: toList(projSteps),
          expectedResult: projExpected,
          submissionInstructions: projInstructions,
          deadlineDays: Number(projDeadline) || 14,
          passingScorePct: Number(projPassScore) || 70,
          requiresHumanReview: true,
          isPublished: true,
          evaluationCriteria: [
            { name: 'Required Features Completion', weightPct: 25, description: 'Core project features completed.' },
            { name: 'Correctness & Edge Cases', weightPct: 20, description: 'Accurate behavior across valid/invalid inputs.' },
            { name: 'Code Quality & Readability', weightPct: 15, description: 'Clean modular maintainable code.' },
            { name: 'Functionality & UX', weightPct: 15, description: 'Smooth execution and clear output.' },
            { name: 'Project Organization', weightPct: 10, description: 'Structure and README documentation.' },
            { name: 'Application of Course Concepts', weightPct: 15, description: 'Demonstrates mastery of course content.' }
          ]
        })
      });
      setMessage('Course Practical Final Project specification saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save final project.');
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={videoSource}
                  onChange={(e) => setVideoSource(e.target.value)}
                  placeholder="Source (e.g. MDN / YouTube)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={videoDuration}
                  onChange={(e) => setVideoDuration(e.target.value)}
                  placeholder="Duration (e.g. 6:30)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="submit" className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold">
                  Save Video Resource
                </button>
                <button
                  type="button"
                  onClick={handleRecommendVideos}
                  className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <Video className="h-3.5 w-3.5" /> AI Recommend Verified Videos
                </button>
                <button
                  type="button"
                  onClick={handleGenerateAiDraftQuiz}
                  className="px-4 py-2 rounded-lg bg-violet-600 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <Sparkles className="h-3.5 w-3.5" /> Generate AI Draft Quiz
                </button>
              </div>
              {videoRecs.length > 0 && (
                <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 space-y-1.5 text-[11px]">
                  <div className="font-bold text-blue-900">Verified Resources &amp; Manual-Verify Search Links</div>
                  {videoRecs.map((rec, i) => (
                    <div key={i} className="flex items-start justify-between gap-2">
                      <div>
                        <a href={rec.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-blue-700 hover:underline inline-flex items-center gap-1">
                          <ExternalLink className="h-3 w-3" /> {rec.title}
                        </a>
                        <div className="text-slate-600">{rec.source} — {rec.note}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {existingVideos.length > 0 && (
                <div className="pt-2 space-y-1.5 text-xs">
                  <div className="font-bold text-slate-600">Current Videos on Lesson</div>
                  {existingVideos.map((ev) => (
                    <div key={ev.id} className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-200">
                      <span className="truncate">{ev.title} {ev.durationLabel ? `(${ev.durationLabel})` : ''}</span>
                      <button type="button" onClick={() => handleDeleteVideo(ev.id)} className="text-red-600 hover:text-red-800 p-1">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </form>
          </div>
        </div>

        {/* Certificate Eligibility Rules & Practical Final Project Editor */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-600" /> Certificate Eligibility Rules
            </h3>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={requireProject} onChange={(e) => setRequireProject(e.target.checked)} />
              <span>Require approved Practical Final Project</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={requireFinalExam} onChange={(e) => setRequireFinalExam(e.target.checked)} />
              <span>Require passing Final Examination</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={autoIssueCert} onChange={(e) => setAutoIssueCert(e.target.checked)} />
              <span>Auto-generate PDF + QR once all rules pass</span>
            </label>
            <div>
              <label className="font-semibold block mb-1">Minimum Quiz Passing Score (%)</label>
              <input type="number" min={50} max={100} value={minQuizScore} onChange={(e) => setMinQuizScore(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-1.5" />
            </div>
            <button type="button" onClick={handleSaveCertRules} className="w-full px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold">
              Save Eligibility Rules
            </button>
          </div>

          <form onSubmit={handleSaveProject} className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <FolderGit2 className="h-4 w-4 text-indigo-600" /> Course Practical Final Project Editor
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input type="text" required value={projTitle} onChange={(e) => setProjTitle(e.target.value)} placeholder="Project Title" className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2" />
              <div className="flex gap-2">
                <input type="number" value={projDeadline} onChange={(e) => setProjDeadline(e.target.value)} placeholder="Days" title="Deadline days" className="w-1/2 rounded-lg border border-slate-300 px-2 py-2" />
                <input type="number" value={projPassScore} onChange={(e) => setProjPassScore(e.target.value)} placeholder="Pass %" title="Passing score %" className="w-1/2 rounded-lg border border-slate-300 px-2 py-2" />
              </div>
            </div>
            <textarea rows={2} required value={projDesc} onChange={(e) => setProjDesc(e.target.value)} placeholder="Project Description" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <textarea rows={3} required value={projObjectives} onChange={(e) => setProjObjectives(e.target.value)} placeholder="Objectives (one per line)" className="rounded-lg border border-slate-300 px-3 py-2" />
              <textarea rows={3} required value={projFeatures} onChange={(e) => setProjFeatures(e.target.value)} placeholder="Required Features (one per line)" className="rounded-lg border border-slate-300 px-3 py-2" />
              <textarea rows={3} required value={projTech} onChange={(e) => setProjTech(e.target.value)} placeholder="Technical Requirements (one per line)" className="rounded-lg border border-slate-300 px-3 py-2" />
              <textarea rows={3} required value={projSteps} onChange={(e) => setProjSteps(e.target.value)} placeholder="Step-by-Step Instructions (one per line)" className="rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input type="text" required value={projExpected} onChange={(e) => setProjExpected(e.target.value)} placeholder="Expected Final Result" className="rounded-lg border border-slate-300 px-3 py-2" />
              <input type="text" required value={projInstructions} onChange={(e) => setProjInstructions(e.target.value)} placeholder="Submission Instructions" className="rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white font-semibold">
              Save Final Project
            </button>
          </form>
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
