'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, FileText, Download, BookOpen } from 'lucide-react';
import { StudentShell } from '@/components/StudentShell';
import { useAuth } from '@/components/AuthProvider';
import { apiRawDownload, apiRequest } from '@/lib/api';

interface CourseItem {
  id: string;
  code: string;
  title: string;
  description: string;
  durationHours: number;
  enrollments?: Array<{ id: string; overallProgressPct: number; status: string }>;
  assignments?: Array<{ trainer: { user: { fullName: string; email: string } } }>;
}

interface LearningModuleItem {
  id: string;
  title: string;
  summary: string;
  contentMarkdown: string;
  orderIndex: number;
  estimatedMins: number;
  files: Array<{ id: string; originalName: string; sizeBytes: number }>;
  progressRecords?: Array<{ status: string; progressPct: number }>;
}

export default function StudentModulesPage() {
  const { t } = useAuth();
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [modules, setModules] = useState<LearningModuleItem[]>([]);
  const [activeModule, setActiveModule] = useState<LearningModuleItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');

  const loadCourses = async () => {
    const list = await apiRequest<CourseItem[]>('/courses');
    setCourses(list);
    if (!selectedCourseId && list.length > 0) {
      setSelectedCourseId(list[0].id);
    }
  };

  useEffect(() => {
    loadCourses().catch(() => {});
  }, []);

  const selectedCourse = courses.find((c) => c.id === selectedCourseId);
  const isEnrolled = Boolean(selectedCourse?.enrollments && selectedCourse.enrollments.length > 0);

  const loadModules = async (courseId: string) => {
    try {
      const mods = await apiRequest<LearningModuleItem[]>(`/courses/${courseId}/modules`);
      setModules(mods);
      setActiveModule((prev) => mods.find((m) => m.id === prev?.id) || mods[0] || null);
    } catch {
      setModules([]);
      setActiveModule(null);
    }
  };

  useEffect(() => {
    if (selectedCourseId && isEnrolled) {
      loadModules(selectedCourseId);
    } else {
      setModules([]);
      setActiveModule(null);
    }
  }, [selectedCourseId, isEnrolled]);

  const handleEnroll = async (courseId: string) => {
    setBusy(true);
    try {
      await apiRequest(`/courses/${courseId}/enroll`, { method: 'POST' });
      await loadCourses();
      await loadModules(courseId);
    } finally {
      setBusy(false);
    }
  };

  const handleComplete = async (moduleId: string) => {
    setBusy(true);
    setFeedback('');
    try {
      const res = await apiRequest<{ overallPct: number; meetsRequirement: boolean }>(
        `/courses/modules/${moduleId}/progress`,
        {
          method: 'POST',
          body: JSON.stringify({ completed: true, timeSpentMinutes: 15 })
        }
      );
      await loadCourses();
      await loadModules(selectedCourseId);
      setFeedback(
        res.meetsRequirement
          ? 'All modules completed! You are now eligible to request Certificate Verification on the Certificates page (Admin approval required).'
          : `Progress updated (${res.overallPct}% complete).`
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <StudentShell>
      <div className="space-y-6">
        {/* Course selector bar */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {courses.map((c) => (
              <button
                key={c.id}
                onClick={() => setSelectedCourseId(c.id)}
                className={`px-4 py-2 rounded-lg text-xs font-semibold border transition ${
                  c.id === selectedCourseId
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {c.code}: {c.title}
              </button>
            ))}
          </div>

          {selectedCourse && !isEnrolled && (
            <button
              onClick={() => handleEnroll(selectedCourse.id)}
              disabled={busy}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
            >
              {t.enrollCourse}
            </button>
          )}
        </div>

        {feedback && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-medium">
            {feedback}
          </div>
        )}

        {selectedCourse && !isEnrolled ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
            <BookOpen className="h-10 w-10 text-blue-600 mx-auto" />
            <h3 className="font-bold text-slate-900">{selectedCourse.title}</h3>
            <p className="text-sm text-slate-600 max-w-xl mx-auto">{selectedCourse.description}</p>
            <button
              onClick={() => handleEnroll(selectedCourse.id)}
              disabled={busy}
              className="px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold"
            >
              {t.enrollCourse}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Module List */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5 h-fit">
              <h3 className="font-bold text-slate-900 text-sm px-1">{t.modules}</h3>
              {modules.length === 0 ? (
                <p className="text-xs text-slate-500 p-2">No modules uploaded yet for this course.</p>
              ) : (
                modules.map((m) => {
                  const status = m.progressRecords?.[0]?.status || 'NOT_STARTED';
                  const isDone = status === 'COMPLETED';
                  const isSelected = activeModule?.id === m.id;
                  return (
                    <button
                      key={m.id}
                      onClick={() => setActiveModule(m)}
                      className={`w-full text-left p-3 rounded-xl border transition ${
                        isSelected ? 'border-blue-500 bg-blue-50/70' : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900">{m.title}</span>
                        {isDone ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                        ) : (
                          <Clock className="h-4 w-4 text-slate-400 shrink-0" />
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1">
                        {m.estimatedMins} mins · {isDone ? t.completed : t.notStarted}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Active Module Reader */}
            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
              {activeModule ? (
                <>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">{activeModule.title}</h2>
                      <p className="text-xs text-slate-500 mt-1">{activeModule.summary}</p>
                    </div>
                    <button
                      onClick={() => handleComplete(activeModule.id)}
                      disabled={busy || activeModule.progressRecords?.[0]?.status === 'COMPLETED'}
                      className={`px-4 py-2 rounded-lg text-xs font-semibold shrink-0 ${
                        activeModule.progressRecords?.[0]?.status === 'COMPLETED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-blue-600 hover:bg-blue-700 text-white'
                      }`}
                    >
                      {activeModule.progressRecords?.[0]?.status === 'COMPLETED' ? t.completed : t.markComplete}
                    </button>
                  </div>

                  <div className="prose prose-sm max-w-none text-slate-800 whitespace-pre-wrap leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-200">
                    {activeModule.contentMarkdown}
                  </div>

                  {activeModule.files.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Attached Learning Files</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {activeModule.files.map((f) => (
                          <button
                            key={f.id}
                            onClick={() => apiRawDownload(`/courses/modules/files/${f.id}/download`, f.originalName)}
                            className="flex items-center justify-between p-3 rounded-xl border border-slate-200 hover:border-blue-400 text-left text-xs"
                          >
                            <span className="flex items-center gap-2 font-medium text-slate-800 truncate">
                              <FileText className="h-4 w-4 text-blue-600 shrink-0" />
                              <span className="truncate">{f.originalName}</span>
                            </span>
                            <Download className="h-4 w-4 text-slate-500 shrink-0" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="text-sm text-slate-500">Select a learning module to start reading.</div>
              )}
            </div>
          </div>
        )}
      </div>
    </StudentShell>
  );
}
