'use client';

import React, { useEffect, useState } from 'react';
import { Check, UserCheck, Plus } from 'lucide-react';
import { ManagementShell } from '@/components/ManagementShell';
import { apiRequest } from '@/lib/api';

interface SkillCategory {
  id: string;
  name: string;
  skills: Array<{ id: string; name: string }>;
}

interface CourseRow {
  id: string;
  code: string;
  title: string;
  description: string;
  requiredSkills: Array<{ skill: { id: string; name: string } }>;
  assignments: Array<{ matchScorePct: number; trainer: { user: { fullName: string; email: string } } }>;
}

interface MatchedTrainer {
  id: string;
  experienceYears: number;
  specialization: string;
  isAvailable: boolean;
  activeWorkload: number;
  maxWorkload: number;
  matchScorePct: number;
  matchedSkillCount: number;
  requiredSkillCount: number;
  user: { fullName: string; email: string };
  skills: Array<{ skill: { name: string } }>;
}

export default function AdminCoursesPage() {
  const [courses, setCourses] = useState<CourseRow[]>([]);
  const [categories, setCategories] = useState<SkillCategory[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [matchedTrainers, setMatchedTrainers] = useState<MatchedTrainer[]>([]);
  const [minExpFilter, setMinExpFilter] = useState(0);
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [message, setMessage] = useState('');

  // Create course form
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [reqSkillIds, setReqSkillIds] = useState<string[]>([]);

  const loadBase = async () => {
    const [cs, cats] = await Promise.all([
      apiRequest<CourseRow[]>('/courses'),
      apiRequest<SkillCategory[]>('/skills/categories')
    ]);
    setCourses(cs);
    setCategories(cats);
    if (!selectedCourseId && cs.length > 0) setSelectedCourseId(cs[0].id);
  };

  useEffect(() => {
    loadBase().catch(() => {});
  }, []);

  const loadMatches = async (cid: string) => {
    if (!cid) return;
    const list = await apiRequest<MatchedTrainer[]>(
      `/skills/trainers/match?courseId=${encodeURIComponent(cid)}&minExperience=${minExpFilter}&available=${onlyAvailable}`
    );
    setMatchedTrainers(list);
  };

  useEffect(() => {
    if (selectedCourseId) loadMatches(selectedCourseId).catch(() => {});
  }, [selectedCourseId, minExpFilter, onlyAvailable]);

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    await apiRequest('/courses', {
      method: 'POST',
      body: JSON.stringify({
        code,
        title,
        description,
        durationHours: 60,
        passingScorePct: 75,
        minModulesRequired: 1,
        isPublished: true,
        requiredSkillIds: reqSkillIds
      })
    });
    setCode('');
    setTitle('');
    setDescription('');
    setReqSkillIds([]);
    setMessage('Course created with required skills.');
    await loadBase();
  };

  const handleAssignTrainer = async (trainerId: string) => {
    setMessage('');
    await apiRequest(`/courses/${selectedCourseId}/assign-trainer`, {
      method: 'POST',
      body: JSON.stringify({ trainerId })
    });
    setMessage('Trainer assigned and notified!');
    await loadBase();
    await loadMatches(selectedCourseId);
  };

  const toggleSkill = (id: string) => {
    setReqSkillIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <ManagementShell allowedRoles={['ADMIN', 'SUPER_ADMIN']}>
      <div className="space-y-6">
        {message && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{message}</div>}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Create Course + Required Skills */}
          <form onSubmit={handleCreateCourse} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3.5">
            <h2 className="font-bold text-base text-slate-900 flex items-center gap-2">
              <Plus className="h-4 w-4 text-indigo-600" /> Create Course &amp; Required Skills
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Code (e.g. NEXT-301)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
              />
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Course Title"
                className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <textarea
              rows={2}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Course description..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <div className="max-h-44 overflow-y-auto border border-slate-200 rounded-xl p-3 bg-slate-50 space-y-2">
              <div className="text-[11px] font-bold text-slate-700">Required Skills ({reqSkillIds.length} selected)</div>
              {categories.map((cat) => (
                <div key={cat.id}>
                  <div className="text-[11px] font-semibold text-indigo-700 mb-1">{cat.name}</div>
                  <div className="flex flex-wrap gap-1">
                    {cat.skills.map((s) => {
                      const active = reqSkillIds.includes(s.id);
                      return (
                        <button
                          type="button"
                          key={s.id}
                          onClick={() => toggleSkill(s.id)}
                          className={`px-2 py-0.5 rounded text-[11px] border flex items-center gap-1 ${
                            active ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          {active && <Check className="h-2.5 w-2.5" />}
                          {s.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold">
              Create Course
            </button>
          </form>

          {/* Courses list */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="font-bold text-base text-slate-900">Courses — Select One to Assign Trainer</h2>
            <div className="space-y-2.5 max-h-80 overflow-y-auto">
              {courses.map((c) => (
                <div
                  key={c.id}
                  onClick={() => setSelectedCourseId(c.id)}
                  className={`p-3.5 rounded-xl border cursor-pointer transition ${
                    selectedCourseId === c.id ? 'border-indigo-500 bg-indigo-50/70' : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono text-slate-500">{c.code}</span>
                    <span className="text-[11px] text-indigo-700 font-semibold">
                      {c.requiredSkills.length} required skills
                    </span>
                  </div>
                  <div className="font-semibold text-sm text-slate-900 mt-0.5">{c.title}</div>
                  <div className="text-[11px] text-slate-600 mt-1">
                    Assigned: {c.assignments.map((a) => `${a.trainer.user.fullName} (${a.matchScorePct}%)`).join(', ') || 'None yet'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Skill-Matched Trainer Recommendation Table */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-bold text-base text-slate-900">Skill-Based Trainer Recommendations</h2>
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <label className="flex items-center gap-1.5">
                <span>Min Exp (yrs):</span>
                <input
                  type="number"
                  min={0}
                  value={minExpFilter}
                  onChange={(e) => setMinExpFilter(Number(e.target.value))}
                  className="w-16 rounded border border-slate-300 px-2 py-1"
                />
              </label>
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={onlyAvailable} onChange={(e) => setOnlyAvailable(e.target.checked)} />
                <span>Available only</span>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {matchedTrainers.map((tr) => (
              <div key={tr.id} className="p-4 rounded-xl border border-slate-200 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-sm text-slate-900">{tr.user.fullName}</div>
                    <div className="text-xs text-slate-500">{tr.user.email} · {tr.experienceYears} yrs exp</div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                    {tr.matchScorePct}% Match ({tr.matchedSkillCount}/{tr.requiredSkillCount})
                  </span>
                </div>
                <div className="text-xs text-slate-700">{tr.specialization}</div>
                <div className="text-[11px] text-slate-500">
                  Workload: {tr.activeWorkload} / {tr.maxWorkload} courses · Skills: {tr.skills.map((s) => s.skill.name).join(', ')}
                </div>
                <button
                  onClick={() => handleAssignTrainer(tr.id)}
                  className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  <span>Assign Trainer to Selected Course</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </ManagementShell>
  );
}
