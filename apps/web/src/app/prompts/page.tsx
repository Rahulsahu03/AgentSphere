'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

export default function PromptsPage() {
  const qc = useQueryClient();
  const { data: prompts = [] } = useQuery({ queryKey: ['prompts'], queryFn: () => apiFetch('/prompts') });
  const [name, setName] = useState('');
  const [template, setTemplate] = useState('Analyze {{topic}} for {{company}}.');

  const createMutation = useMutation({
    mutationFn: (payload: any) => apiFetch('/prompts', { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['prompts'] });
      setName('');
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Prompt Studio</h1>
        <p className="text-sm text-slate-500">Manage versioned prompt templates, variables, and rollbacks.</p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          createMutation.mutate({ name, template, variables: ['topic', 'company'] });
        }}
        className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4"
      >
        <input
          required
          placeholder="Prompt Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
        />
        <textarea
          required
          rows={3}
          value={template}
          onChange={(e) => setTemplate(e.target.value)}
          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
        />
        <button type="submit" className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg">
          Save Prompt
        </button>
      </form>

      <div className="grid grid-cols-1 gap-4">
        {prompts.map((p: any) => (
          <div key={p.id} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex justify-between items-center">
              <h3 className="font-semibold text-slate-900">{p.name}</h3>
              <span className="text-xs bg-indigo-50 text-indigo-700 px-2 py-1 rounded">
                v{p.versions?.[0]?.version || 1} ({p.versions?.[0]?.status})
              </span>
            </div>
            <pre className="mt-3 p-3 bg-slate-50 rounded-lg text-xs text-slate-700 overflow-x-auto">
              {p.versions?.[0]?.template}
            </pre>
          </div>
        ))}
      </div>
    </div>
  );
}
