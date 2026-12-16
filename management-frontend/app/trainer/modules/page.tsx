'use client';

import React, { useEffect, useState } from 'react';
import { Upload, Plus } from 'lucide-react';
import { ManagementShell } from '@/components/ManagementShell';
import { apiRequest } from '@/lib/api';

interface CourseOption {
  id: string;
  code: string;
  title: string;
}

interface ModuleRow {
  id: string;
  title: string;
  summary: string;
  orderIndex: number;
  files: Array<{ id: string; originalName: string; sizeBytes: number }>;
}

export default function TrainerModulesPage() {
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [courseId, setCourseId] = useState('');
  const [modules, setModules] = useState<ModuleRow[]>([]);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [contentMarkdown, setContentMarkdown] = useState('');
  const [orderIndex, setOrderIndex] = useState(1);
  const [estimatedMins, setEstimatedMins] = useState(45);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest<CourseOption[]>('/courses')
      .then((cs) => {
        setCourses(cs);
        if (cs.length > 0) setCourseId(cs[0].id);
      })
      .catch(() => {});
  }, []);

  const loadModules = async (cid: string) => {
    if (!cid) return;
    const mods = await apiRequest<ModuleRow[]>(`/courses/${cid}/modules`);
    setModules(mods);
    setOrderIndex(mods.length + 1);
  };

  useEffect(() => {
    if (courseId) loadModules(courseId).catch(() => {});
  }, [courseId]);

  const handleCreateModule = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      await apiRequest(`/courses/${courseId}/modules`, {
        method: 'POST',
        body: JSON.stringify({ title, summary, contentMarkdown, orderIndex, estimatedMins, isPublished: true })
      });
      setTitle('');
      setSummary('');
      setContentMarkdown('');
      setMessage('Learning module created and indexed into AI RAG chunks.');
      await loadModules(courseId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create module');
    }
  };

  const handleFileUpload = async (moduleId: string, file: File | undefined) => {
    if (!file) return;
    setMessage('');
    setError('');
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const result = String(reader.result || '');
        const base64 = result.includes(',') ? result.split(',')[1] : result;
        await apiRequest(`/courses/modules/${moduleId}/files`, {
          method: 'POST',
          body: JSON.stringify({
            fileName: file.name,
            mimeType: file.type || 'application/octet-stream',
            contentBase64: base64
          })
        });
        setMessage(`Uploaded "${file.name}" and extracted text for AI RAG!`);
        await loadModules(courseId);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Upload failed');
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <ManagementShell allowedRoles={['TRAINER', 'ADMIN', 'SUPER_ADMIN']}>
      <div className="space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-lg font-bold text-slate-900">Learning Modules &amp; File Uploads</h2>
          <select
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold"
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code}: {c.title}
              </option>
            ))}
          </select>
        </div>

        {message && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{message}</div>}
        {error && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={handleCreateModule} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3.5">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <Plus className="h-4 w-4 text-indigo-600" /> Create New Learning Module
            </h3>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Module Title"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Short summary"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                min={1}
                value={orderIndex}
                onChange={(e) => setOrderIndex(Number(e.target.value))}
                placeholder="Order"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="number"
                min={5}
                value={estimatedMins}
                onChange={(e) => setEstimatedMins(Number(e.target.value))}
                placeholder="Minutes"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <textarea
              rows={7}
              required
              value={contentMarkdown}
              onChange={(e) => setContentMarkdown(e.target.value)}
              placeholder="Lesson content (Markdown/Text — automatically indexed for the Student AI RAG Assistant)..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button type="submit" className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold">
              Publish Learning Module
            </button>
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h3 className="font-bold text-slate-900 text-sm">Published Modules &amp; Attachments</h3>
            {modules.map((m) => (
              <div key={m.id} className="p-4 rounded-xl border border-slate-200 space-y-2">
                <div className="font-semibold text-sm text-slate-900">{m.title}</div>
                <div className="text-xs text-slate-500">{m.summary}</div>
                <div className="text-[11px] text-slate-600">
                  Files attached: {m.files.map((f) => f.originalName).join(', ') || 'None'}
                </div>
                <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium cursor-pointer">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Attach PDF / TXT / MD Resource</span>
                  <input
                    type="file"
                    accept=".pdf,.txt,.md,.csv,.json,.html,.doc,.docx"
                    className="hidden"
                    onChange={(e) => handleFileUpload(m.id, e.target.files?.[0])}
                  />
                </label>
              </div>
            ))}
          </div>
        </div>
      </div>
    </ManagementShell>
  );
}
