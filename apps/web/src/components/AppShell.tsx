'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard, Bot, FileText, GitBranch, Wrench, Database,
  Play, Activity, CheckSquare, CreditCard, Shield, LogOut, Menu, X
} from 'lucide-react';
import { getUserSession } from '@/lib/api';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['ORGANIZATION_OWNER', 'AI_BUILDER', 'WORKFLOW_OPERATOR', 'AUDITOR', 'PLATFORM_ADMIN'] },
  { href: '/agents', label: 'Agent Builder', icon: Bot, roles: ['ORGANIZATION_OWNER', 'AI_BUILDER'] },
  { href: '/prompts', label: 'Prompt Studio', icon: FileText, roles: ['ORGANIZATION_OWNER', 'AI_BUILDER'] },
  { href: '/workflows', label: 'Workflow Builder', icon: GitBranch, roles: ['ORGANIZATION_OWNER', 'AI_BUILDER', 'WORKFLOW_OPERATOR'] },
  { href: '/tools', label: 'Tool Registry', icon: Wrench, roles: ['ORGANIZATION_OWNER', 'AI_BUILDER'] },
  { href: '/knowledge', label: 'Knowledge Base', icon: Database, roles: ['ORGANIZATION_OWNER', 'AI_BUILDER'] },
  { href: '/playground', label: 'AI Playground', icon: Play, roles: ['ORGANIZATION_OWNER', 'AI_BUILDER', 'WORKFLOW_OPERATOR'] },
  { href: '/executions', label: 'Execution Traces', icon: Activity, roles: ['ORGANIZATION_OWNER', 'AI_BUILDER', 'WORKFLOW_OPERATOR', 'AUDITOR', 'PLATFORM_ADMIN'] },
  { href: '/approvals', label: 'Human Approvals', icon: CheckSquare, roles: ['ORGANIZATION_OWNER', 'WORKFLOW_OPERATOR'] },
  { href: '/billing', label: 'Usage & Billing', icon: CreditCard, roles: ['ORGANIZATION_OWNER', 'AUDITOR', 'PLATFORM_ADMIN'] },
  { href: '/audit', label: 'Audit & Security', icon: Shield, roles: ['ORGANIZATION_OWNER', 'AUDITOR', 'PLATFORM_ADMIN'] },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [session, setSession] = useState<{ user?: any; tenant?: any }>({});
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const s = getUserSession();
    if (!s.user && pathname !== '/login') {
      router.push('/login');
    } else {
      setSession(s);
    }
  }, [pathname, router]);

  if (pathname === '/login') return <>{children}</>;

  const handleLogout = () => {
    localStorage.removeItem('agentsphere_token');
    localStorage.removeItem('agentsphere_session');
    router.push('/login');
  };

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-40 w-64 bg-slate-900 text-slate-100 flex flex-col transition-transform md:static md:translate-x-0 ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="p-5 border-b border-slate-800 flex items-center justify-between">
          <div>
            <div className="text-lg font-bold tracking-tight text-white flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 inline-block" />
              AgentSphere
            </div>
            <div className="text-xs text-slate-400 mt-0.5 truncate max-w-[180px]">
              {session.tenant?.name || 'Enterprise AI'}
            </div>
          </div>
          <button className="md:hidden text-slate-400" onClick={() => setMobileOpen(false)}>
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.filter((item) => !session.tenant?.role || item.roles.includes(session.tenant.role)).map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800">
          <div className="text-xs font-medium text-white truncate">{session.user?.name}</div>
          <div className="text-xs text-indigo-400 truncate mb-3">{session.tenant?.role}</div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-slate-200 px-6 py-3 flex items-center justify-between md:hidden">
          <button onClick={() => setMobileOpen(true)} className="text-slate-700">
            <Menu className="w-6 h-6" />
          </button>
          <span className="font-semibold text-slate-900">AgentSphere</span>
          <div className="w-6" />
        </header>
        <main className="flex-1 p-6 md:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
