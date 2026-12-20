import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
  name: z.string().min(2).max(100),
  organizationName: z.string().min(2).max(100).optional(),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const createAgentSchema = z.object({
  name: z.string().min(2).max(100),
  description: z.string().max(500).optional(),
  systemInstructions: z.string().min(10).max(10000),
  model: z.string().default('mock-gpt-4o'),
  provider: z.enum(['mock', 'openai', 'anthropic']).default('mock'),
  temperature: z.number().min(0).max(2).default(0.3),
  maxTokens: z.number().int().min(64).max(32000).default(2048),
  maxSteps: z.number().int().min(1).max(20).default(5),
  costLimitUsd: z.number().min(0.01).max(100).default(1.0),
  requiresApproval: z.boolean().default(false),
  allowedTools: z.array(z.string()).default([]),
  knowledgeSourceIds: z.array(z.string().uuid()).default([]),
});

export const createPromptSchema = z.object({
  name: z.string().min(2).max(100),
  description: z.string().max(500).optional(),
  template: z.string().min(5).max(10000),
  variables: z.array(z.string()).default([]),
  changelog: z.string().max(500).optional(),
});

export const createToolSchema = z.object({
  name: z.string().regex(/^[a-z0-9_]+$/, 'Tool name must be snake_case'),
  description: z.string().min(5).max(500),
  endpointUrl: z.string().url().optional(),
  requiresApproval: z.boolean().default(false),
  timeoutMs: z.number().int().min(500).max(30000).default(5000),
  maxRetries: z.number().int().min(0).max(5).default(2),
  inputSchema: z.record(z.unknown()),
  outputSchema: z.record(z.unknown()),
});

export const createWorkflowSchema = z.object({
  name: z.string().min(2).max(100),
  description: z.string().max(500).optional(),
  steps: z.array(
    z.object({
      name: z.string().min(1),
      stepType: z.enum(['MODEL', 'TOOL', 'RETRIEVAL', 'CONDITION', 'APPROVAL']),
      config: z.record(z.unknown()).default({}),
    })
  ).min(1),
});

export const executeAgentSchema = z.object({
  agentId: z.string().uuid().optional(),
  workflowId: z.string().uuid().optional(),
  input: z.string().min(1).max(20000),
  idempotencyKey: z.string().max(128).optional(),
});

export const approvalDecisionSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  comment: z.string().max(500).optional(),
});
