'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

export default function KnowledgePage() {
  const { data: sources = [] } = useQuery({ queryKey: ['knowledge-sources'], queryFn: () => apiFetch('/knowledge/sources') });
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<any[]>([]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const data = await apiFetch(`/knowledge/search?q=${encodeURIComponent(query)}`);
    setResults(data);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Knowledge Base</h1>
        <p className="text-sm text-slate-500">Tenant-isolated document ingestion, chunking, and semantic retrieval.</p>
      </div>

      <form onSubmit={handleSearch} className="flex gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search tenant knowledge..."
          className="flex-1 px-4 py-2 border border-slate-300 rounded-lg text-sm bg-white"
        />
        <button type="submit" className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg">
          Search
        </button>
      </form>

      {results.length > 0 && (
        <div className="bg-white p-5 rounded-xl border border-indigo-200 space-y-3">
          <h2 className="text-sm font-semibold text-indigo-900">Retrieved Citations ({results.length})</h2>
          {results.map((r: any) => (
            <div key={r.id} className="p-3 bg-indigo-50/50 rounded-lg text-sm text-slate-700">
              <div className="text-xs font-semibold text-indigo-700 mb-1">{r.document?.filename}</div>
              {r.content}
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4">
        {sources.map((s: any) => (
          <div key={s.id} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <h3 className="font-semibold text-slate-900">{s.name}</h3>
            <p className="text-xs text-slate-500 mb-3">{s.description}</p>
            <div className="space-y-2">
              {(s.documents || []).map((d: any) => (
                <div key={d.id} className="flex items-center justify-between text-xs p-2.5 bg-slate-50 rounded border border-slate-100">
                  <span className="font-medium text-slate-800">{d.filename}</span>
                  <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded">{d.status} ({d.chunkCount} chunks)</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
