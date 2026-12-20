'use client';

import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

export default function AuditPage() {
  const { data: logs = [], error } = useQuery({ queryKey: ['audit-logs'], queryFn: () => apiFetch('/audit-logs') });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Audit & Security Logs</h1>
        <p className="text-sm text-slate-500">Immutable record of authentication, agent changes, approvals, and security blocks.</p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm">
          {(error as Error).message}
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="p-4 font-medium">Action</th>
              <th className="p-4 font-medium">Resource</th>
              <th className="p-4 font-medium">User</th>
              <th className="p-4 font-medium">Timestamp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {logs.map((l: any) => (
              <tr key={l.id} className="hover:bg-slate-50">
                <td className="p-4 font-mono text-xs font-semibold text-indigo-700">{l.action}</td>
                <td className="p-4 text-slate-700">{l.resource}</td>
                <td className="p-4 text-slate-600">{l.user?.email || 'System'}</td>
                <td className="p-4 text-xs text-slate-500">{new Date(l.createdAt).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
