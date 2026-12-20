'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

export default function ApprovalsPage() {
  const qc = useQueryClient();
  const { data: approvals = [] } = useQuery({ queryKey: ['approvals'], queryFn: () => apiFetch('/approvals') });

  const decideMutation = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'APPROVED' | 'REJECTED' }) =>
      apiFetch(`/approvals/${id}/decide`, { method: 'POST', body: JSON.stringify({ decision }) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['approvals'] });
      qc.invalidateQueries({ queryKey: ['executions'] });
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Human Approvals</h1>
        <p className="text-sm text-slate-500">Review, approve, or reject paused agent actions.</p>
      </div>

      <div className="space-y-4">
        {approvals.map((app: any) => (
          <div key={app.id} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="font-semibold text-slate-900">{app.execution?.agent?.name || 'Agent Action'}</div>
              <div className="text-sm text-slate-600 mt-1">{app.reason}</div>
              <div className="text-xs text-slate-400 mt-1">Status: {app.status}</div>
            </div>
            {app.status === 'PENDING' && (
              <div className="flex gap-2">
                <button
                  onClick={() => decideMutation.mutate({ id: app.id, decision: 'APPROVED' })}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium rounded-lg"
                >
                  Approve
                </button>
                <button
                  onClick={() => decideMutation.mutate({ id: app.id, decision: 'REJECTED' })}
                  className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-medium rounded-lg"
                >
                  Reject
                </button>
              </div>
            )}
          </div>
        ))}
        {approvals.length === 0 && <p className="text-sm text-slate-500">No approvals in queue.</p>}
      </div>
    </div>
  );
}
