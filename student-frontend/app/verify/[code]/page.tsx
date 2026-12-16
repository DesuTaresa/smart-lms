'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { CheckCircle2, XCircle, ShieldCheck } from 'lucide-react';

interface VerifyResult {
  verified: boolean;
  type: 'CERTIFICATE_VERIFICATION' | 'STUDENT_IDENTITY';
  status: string;
  certificateNumber?: string;
  studentName?: string;
  studentCode?: string;
  cohortName?: string;
  courseTitle?: string;
  courseCode?: string;
  durationHours?: number;
  issuedAt?: string;
  revokedReason?: string | null;
  message?: string;
}

export default function VerifyCodePage() {
  const params = useParams<{ code: string }>();
  const code = decodeURIComponent(params.code || '');
  const [data, setData] = useState<VerifyResult | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';
    fetch(`${API_URL}/verify/${encodeURIComponent(code)}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error?.message || 'Verification record not found');
        setData(json.data);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Verification failed'))
      .finally(() => setLoading(false));
  }, [code]);

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-white rounded-2xl shadow-xl p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-2.5 text-slate-900">
          <ShieldCheck className="h-6 w-6 text-blue-600" />
          <h1 className="text-lg font-bold">SmartLMS Official Verification</h1>
        </div>

        {loading && <div className="text-sm text-slate-500">Checking registry for {code}...</div>}

        {!loading && error && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 flex items-start gap-3">
            <XCircle className="h-6 w-6 text-red-600 shrink-0" />
            <div>
              <div className="font-bold text-sm">Invalid or Unknown Credential</div>
              <div className="text-xs mt-1">{error}</div>
            </div>
          </div>
        )}

        {!loading && data && (
          <div
            className={`p-5 rounded-xl border space-y-3 ${
              data.verified ? 'bg-emerald-50 border-emerald-200' : 'bg-red-50 border-red-200'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {data.verified ? (
                <CheckCircle2 className="h-6 w-6 text-emerald-600" />
              ) : (
                <XCircle className="h-6 w-6 text-red-600" />
              )}
              <div>
                <div className="font-bold text-base text-slate-900">
                  {data.verified ? 'Officially Verified' : `Verification Failed (${data.status})`}
                </div>
                <div className="text-xs text-slate-600">Type: {data.type.replace('_', ' ')}</div>
              </div>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs">
              {data.studentName && (
                <div>
                  <dt className="text-slate-500">Student Name</dt>
                  <dd className="font-semibold text-slate-900">{data.studentName}</dd>
                </div>
              )}
              {data.studentCode && (
                <div>
                  <dt className="text-slate-500">Student ID</dt>
                  <dd className="font-semibold text-slate-900 font-mono">{data.studentCode}</dd>
                </div>
              )}
              {data.courseTitle && (
                <div className="sm:col-span-2">
                  <dt className="text-slate-500">Course / Training Program</dt>
                  <dd className="font-semibold text-slate-900">
                    {data.courseTitle} ({data.courseCode})
                  </dd>
                </div>
              )}
              {data.certificateNumber && (
                <div>
                  <dt className="text-slate-500">Certificate ID</dt>
                  <dd className="font-semibold text-slate-900 font-mono">{data.certificateNumber}</dd>
                </div>
              )}
              {data.issuedAt && (
                <div>
                  <dt className="text-slate-500">Issue Date</dt>
                  <dd className="font-semibold text-slate-900">{new Date(data.issuedAt).toISOString().split('T')[0]}</dd>
                </div>
              )}
              {data.revokedReason && (
                <div className="sm:col-span-2 text-red-700">
                  <dt className="font-semibold">Revocation Reason</dt>
                  <dd>{data.revokedReason}</dd>
                </div>
              )}
            </dl>
          </div>
        )}

        <div className="flex justify-between text-xs pt-2">
          <Link href="/verify" className="text-blue-600 hover:underline">
            Verify Another Code
          </Link>
          <Link href="/" className="text-slate-600 hover:underline">
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
