'use client';

import React, { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { ManagementShell } from '@/components/ManagementShell';
import { useAuth } from '@/components/AuthProvider';
import { apiRequest } from '@/lib/api';

interface SkillCategory {
  id: string;
  name: string;
  skills: Array<{ id: string; name: string }>;
}

export default function TrainerProfilePage() {
  const { user, refreshUser } = useAuth();
  const [categories, setCategories] = useState<SkillCategory[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [specialization, setSpecialization] = useState(user?.trainerProfile?.specialization || '');
  const [experienceYears, setExperienceYears] = useState(user?.trainerProfile?.experienceYears || 1);
  const [bio, setBio] = useState(user?.trainerProfile?.bio || '');
  const [isAvailable, setIsAvailable] = useState(user?.trainerProfile?.isAvailable ?? true);
  const [message, setMessage] = useState('');

  useEffect(() => {
    apiRequest<SkillCategory[]>('/skills/categories').then(setCategories).catch(() => {});
    if (user?.trainerProfile?.skills) {
      setSelectedIds(user.trainerProfile.skills.map((s) => s.skillId));
    }
  }, [user]);

  const toggle = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    await apiRequest('/users/me/profile', {
      method: 'PATCH',
      body: JSON.stringify({ specialization, experienceYears, bio, isAvailable })
    });
    if (selectedIds.length > 0) {
      await apiRequest('/skills/trainer/me', {
        method: 'PUT',
        body: JSON.stringify({
          skills: selectedIds.map((skillId) => ({ skillId, proficiencyLevel: 'ADVANCED', yearsUsed: experienceYears }))
        })
      });
    }
    await refreshUser();
    setMessage('Trainer profile and technical skills updated.');
  };

  return (
    <ManagementShell allowedRoles={['TRAINER']}>
      <form onSubmit={handleSave} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 max-w-4xl">
        <h2 className="text-lg font-bold text-slate-900">Trainer Profile &amp; Registered Technical Skills</h2>
        {message && <div className="p-3 rounded-lg bg-emerald-50 text-emerald-800 text-xs">{message}</div>}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Specialization</label>
            <input
              type="text"
              value={specialization}
              onChange={(e) => setSpecialization(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Years of Experience</label>
            <input
              type="number"
              min={0}
              value={experienceYears}
              onChange={(e) => setExperienceYears(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
          <input type="checkbox" checked={isAvailable} onChange={(e) => setIsAvailable(e.target.checked)} />
          <span>Available for new Admin course assignments</span>
        </label>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Professional Description</label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="space-y-3 border border-slate-200 rounded-xl p-4 bg-slate-50">
          <div className="text-xs font-bold text-slate-800">Technical Skills ({selectedIds.length} selected)</div>
          {categories.map((cat) => (
            <div key={cat.id} className="space-y-1.5">
              <div className="text-xs font-semibold text-indigo-700">{cat.name}</div>
              <div className="flex flex-wrap gap-1.5">
                {cat.skills.map((s) => {
                  const active = selectedIds.includes(s.id);
                  return (
                    <button
                      type="button"
                      key={s.id}
                      onClick={() => toggle(s.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs border flex items-center gap-1 ${
                        active ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      {active && <Check className="h-3 w-3" />}
                      <span>{s.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <button type="submit" className="px-5 py-2.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold">
          Save Skills &amp; Profile
        </button>
      </form>
    </ManagementShell>
  );
}
