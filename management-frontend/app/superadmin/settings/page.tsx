'use client';

import React, { useEffect, useState } from 'react';
import { ManagementShell } from '@/components/ManagementShell';
import { apiRequest } from '@/lib/api';

interface TemplateItem {
  id: string;
  name: string;
  headerTitle: string;
  subtitle: string;
  signerName: string;
  signerTitle: string;
  accentColor: string;
  footerText: string;
}

export default function SuperAdminSettingsPage() {
  const [template, setTemplate] = useState<TemplateItem | null>(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    apiRequest<TemplateItem[]>('/analytics/templates')
      .then((list) => {
        if (list.length > 0) setTemplate(list[0]);
      })
      .catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!template) return;
    await apiRequest(`/analytics/templates/${template.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        headerTitle: template.headerTitle,
        subtitle: template.subtitle,
        signerName: template.signerName,
        signerTitle: template.signerTitle,
        accentColor: template.accentColor,
        footerText: template.footerText
      })
    });
    setMessage('Certificate template saved.');
  };

  return (
    <ManagementShell allowedRoles={['SUPER_ADMIN']}>
      {template && (
        <form onSubmit={handleSave} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 max-w-2xl">
          <h2 className="text-lg font-bold text-slate-900">Official Certificate Template Configuration</h2>
          {message && <div className="p-3 rounded-lg bg-emerald-50 text-emerald-800 text-xs">{message}</div>}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Header Title</label>
            <input
              type="text"
              value={template.headerTitle}
              onChange={(e) => setTemplate({ ...template, headerTitle: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Subtitle</label>
            <input
              type="text"
              value={template.subtitle}
              onChange={(e) => setTemplate({ ...template, subtitle: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Authorized Signer Name</label>
              <input
                type="text"
                value={template.signerName}
                onChange={(e) => setTemplate({ ...template, signerName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Signer Title</label>
              <input
                type="text"
                value={template.signerTitle}
                onChange={(e) => setTemplate({ ...template, signerTitle: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Accent Hex Color</label>
            <input
              type="text"
              value={template.accentColor}
              onChange={(e) => setTemplate({ ...template, accentColor: e.target.value })}
              className="w-36 rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
            />
          </div>
          <button type="submit" className="px-5 py-2.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold">
            Save Certificate Template
          </button>
        </form>
      )}
    </ManagementShell>
  );
}
