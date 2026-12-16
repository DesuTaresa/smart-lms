'use client';

import React, { useEffect, useState } from 'react';
import { ManagementShell } from '@/components/ManagementShell';
import { apiRequest } from '@/lib/api';

interface Category {
  id: string;
  name: string;
  skills: Array<{ id: string; name: string }>;
}

export default function SuperAdminSkillsPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [catName, setCatName] = useState('');
  const [selectedCatId, setSelectedCatId] = useState('');
  const [skillName, setSkillName] = useState('');
  const [message, setMessage] = useState('');

  const loadSkills = async () => {
    const list = await apiRequest<Category[]>('/skills/categories');
    setCategories(list);
    if (!selectedCatId && list.length > 0) setSelectedCatId(list[0].id);
  };

  useEffect(() => {
    loadSkills().catch(() => {});
  }, []);

  const addCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/skills/categories', { method: 'POST', body: JSON.stringify({ name: catName }) });
    setCatName('');
    setMessage('Skill category added.');
    await loadSkills();
  };

  const addSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/skills', { method: 'POST', body: JSON.stringify({ categoryId: selectedCatId, name: skillName }) });
    setSkillName('');
    setMessage('Technical skill added.');
    await loadSkills();
  };

  return (
    <ManagementShell allowedRoles={['SUPER_ADMIN']}>
      <div className="space-y-6">
        {message && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{message}</div>}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <form onSubmit={addCategory} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="font-bold text-sm text-slate-900">Add Skill Category</h2>
            <input
              type="text"
              required
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="e.g. AI & Data Engineering"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold">
              Add Category
            </button>
          </form>

          <form onSubmit={addSkill} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="font-bold text-sm text-slate-900">Add Technical Skill</h2>
            <select
              value={selectedCatId}
              onChange={(e) => setSelectedCatId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={skillName}
              onChange={(e) => setSkillName(e.target.value)}
              placeholder="e.g. Kubernetes"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button type="submit" className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold">
              Add Technical Skill
            </button>
          </form>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {categories.map((c) => (
            <div key={c.id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2.5">
              <h3 className="font-bold text-sm text-indigo-700">{c.name}</h3>
              <div className="flex flex-wrap gap-1.5">
                {c.skills.map((s) => (
                  <span key={s.id} className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 text-xs">
                    {s.name}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </ManagementShell>
  );
}
