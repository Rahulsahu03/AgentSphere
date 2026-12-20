'use client';

import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

export default function WorkflowsPage() {
  const { data: workflows = [] } = useQuery({ queryKey: ['workflows'], queryFn: () => apiFetch('/workflows') });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Workflow Builder</h1>
        <p className="text-sm text-slate-500">Structured multi-step AI, retrieval, tool, and human approval pipelines.</p>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {workflows.map((wf: any) => (
          <div key={wf.id} className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-semibold text-slate-900">{wf.name}</h3>
                <p className="text-xs text-slate-500">{wf.description}</p>
              </div>
              <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 text-xs font-medium rounded-full">
                v{wf.versions?.[0]?.version || 1} Published
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {(wf.versions?.[0]?.steps || []).map((s: any, idx: number) => (
                <div key={s.id} className="flex items-center gap-2">
                  <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                    <div className="font-semibold text-indigo-600">{s.stepType}</div>
                    <div className="text-slate-700">{s.name}</div>
                  </div>
                  {idx < (wf.versions?.[0]?.steps?.length || 0) - 1 && <span className="text-slate-400">→</span>}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
