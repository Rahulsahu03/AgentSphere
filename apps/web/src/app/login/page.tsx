'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api';

const DEMO_ACCOUNTS = [
  { label: 'Organization Owner (NovaTech)', email: 'owner@novatech.io' },
  { label: 'AI Builder (NovaTech)', email: 'builder@novatech.io' },
  { label: 'Workflow Operator (NovaTech)', email: 'operator@novatech.io' },
  { label: 'Auditor (NovaTech)', email: 'auditor@novatech.io' },
  { label: 'Platform Admin', email: 'admin@agentsphere.io' },
  { label: 'Organization Owner (Vertex Digital)', email: 'owner@vertexdigital.io' },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('owner@novatech.io');
  const [password, setPassword] = useState('AgentSphere2026!');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      localStorage.setItem('agentsphere_token', data.accessToken);
      localStorage.setItem('agentsphere_session', JSON.stringify({ user: data.user, tenant: data.tenant }));
      router.push('/dashboard');
    } catch (err: any) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-8">
        <div className="mb-6">
          <div className="flex items-center gap-2 text-indigo-600 font-bold text-xl">
            <span className="w-3 h-3 rounded-full bg-indigo-600" />
            AgentSphere
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mt-2">Sign in to your workspace</h1>
          <p className="text-sm text-slate-500 mt-1">Multi-Tenant AI Agent & Workflow Automation</p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-lg transition-colors disabled:opacity-50"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="mt-6 pt-6 border-t border-slate-200">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
            Demo Accounts (Password: AgentSphere2026!)
          </p>
          <div className="grid grid-cols-1 gap-1.5">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => {
                  setEmail(acc.email);
                  setPassword('AgentSphere2026!');
                }}
                className="text-left text-xs px-3 py-1.5 rounded bg-slate-50 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 border border-slate-200 transition-colors"
              >
                <span className="font-medium">{acc.label}</span> — {acc.email}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
