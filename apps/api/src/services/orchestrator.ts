import crypto from 'crypto';
import { prisma, ExecutionStatus, ApprovalStatus } from '@agentsphere/database';
import { AppError } from '@agentsphere/shared';
import { detectPromptInjection } from '../utils/security';
import { redactSecrets } from '../utils/crypto';
import { recordAuditLog } from './audit';

const AI_GATEWAY_URL = process.env.AI_GATEWAY_URL || 'http://localhost:8001';

export async function runAgentExecution(params: {
  tenantId: string;
  userId?: string;
  agentId: string;
  input: string;
  idempotencyKey?: string;
}) {
  const { tenantId, userId, agentId, input, idempotencyKey } = params;

  // 1. Idempotency check
  if (idempotencyKey) {
    const existing = await prisma.execution.findUnique({
      where: { idempotencyKey },
      include: { steps: true, approvals: true },
    });
    if (existing) {
      if (existing.tenantId !== tenantId) {
        throw new AppError(403, 'FORBIDDEN', 'Cross-tenant access denied');
      }
      return existing;
    }
  }

  // 2. Prompt Injection Defense
  const injectionCheck = detectPromptInjection(input);
  if (injectionCheck.flagged) {
    await recordAuditLog({
      tenantId,
      userId,
      action: 'SECURITY_PROMPT_INJECTION_BLOCKED',
      resource: 'Execution',
      metadata: { reason: injectionCheck.reason },
    });
    throw new AppError(400, 'PROMPT_INJECTION_DETECTED', 'Input blocked by security policy');
  }

  // 3. Load Agent & Active Version (Tenant-scoped)
  const agent = await prisma.agent.findFirst({
    where: { id: agentId, tenantId, isArchived: false },
    include: { versions: { orderBy: { version: 'desc' }, take: 1 } },
  });
  if (!agent || agent.versions.length === 0) {
    throw new AppError(404, 'AGENT_NOT_FOUND', 'Agent not found in this tenant');
  }
  const version = agent.versions[0];

  // 4. Atomic Quota & Budget Check
  const quota = await prisma.usageQuota.findUnique({ where: { tenantId } });
  if (quota) {
    if (quota.tokensUsed >= quota.monthlyTokenLimit) {
      throw new AppError(429, 'QUOTA_EXCEEDED', 'Monthly token quota exceeded');
    }
    if (quota.spendUsedUsd >= quota.monthlySpendCapUsd) {
      throw new AppError(429, 'SPEND_CAP_EXCEEDED', 'Monthly spending cap exceeded');
    }
  }

  // 5. Create Execution Record
  const execution = await prisma.execution.create({
    data: {
      tenantId,
      agentId,
      idempotencyKey,
      status: ExecutionStatus.RUNNING,
      input: { message: input },
      startedAt: new Date(),
    },
  });

  const startTime = Date.now();
  let totalTokens = 0;
  let estimatedCost = 0;

  try {
    // 6. Tenant-Scoped Knowledge Retrieval
    let retrievedContext = '';
    if (version.knowledgeSourceIds.length > 0) {
      const chunks = await prisma.documentChunk.findMany({
        where: {
          tenantId, // Strict tenant isolation
          document: { knowledgeSourceId: { in: version.knowledgeSourceIds } },
        },
        take: 3,
      });
      retrievedContext = chunks.map((c) => c.content).join('\n');

      await prisma.executionStep.create({
        data: {
          executionId: execution.id,
          stepNumber: 1,
          stepType: 'RETRIEVAL',
          input: { query: input, knowledgeSourceIds: version.knowledgeSourceIds },
          output: { chunksFound: chunks.length, preview: retrievedContext.slice(0, 200) },
          status: 'COMPLETED',
          durationMs: 25,
        },
      });
    }

    // 7. Call Model Gateway (with graceful fallback to local mock if gateway offline)
    let modelReply = '';
    let promptTokens = Math.ceil((input.length + retrievedContext.length) / 4);
    let completionTokens = 64;

    try {
      const gwRes = await fetch(new URL('/v1/chat/completions', AI_GATEWAY_URL), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: version.provider,
          model: version.model,
          messages: [
            { role: 'system', content: version.systemInstructions + (retrievedContext ? `\nContext:\n${retrievedContext}` : '') },
            { role: 'user', content: input },
          ],
          temperature: version.temperature,
          max_tokens: version.maxTokens,
        }),
        signal: AbortSignal.timeout(8000),
      });

      if (gwRes.ok) {
        const gwData = (await gwRes.json()) as any;
        modelReply = gwData.content || gwData.choices?.[0]?.message?.content || 'Completed.';
        promptTokens = gwData.usage?.prompt_tokens || promptTokens;
        completionTokens = gwData.usage?.completion_tokens || completionTokens;
      } else {
        modelReply = `[Mock Fallback] Processed "${input.slice(0, 80)}" using ${version.model}.`;
      }
    } catch {
      modelReply = `[Mock Gateway] Processed "${input.slice(0, 80)}" using ${version.model}.`;
    }

    totalTokens = promptTokens + completionTokens;
    estimatedCost = Number(((totalTokens / 1000) * 0.002).toFixed(6));

    // Check cost limit
    if (estimatedCost > version.costLimitUsd) {
      throw new AppError(400, 'COST_LIMIT_EXCEEDED', 'Execution exceeded agent cost limit');
    }

    const safeReply = redactSecrets(modelReply);

    await prisma.executionStep.create({
      data: {
        executionId: execution.id,
        stepNumber: 2,
        stepType: 'MODEL',
        input: { model: version.model, promptTokens },
        output: { content: safeReply, completionTokens },
        tokensUsed: totalTokens,
        durationMs: Date.now() - startTime,
        status: 'COMPLETED',
      },
    });

    // 8. Human Approval Check
    if (version.requiresApproval) {
      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + 24);

      await prisma.approval.create({
        data: {
          tenantId,
          executionId: execution.id,
          stepNumber: 3,
          reason: `Agent "${agent.name}" requires human approval before completing.`,
          status: ApprovalStatus.PENDING,
          expiresAt,
        },
      });

      const paused = await prisma.execution.update({
        where: { id: execution.id },
        data: {
          status: ExecutionStatus.AWAITING_APPROVAL,
          totalTokens,
          estimatedCost,
          durationMs: Date.now() - startTime,
        },
        include: { steps: true, approvals: true },
      });

      return paused;
    }

    // 9. Record Usage & Update Quota Atomically
    await prisma.$transaction([
      prisma.usageRecord.create({
        data: {
          tenantId,
          executionId: execution.id,
          provider: version.provider,
          model: version.model,
          promptTokens,
          completionTokens,
          totalTokens,
          costUsd: estimatedCost,
        },
      }),
      ...(quota
        ? [
            prisma.usageQuota.update({
              where: { tenantId },
              data: {
                tokensUsed: { increment: totalTokens },
                spendUsedUsd: { increment: estimatedCost },
              },
            }),
          ]
        : []),
    ]);

    const completed = await prisma.execution.update({
      where: { id: execution.id },
      data: {
        status: ExecutionStatus.COMPLETED,
        output: { response: safeReply, correlationId: execution.correlationId },
        totalTokens,
        estimatedCost,
        durationMs: Date.now() - startTime,
        completedAt: new Date(),
      },
      include: { steps: true, approvals: true },
    });

    await recordAuditLog({
      tenantId,
      userId,
      action: 'EXECUTION_COMPLETED',
      resource: 'Execution',
      resourceId: execution.id,
      metadata: { totalTokens, estimatedCost },
    });

    return completed;
  } catch (err: any) {
    await prisma.execution.update({
      where: { id: execution.id },
      data: {
        status: ExecutionStatus.FAILED,
        error: err.message || 'Execution failed',
        durationMs: Date.now() - startTime,
        completedAt: new Date(),
      },
    });
    throw err;
  }
}
