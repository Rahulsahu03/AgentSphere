'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

export default function ToolsPage() {
  const qc = useQueryClient();
  const { data: tools = [] } = useQuery({ queryKey: ['tools'], queryFn: () => apiFetch('/tools') });

  const toggleMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/tools/${id}/toggle`, { method: 'PATCH' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tools'] }),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Tool Registry</h1>
        <p className="text-sm text-slate-500">Manage tenant-scoped tools, JSON schemas, timeouts, and SSRF-protected endpoints.</p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="p-4 font-medium">Tool Name</th>
              <th className="p-4 font-medium">Description</th>
              <th className="p-4 font-medium">Approval</th>
              <th className="p-4 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {tools.map((t: any) => (
              <tr key={t.id} className="hover:bg-slate-50">
                <td className="p-4 font-mono text-xs font-semibold text-indigo-700">{t.name}</td>
                <td className="p-4 text-slate-600">{t.description}</td>
                <td className="p-4">{t.requiresApproval ? 'Required' : 'Auto'}</td>
                <td className="p-4">
                  <button
                    onClick={() => toggleMutation.mutate(t.id)}
                    className={`px-2.5 py-1 rounded text-xs font-medium ${t.isEnabled ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}
                  >
                    {t.isEnabled ? 'Enabled' : 'Disabled'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
