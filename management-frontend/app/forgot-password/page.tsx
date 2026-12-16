'use client';

import React, { useState } from 'react';
import Link from 'next/link';

export default function ManagementForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [devResetLink, setDevResetLink] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setDevResetLink('');
    setLoading(true);
    try {
      const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';
      const res = await fetch(`${API_URL}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'Request failed');
      setMessage(data.message);
      if (data.devResetLink) setDevResetLink(data.devResetLink);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-6 sm:p-8 space-y-5">
        <h1 className="text-xl font-bold text-slate-900">Management Password Recovery</h1>
        <p className="text-xs text-slate-500">Enter your `@trainer.dev`, `@admin.dev`, or `@superadmin.dev` email address.</p>
        {error && <div className="p-3 rounded-lg bg-red-50 text-red-700 text-xs">{error}</div>}
        {message && (
          <div className="p-3 rounded-lg bg-emerald-50 text-emerald-800 text-xs space-y-2">
            <div>{message}</div>
            {devResetLink && (
              <Link href={devResetLink.replace('http://localhost:3001', '')} className="text-indigo-700 underline break-all block">
                {devResetLink}
              </Link>
            )}
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button type="submit" disabled={loading} className="w-full py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-semibold">
            {loading ? 'Sending...' : 'Generate Reset Link'}
          </button>
        </form>
        <div className="text-center text-xs">
          <Link href="/login" className="text-indigo-600 hover:underline">
            Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
