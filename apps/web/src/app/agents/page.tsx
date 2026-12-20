'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

export default function AgentsPage() {
  const qc = useQueryClient();
  const { data: agents = [], isLoading } = useQuery({ queryKey: ['agents'], queryFn: () => apiFetch('/agents') });
  const [name, setName] = useState('');
  const [systemInstructions, setSystemInstructions] = useState('You are a helpful enterprise AI assistant.');
  const [maxSteps, setMaxSteps] = useState(5);
  const [requiresApproval, setRequiresApproval] = useState(false);

  const createMutation = useMutation({
    mutationFn: (payload: any) => apiFetch('/agents', { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['agents'] });
      setName('');
    },
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({ name, systemInstructions, maxSteps, requiresApproval, provider: 'mock', model: 'mock-gpt-4o' });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Agent Builder</h1>
        <p className="text-sm text-slate-500">Configure bounded AI agents, instructions, step limits, and approval policies.</p>
      </div>

      <form onSubmit={handleCreate} className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <h2 className="text-base font-semibold text-slate-900">Create New Agent</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input
            required
            placeholder="Agent Name (e.g. Compliance Reviewer)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <input
            type="number"
            min={1}
            max={20}
            value={maxSteps}
            onChange={(e) => setMaxSteps(Number(e.target.value))}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            placeholder="Max Steps"
          />
        </div>
        <textarea
          required
          rows={3}
          value={systemInstructions}
          onChange={(e) => setSystemInstructions(e.target.value)}
          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          placeholder="System Instructions"
        />
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={requiresApproval} onChange={(e) => setRequiresApproval(e.target.checked)} />
          Require Human Approval before completion
        </label>
        <button
          type="submit"
          disabled={createMutation.isPending}
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg"
        >
          {createMutation.isPending ? 'Creating...' : 'Create Agent'}
        </button>
      </form>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="p-4 font-medium">Name</th>
              <th className="p-4 font-medium">Model</th>
              <th className="p-4 font-medium">Max Steps</th>
              <th className="p-4 font-medium">Approval</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr><td colSpan={4} className="p-4 text-slate-500">Loading agents...</td></tr>
            ) : agents.map((a: any) => {
              const v = a.versions?.[0];
              return (
                <tr key={a.id} className="hover:bg-slate-50">
                  <td className="p-4 font-medium text-slate-900">{a.name}</td>
                  <td className="p-4 text-slate-600">{v?.model || 'mock-gpt-4o'}</td>
                  <td className="p-4 text-slate-600">{v?.maxSteps || 5}</td>
                  <td className="p-4">
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${v?.requiresApproval ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'}`}>
                      {v?.requiresApproval ? 'Required' : 'Auto'}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
