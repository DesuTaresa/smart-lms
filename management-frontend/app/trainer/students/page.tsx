'use client';

import React, { useEffect, useState } from 'react';
import { ManagementShell } from '@/components/ManagementShell';
import { apiRequest } from '@/lib/api';

interface StudentRow {
  id: string;
  studentCode: string;
  cohortName?: string;
  user: { fullName: string; email: string; isActive: boolean };
  enrollments: Array<{ overallProgressPct: number; course: { code: string; title: string } }>;
}

export default function TrainerStudentsPage() {
  const [students, setStudents] = useState<StudentRow[]>([]);

  useEffect(() => {
    apiRequest<StudentRow[]>('/users/students').then(setStudents).catch(() => {});
  }, []);

  return (
    <ManagementShell allowedRoles={['TRAINER']}>
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <h2 className="text-lg font-bold text-slate-900">Assigned Students</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-4">Student ID</th>
                <th className="py-2 pr-4">Full Name</th>
                <th className="py-2 pr-4">Email</th>
                <th className="py-2 pr-4">Courses &amp; Progress</th>
              </tr>
            </thead>
            <tbody>
              {students.map((s) => (
                <tr key={s.id} className="border-b border-slate-100">
                  <td className="py-3 pr-4 font-mono">{s.studentCode}</td>
                  <td className="py-3 pr-4 font-semibold text-slate-900">{s.user.fullName}</td>
                  <td className="py-3 pr-4 text-slate-600">{s.user.email}</td>
                  <td className="py-3 pr-4">
                    {s.enrollments.map((e, i) => (
                      <div key={i}>
                        {e.course.code}: <strong>{e.overallProgressPct}%</strong>
                      </div>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </ManagementShell>
  );
}
