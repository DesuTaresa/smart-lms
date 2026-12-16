'use client';

import React, { useState } from 'react';
import { StudentShell } from '@/components/StudentShell';
import { useAuth } from '@/components/AuthProvider';
import { apiRequest } from '@/lib/api';
import { LANGUAGE_LABELS, LangCode } from '@/lib/i18n';

export default function StudentProfilePage() {
  const { user, lang, setLanguage, refreshUser, t } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [cohortName, setCohortName] = useState(user?.studentProfile?.cohortName || '');
  const [bio, setBio] = useState(user?.studentProfile?.bio || '');
  const [profileMsg, setProfileMsg] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg('');
    await apiRequest('/users/me/profile', {
      method: 'PATCH',
      body: JSON.stringify({ fullName, phone, cohortName, bio })
    });
    await refreshUser();
    setProfileMsg('Profile saved.');
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg('');
    setPwErr('');
    try {
      await apiRequest('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword })
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwMsg('Password changed successfully.');
    } catch (err) {
      setPwErr(err instanceof Error ? err.message : 'Unable to update password');
    }
  };

  return (
    <StudentShell>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={saveProfile} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h2 className="text-lg font-bold text-slate-900">{t.profile}</h2>
          {profileMsg && <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-700 text-xs">{profileMsg}</div>}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">{t.fullName}</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t.phone}</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t.cohort}</label>
              <input
                type="text"
                value={cohortName}
                onChange={(e) => setCohortName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">{t.language}</label>
            <select
              value={lang}
              onChange={(e) => setLanguage(e.target.value as LangCode)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {(['EN', 'OM', 'AM'] as LangCode[]).map((c) => (
                <option key={c} value={c}>
                  {LANGUAGE_LABELS[c]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Bio</label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <button type="submit" className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold">
            {t.saveProfile}
          </button>
        </form>

        <form onSubmit={changePassword} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 h-fit">
          <h2 className="text-lg font-bold text-slate-900">{t.changePassword}</h2>
          {pwErr && <div className="p-2.5 rounded-lg bg-red-50 text-red-700 text-xs">{pwErr}</div>}
          {pwMsg && <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-700 text-xs">{pwMsg}</div>}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">{t.currentPassword}</label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">{t.newPassword}</label>
            <input
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">{t.confirmPassword}</label>
            <input
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <button type="submit" className="px-5 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold">
            {t.changePassword}
          </button>
        </form>
      </div>
    </StudentShell>
  );
}
