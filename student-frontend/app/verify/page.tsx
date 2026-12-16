'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShieldCheck, Search } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';

export default function VerifyIndexPage() {
  const { t } = useAuth();
  const [code, setCode] = useState('');
  const router = useRouter();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    router.push(`/verify/${encodeURIComponent(code.trim())}`);
  };

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">{t.verify}</h1>
            <p className="text-xs text-slate-500">SmartLMS Public Credential &amp; QR Verification Registry</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="text"
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder={t.verifyPlaceholder}
            className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm font-mono focus:border-blue-500 focus:outline-none"
          />
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center justify-center gap-2"
          >
            <Search className="h-4 w-4" />
            <span>{t.verifyButton}</span>
          </button>
        </form>

        <div className="text-center text-xs text-slate-500">
          <Link href="/" className="text-blue-600 hover:underline">
            Return Home
          </Link>
        </div>
      </div>
    </div>
  );
}
