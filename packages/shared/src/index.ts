export type Role =
  | 'ORGANIZATION_OWNER'
  | 'AI_BUILDER'
  | 'WORKFLOW_OPERATOR'
  | 'AUDITOR'
  | 'PLATFORM_ADMIN';

export type ExecutionStatus =
  | 'PENDING'
  | 'RUNNING'
  | 'AWAITING_APPROVAL'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED'
  | 'TIMED_OUT';

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  meta?: {
    requestId?: string;
    page?: number;
    limit?: number;
    total?: number;
  };
}

export class AppError extends Error {
  constructor(
    public statusCode: number,
    public code: string,
    message: string,
    public details?: unknown
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const ROLE_PERMISSIONS: Record<Role, string[]> = {
  ORGANIZATION_OWNER: [
    'tenant:read', 'tenant:update', 'members:manage', 'billing:manage',
    'agents:read', 'agents:write', 'prompts:read', 'prompts:write',
    'tools:read', 'tools:write', 'knowledge:read', 'knowledge:write',
    'workflows:read', 'workflows:write', 'executions:read', 'executions:run',
    'approvals:decide', 'audit:read'
  ],
  AI_BUILDER: [
    'agents:read', 'agents:write', 'prompts:read', 'prompts:write',
    'tools:read', 'tools:write', 'knowledge:read', 'knowledge:write',
    'workflows:read', 'workflows:write', 'executions:read', 'executions:run'
  ],
  WORKFLOW_OPERATOR: [
    'agents:read', 'workflows:read', 'executions:read', 'executions:run',
    'approvals:decide', 'knowledge:read'
  ],
  AUDITOR: [
    'agents:read', 'prompts:read', 'tools:read', 'knowledge:read',
    'workflows:read', 'executions:read', 'audit:read', 'billing:read'
  ],
  PLATFORM_ADMIN: [
    'platform:manage', 'tenants:manage', 'providers:manage', 'incidents:manage',
    'tenant:read', 'agents:read', 'executions:read', 'audit:read', 'billing:read'
  ]
};

export function hasPermission(role: Role, permission: string): boolean {
  const perms = ROLE_PERMISSIONS[role] || [];
  return perms.includes(permission) || perms.includes('platform:manage');
}
