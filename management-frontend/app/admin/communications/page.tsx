'use client';

import React, { useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import { ManagementShell } from '@/components/ManagementShell';
import { apiRequest } from '@/lib/api';

interface SettingItem {
  id: string;
  key: string;
  value: Record<string, unknown>;
}

export default function AdminCommunicationsPage() {
  const [targetRole, setTargetRole] = useState<'ALL' | 'STUDENT' | 'TRAINER'>('STUDENT');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [defaultLanguage, setDefaultLanguage] = useState('EN');

  useEffect(() => {
    apiRequest<SettingItem[]>('/analytics/settings')
      .then((list) => {
        const cfg = list.find((s) => s.key === 'platform_config');
        if (cfg && typeof cfg.value.defaultLanguage === 'string') {
          setDefaultLanguage(cfg.value.defaultLanguage);
        }
      })
      .catch(() => {});
  }, []);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiRequest<{ sentCount: number }>('/analytics/notifications/send', {
      method: 'POST',
      body: JSON.stringify({ targetRole, title, message, type: 'ANNOUNCEMENT' })
    });
    setTitle('');
    setMessage('');
    setStatusMsg(`Notification delivered to ${res.sentCount} users.`);
  };

  const handleSaveLangSetting = async () => {
    await apiRequest('/analytics/settings', {
      method: 'PUT',
      body: JSON.stringify({
        key: 'platform_config',
        value: {
          platformName: 'SmartLMS',
          defaultLanguage,
          supportedLanguages: ['EN', 'OM', 'AM'],
          requireAdminCertificateApproval: true
        }
      })
    });
    setStatusMsg('Platform language configuration saved.');
  };

  return (
    <ManagementShell allowedRoles={['ADMIN', 'SUPER_ADMIN']}>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleSend} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Send Notification / Announcement</h2>
          {statusMsg && <div className="p-3 rounded-lg bg-emerald-50 text-emerald-800 text-xs">{statusMsg}</div>}
          <select
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value as 'ALL' | 'STUDENT' | 'TRAINER')}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold"
          >
            <option value="STUDENT">All Students</option>
            <option value="TRAINER">All Trainers</option>
            <option value="ALL">All Platform Users</option>
          </select>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Notification Title"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <textarea
            rows={4}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Notification body..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold flex items-center gap-1.5">
            <Send className="h-3.5 w-3.5" />
            <span>Send Notification</span>
          </button>
        </form>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 h-fit">
          <h2 className="text-lg font-bold text-slate-900">Website Language Settings</h2>
          <p className="text-xs text-slate-500">Default platform locale for English, Afaan Oromoo, and Amharic.</p>
          <select
            value={defaultLanguage}
            onChange={(e) => setDefaultLanguage(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="EN">English (EN)</option>
            <option value="OM">Afaan Oromoo (OM)</option>
            <option value="AM">Amharic (AM)</option>
          </select>
          <button onClick={handleSaveLangSetting} className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold">
            Save Platform Language Setting
          </button>
        </div>
      </div>
    </ManagementShell>
  );
}
