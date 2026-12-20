'use client';

import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';
import { Bot, Activity, CheckSquare, Coins } from 'lucide-react';

export default function DashboardPage() {
  const { data: agents = [] } = useQuery({ queryKey: ['agents'], queryFn: () => apiFetch('/agents') });
  const { data: executions = [] } = useQuery({ queryKey: ['executions'], queryFn: () => apiFetch('/executions') });
  const { data: approvals = [] } = useQuery({ queryKey: ['approvals'], queryFn: () => apiFetch('/approvals') });
  const { data: usage } = useQuery({ queryKey: ['usage'], queryFn: () => apiFetch('/usage') });
  const { data: providers = [] } = useQuery({ queryKey: ['providers'], queryFn: () => apiFetch('/providers') });

  const pendingApprovals = approvals.filter((a: any) => a.status === 'PENDING').length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Platform Overview</h1>
        <p className="text-sm text-slate-500">Real-time multi-tenant AI operations, usage, and provider health.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-sm">
            <span>Active Agents</span>
            <Bot className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">{agents.length}</div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-sm">
            <span>Total Executions</span>
            <Activity className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">{executions.length}</div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-sm">
            <span>Pending Approvals</span>
            <CheckSquare className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">{pendingApprovals}</div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-sm">
            <span>Tokens Used</span>
            <Coins className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">
            {(usage?.quota?.tokensUsed || 0).toLocaleString()}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Model Provider Health</h2>
          <div className="space-y-3">
            {providers.map((p: any) => (
              <div key={p.id} className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-100">
                <div>
                  <div className="font-medium text-sm text-slate-900">{p.displayName}</div>
                  <div className="text-xs text-slate-500">{p.name}</div>
                </div>
                <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${p.isHealthy ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
                  {p.isHealthy ? 'Healthy' : 'Degraded'}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Recent Executions</h2>
          <div className="space-y-3">
            {executions.slice(0, 5).map((ex: any) => (
              <div key={ex.id} className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-100">
                <div className="min-w-0">
                  <div className="font-medium text-sm text-slate-900 truncate">{ex.agent?.name || 'Workflow'}</div>
                  <div className="text-xs text-slate-500 truncate">{ex.correlationId}</div>
                </div>
                <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-indigo-100 text-indigo-800">
                  {ex.status}
                </span>
              </div>
            ))}
            {executions.length === 0 && <p className="text-sm text-slate-500">No executions yet.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
