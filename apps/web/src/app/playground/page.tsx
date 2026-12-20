'use client';

import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

export default function PlaygroundPage() {
  const { data: agents = [] } = useQuery({ queryKey: ['agents'], queryFn: () => apiFetch('/agents') });
  const [agentId, setAgentId] = useState('');
  const [input, setInput] = useState('');
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');

  const runMutation = useMutation({
    mutationFn: (payload: any) => apiFetch('/executions', { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: (data) => {
      setError('');
      setResult(data);
    },
    onError: (err: any) => setError(err.message),
  });

  const handleRun = (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = agentId || agents[0]?.id;
    if (!targetId) return;
    runMutation.mutate({ agentId: targetId, input });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">AI Playground</h1>
        <p className="text-sm text-slate-500">Test agents with real orchestration, knowledge retrieval, and safety guardrails.</p>
      </div>

      <form onSubmit={handleRun} className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Select Agent</label>
          <select
            value={agentId || agents[0]?.id || ''}
            onChange={(e) => setAgentId(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
          >
            {agents.map((a: any) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">User Prompt</label>
          <textarea
            required
            rows={3}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask the agent something..."
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={runMutation.isPending}
          className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg"
        >
          {runMutation.isPending ? 'Executing...' : 'Run Agent'}
        </button>
      </form>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>
      )}

      {result && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-900">Execution Result</span>
            <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-indigo-100 text-indigo-800">
              {result.status}
            </span>
          </div>
          <div className="p-4 bg-slate-50 rounded-lg text-sm text-slate-800">
            {result.output?.response || 'Awaiting human approval...'}
          </div>
          <div className="flex gap-6 text-xs text-slate-500">
            <span>Tokens: {result.totalTokens}</span>
            <span>Cost: ${result.estimatedCost}</span>
            <span>Duration: {result.durationMs}ms</span>
          </div>
        </div>
      )}
    </div>
  );
}
