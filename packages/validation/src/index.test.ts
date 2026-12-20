import { describe, it, expect } from 'vitest';
import { createAgentSchema, createToolSchema, executeAgentSchema } from './index';

describe('Validation Schemas', () => {
  it('validates a valid agent creation payload', () => {
    const res = createAgentSchema.safeParse({
      name: 'Support Bot',
      systemInstructions: 'You are a helpful support assistant.',
      model: 'mock-gpt-4o',
      provider: 'mock',
    });
    expect(res.success).toBe(true);
  });

  it('rejects agent with excessive maxSteps', () => {
    const res = createAgentSchema.safeParse({
      name: 'Runaway Bot',
      systemInstructions: 'Loop forever',
      maxSteps: 100,
    });
    expect(res.success).toBe(false);
  });

  it('enforces snake_case on tool names', () => {
    const bad = createToolSchema.safeParse({
      name: 'Invalid Tool Name',
      description: 'desc',
      inputSchema: {},
      outputSchema: {},
    });
    expect(bad.success).toBe(false);
  });

  it('rejects empty execution input', () => {
    const res = executeAgentSchema.safeParse({ input: '' });
    expect(res.success).toBe(false);
  });
});
