const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('agentsphere_token');
}

export function getUserSession(): { user?: any; tenant?: any } {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem('agentsphere_session');
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export async function apiFetch<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers as Record<string, string> || {}),
  };

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.error?.message || `API error (${res.status})`);
  }
  return json.data;
}
