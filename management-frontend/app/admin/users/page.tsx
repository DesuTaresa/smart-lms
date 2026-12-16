'use client';

import React, { useEffect, useState } from 'react';
import { Edit3 } from 'lucide-react';
import { ManagementShell } from '@/components/ManagementShell';
import { apiRequest } from '@/lib/api';

interface StudentRow {
  id: string;
  studentCode: string;
  user: { id: string; fullName: string; email: string; isActive: boolean };
  enrollments: Array<{ overallProgressPct: number; course: { code: string } }>;
}

interface TrainerRow {
  id: string;
  experienceYears: number;
  specialization: string;
  isAvailable: boolean;
  user: { id: string; fullName: string; email: string; isActive: boolean };
  skills: Array<{ skill: { name: string } }>;
}

export default function AdminUsersPage() {
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [trainers, setTrainers] = useState<TrainerRow[]>([]);
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadAll = async () => {
    const [st, tr] = await Promise.all([
      apiRequest<StudentRow[]>(`/users/students?search=${encodeURIComponent(search)}`),
      apiRequest<TrainerRow[]>(`/skills/trainers/match?search=${encodeURIComponent(search)}`)
    ]);
    setStudents(st);
    setTrainers(tr);
  };

  useEffect(() => {
    loadAll().catch(() => {});
  }, []);

  const toggleStatus = async (userId: string, isActive: boolean) => {
    await apiRequest(`/users/${userId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !isActive })
    });
    await loadAll();
  };

  const correctStudentName = async (student: StudentRow) => {
    const nextName = window.prompt(`Correct registered full name for ${student.studentCode}:`, student.user.fullName);
    if (!nextName || nextName.trim() === student.user.fullName) return;
    const reason = window.prompt('Enter official audit reason for this name correction:');
    if (!reason || reason.trim().length < 3) return;

    setError('');
    setMessage('');
    try {
      await apiRequest(`/users/students/${student.id}/name`, {
        method: 'PATCH',
        body: JSON.stringify({ fullName: nextName.trim(), reason: reason.trim() })
      });
      setMessage(`Updated registered name for ${student.studentCode} to "${nextName.trim()}".`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to correct student name');
    }
  };

  return (
    <ManagementShell allowedRoles={['ADMIN', 'SUPER_ADMIN']}>
      <div className="space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap gap-3 items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">Student &amp; Trainer Account Management</h2>
          <div className="flex gap-2">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, or code..."
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
            <button onClick={loadAll} className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold">
              Search
            </button>
          </div>
        </div>

        {message && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{message}</div>}
        {error && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}

        {/* Students */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <h3 className="font-bold text-sm text-slate-900">Registered Students ({students.length})</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3">Code</th>
                  <th className="py-2 pr-3">Registered Name</th>
                  <th className="py-2 pr-3">Email</th>
                  <th className="py-2 pr-3">Progress</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {students.map((s) => (
                  <tr key={s.id} className="border-b border-slate-100">
                    <td className="py-2.5 pr-3 font-mono">{s.studentCode}</td>
                    <td className="py-2.5 pr-3 font-semibold">{s.user.fullName}</td>
                    <td className="py-2.5 pr-3">{s.user.email}</td>
                    <td className="py-2.5 pr-3">
                      {s.enrollments.map((e) => `${e.course.code}: ${e.overallProgressPct}%`).join(', ') || '—'}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className={`px-2 py-0.5 rounded-full ${s.user.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'}`}>
                        {s.user.isActive ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td className="py-2.5 flex flex-wrap gap-1.5">
                      <button
                        onClick={() => correctStudentName(s)}
                        className="px-2.5 py-1 rounded border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 flex items-center gap-1"
                      >
                        <Edit3 className="h-3 w-3" /> Correct Name
                      </button>
                      <button
                        onClick={() => toggleStatus(s.user.id, s.user.isActive)}
                        className="px-2.5 py-1 rounded border border-slate-300 hover:bg-slate-50"
                      >
                        {s.user.isActive ? 'Disable' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Trainers */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <h3 className="font-bold text-sm text-slate-900">Registered Trainers ({trainers.length})</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Email</th>
                  <th className="py-2 pr-3">Experience</th>
                  <th className="py-2 pr-3">Skills</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody>
                {trainers.map((tr) => (
                  <tr key={tr.id} className="border-b border-slate-100">
                    <td className="py-2.5 pr-3 font-semibold">{tr.user.fullName}</td>
                    <td className="py-2.5 pr-3">{tr.user.email}</td>
                    <td className="py-2.5 pr-3">{tr.experienceYears} yrs</td>
                    <td className="py-2.5 pr-3 max-w-xs truncate">{tr.skills.map((s) => s.skill.name).join(', ')}</td>
                    <td className="py-2.5 pr-3">
                      <span className={`px-2 py-0.5 rounded-full ${tr.user.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'}`}>
                        {tr.user.isActive ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td className="py-2.5">
                      <button
                        onClick={() => toggleStatus(tr.user.id, tr.user.isActive)}
                        className="px-2.5 py-1 rounded border border-slate-300 hover:bg-slate-50"
                      >
                        {tr.user.isActive ? 'Disable' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </ManagementShell>
  );
}
