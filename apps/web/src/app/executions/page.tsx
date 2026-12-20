'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

export default function ExecutionsPage() {
  const qc = useQueryClient();
  const { data: executions = [] } = useQuery({ queryKey: ['executions'], queryFn: () => apiFetch('/executions') });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/executions/${id}/cancel`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['executions'] }),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Execution Traces</h1>
        <p className="text-sm text-slate-500">Step-by-step execution timeline, correlation IDs, and token metrics.</p>
      </div>

      <div className="space-y-4">
        {executions.map((ex: any) => (
          <div key={ex.id} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <span className="font-semibold text-slate-900">{ex.agent?.name || 'Execution'}</span>
                <span className="ml-3 text-xs font-mono text-slate-500">{ex.correlationId}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-indigo-100 text-indigo-800">{ex.status}</span>
                {['PENDING', 'RUNNING', 'AWAITING_APPROVAL'].includes(ex.status) && (
                  <button
                    onClick={() => cancelMutation.mutate(ex.id)}
                    className="px-2.5 py-1 rounded text-xs font-medium bg-red-50 text-red-700 hover:bg-red-100"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
            <div className="text-xs text-slate-500 mb-3">
              Tokens: {ex.totalTokens} | Cost: ${ex.estimatedCost} | Duration: {ex.durationMs || 0}ms
            </div>
            <div className="space-y-2">
              {(ex.steps || []).map((st: any) => (
                <div key={st.id} className="p-2.5 bg-slate-50 rounded border border-slate-100 text-xs flex justify-between">
                  <span>Step {st.stepNumber}: <strong>{st.stepType}</strong></span>
                  <span className="text-slate-500">{st.status} ({st.durationMs}ms)</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
