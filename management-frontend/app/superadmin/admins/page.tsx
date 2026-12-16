'use client';

import React, { useEffect, useState } from 'react';
import { UserPlus } from 'lucide-react';
import { ManagementShell } from '@/components/ManagementShell';
import { apiRequest } from '@/lib/api';

interface PermissionItem {
  id: string;
  code: string;
  name: string;
  category: string;
}

interface AdminItem {
  id: string;
  department: string;
  user: { id: string; fullName: string; email: string; isActive: boolean };
  permissions: Array<{ permission: { code: string; name: string } }>;
}

export default function SuperAdminAdminsPage() {
  const [admins, setAdmins] = useState<AdminItem[]>([]);
  const [permissions, setPermissions] = useState<PermissionItem[]>([]);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [department, setDepartment] = useState('Academic Operations');
  const [selectedPerms, setSelectedPerms] = useState<string[]>([
    'MANAGE_STUDENTS',
    'MANAGE_TRAINERS',
    'ASSIGN_TRAINERS',
    'REVIEW_CERTIFICATES',
    'GENERATE_QR'
  ]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadData = async () => {
    const [adms, perms] = await Promise.all([
      apiRequest<AdminItem[]>('/users/admins'),
      apiRequest<PermissionItem[]>('/users/permissions')
    ]);
    setAdmins(adms);
    setPermissions(perms);
  };

  useEffect(() => {
    loadData().catch(() => {});
  }, []);

  const toggleCreatePerm = (code: string) => {
    setSelectedPerms((prev) => (prev.includes(code) ? prev.filter((x) => x !== code) : [...prev, code]));
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      await apiRequest('/users/admins', {
        method: 'POST',
        body: JSON.stringify({ fullName, email, password, department, permissionCodes: selectedPerms })
      });
      setFullName('');
      setEmail('');
      setPassword('');
      setMessage('Admin account created securely with assigned permissions.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create admin');
    }
  };

  const toggleAdminPermission = async (admin: AdminItem, permCode: string) => {
    const current = new Set(admin.permissions.map((p) => p.permission.code));
    if (current.has(permCode)) current.delete(permCode);
    else current.add(permCode);

    await apiRequest(`/users/admins/${admin.id}/permissions`, {
      method: 'PUT',
      body: JSON.stringify({ permissionCodes: Array.from(current) })
    });
    setMessage(`Updated permissions for ${admin.user.fullName}.`);
    await loadData();
  };

  return (
    <ManagementShell allowedRoles={['SUPER_ADMIN']}>
      <div className="space-y-6">
        {message && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{message}</div>}
        {error && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}

        <form onSubmit={handleCreateAdmin} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <h2 className="font-bold text-base text-slate-900 flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-indigo-600" /> Provision Authorized Admin Account
          </h2>
          <p className="text-xs text-slate-500">Admins cannot self-register. Email must follow namefathername@admin.dev.</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Admin Full Name"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="namefathername@admin.dev"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (min 8 chars)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="Department"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {permissions
              .filter((p) => p.code !== 'MANAGE_ADMINS')
              .map((p) => {
                const active = selectedPerms.includes(p.code);
                return (
                  <button
                    type="button"
                    key={p.id}
                    onClick={() => toggleCreatePerm(p.code)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] border ${
                      active ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-50 text-slate-700 border-slate-300'
                    }`}
                  >
                    {p.name}
                  </button>
                );
              })}
          </div>

          <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold">
            Create Admin Account
          </button>
        </form>

        <div className="space-y-4">
          {admins.map((adm) => {
            const granted = new Set(adm.permissions.map((p) => p.permission.code));
            return (
              <div key={adm.id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-sm text-slate-900">{adm.user.fullName}</div>
                    <div className="text-xs text-slate-500">
                      {adm.user.email} · {adm.department}
                    </div>
                  </div>
                </div>
                <div className="text-[11px] font-bold text-slate-600">Granted Permissions (Click to Toggle):</div>
                <div className="flex flex-wrap gap-1.5">
                  {permissions
                    .filter((p) => p.code !== 'MANAGE_ADMINS')
                    .map((p) => {
                      const has = granted.has(p.code);
                      return (
                        <button
                          key={p.id}
                          onClick={() => toggleAdminPermission(adm, p.code)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] border transition ${
                            has ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-slate-600 border-slate-300'
                          }`}
                        >
                          {p.name}
                        </button>
                      );
                    })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </ManagementShell>
  );
}
