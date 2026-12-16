'use client';

import React, { useEffect, useState } from 'react';
import { Download, Printer, ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { StudentShell } from '@/components/StudentShell';
import { useAuth } from '@/components/AuthProvider';
import { apiRequest } from '@/lib/api';

interface QrRecord {
  id: string;
  token: string;
  type: 'STUDENT_IDENTITY' | 'CERTIFICATE_VERIFICATION';
  payloadUrl: string;
  svg: string;
  certificate?: {
    certificateNumber: string;
    course: { title: string; code: string };
  } | null;
}

export default function StudentQrCodePage() {
  const { user, t } = useAuth();
  const [qrs, setQrs] = useState<QrRecord[]>([]);

  useEffect(() => {
    apiRequest<QrRecord[]>('/certificates/qr/my')
      .then(setQrs)
      .catch(() => {});
  }, []);

  const downloadSvg = (svg: string, fileName: string) => {
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <StudentShell>
      <div className="space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4 no-print">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{t.qrCode}</h2>
            <p className="text-xs text-slate-500 mt-1">
              Scan any QR code below to verify {user?.fullName} ({user?.studentProfile?.studentCode}) online.
            </p>
          </div>
          <button
            onClick={() => window.print()}
            className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-2"
          >
            <Printer className="h-4 w-4" />
            <span>{t.printQr}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {qrs.map((q) => (
            <div key={q.id} className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col items-center text-center space-y-4">
              <span className="px-3 py-1 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700">
                {q.type === 'CERTIFICATE_VERIFICATION' ? 'Official Certificate QR' : 'Official Student Identity QR'}
              </span>
              {q.certificate && (
                <div className="text-sm font-bold text-slate-900">
                  {q.certificate.course.title} ({q.certificate.certificateNumber})
                </div>
              )}

              <div
                className="p-3 rounded-xl border border-slate-200 bg-white"
                dangerouslySetInnerHTML={{ __html: q.svg }}
              />

              <div className="text-xs font-mono text-slate-500">{q.token}</div>

              <div className="flex flex-wrap gap-2 no-print">
                <button
                  onClick={() => downloadSvg(q.svg, `${q.token}.svg`)}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{t.downloadQr}</span>
                </button>
                <Link
                  href={`/verify/${q.token}`}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 flex items-center gap-1.5"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Open Verification</span>
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </StudentShell>
  );
}
