'use client';

import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

export default function BillingPage() {
  const { data } = useQuery({ queryKey: ['usage'], queryFn: () => apiFetch('/usage') });
  const quota = data?.quota;
  const sub = data?.subscription;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Usage & Billing Simulation</h1>
        <p className="text-sm text-slate-500">Simulated subscription plans, token quotas, and spending caps (no real payments).</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500 uppercase">Current Plan</div>
          <div className="text-xl font-bold text-indigo-600 mt-1">{sub?.plan || 'STARTER'}</div>
          <div className="text-sm text-slate-600 mt-1">${sub?.monthlyPriceUsd || 49}/month (Simulated)</div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500 uppercase">Token Quota</div>
          <div className="text-xl font-bold text-slate-900 mt-1">
            {(quota?.tokensUsed || 0).toLocaleString()} / {(quota?.monthlyTokenLimit || 0).toLocaleString()}
          </div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500 uppercase">Monthly Spend Cap</div>
          <div className="text-xl font-bold text-slate-900 mt-1">
            ${(quota?.spendUsedUsd || 0).toFixed(2)} / ${(quota?.monthlySpendCapUsd || 0).toFixed(2)}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="p-4 font-medium">Provider</th>
              <th className="p-4 font-medium">Model</th>
              <th className="p-4 font-medium">Tokens</th>
              <th className="p-4 font-medium">Cost (USD)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(data?.records || []).map((r: any) => (
              <tr key={r.id}>
                <td className="p-4 text-slate-700">{r.provider}</td>
                <td className="p-4 font-mono text-xs">{r.model}</td>
                <td className="p-4">{r.totalTokens}</td>
                <td className="p-4">${r.costUsd}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
