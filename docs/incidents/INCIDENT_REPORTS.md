# AgentSphere — Incident Simulation & RCA Reports (Assessment 15)

## 1. Token Cost Spike
- **Scenario**: A tenant's agent receives unusually large prompts, causing rapid token consumption.
- **Root Cause**: Unbounded `maxTokens` or missing atomic spend cap checks before model invocation.
- **Fix**: Enforced `UsageQuota` atomic check (`tokensUsed >= monthlyTokenLimit` and `spendUsedUsd >= monthlySpendCapUsd`) in `apps/api/src/services/orchestrator.ts` before execution.
- **Prevention**: Per-agent `costLimitUsd` + tenant-level `monthlySpendCapUsd` with `429 SPEND_CAP_EXCEEDED`.

## 2. Runaway Agent Loop
- **Scenario**: Agent repeatedly invokes tools without terminating.
- **Root Cause**: Missing step bound and missing idempotency key on tool calls.
- **Fix**: Enforced `maxSteps` (1..20) in Zod schema (`packages/validation/src/index.ts`) and `ToolExecution.idempotencyKey` unique constraint in `prisma/schema.prisma`.
- **Prevention**: Bounded execution loops and explicit `ExecutionStatus` state machine.

## 3. Provider Outage
- **Scenario**: External LLM provider (OpenAI/Anthropic) times out or lacks API credentials.
- **Root Cause**: Hard dependency on external provider without fallback or timeout.
- **Fix**: `services/ai-gateway/main.py` automatically falls back to the sandbox `mock` provider when keys are unconfigured or external calls fail, and `orchestrator.ts` uses `AbortSignal.timeout(8000)`.
- **Prevention**: Health checks (`/health`) and multi-provider abstraction.

## 4. Cross-Tenant Retrieval Attempt
- **Scenario**: User or agent in NovaTech Solutions attempts to query Vertex Digital's confidential documents.
- **Root Cause**: Missing `tenantId` filter on vector/chunk queries.
- **Fix**: Every query in `apps/api/src/routes/knowledge.ts` and `orchestrator.ts` strictly filters by `tenantId: req.auth!.tenantId`.
- **Prevention**: Server-side tenant scoping from verified JWT/API key; never trust client-supplied `tenantId`.

## 5. Incorrect / Unauthorized Tool Execution
- **Scenario**: Model output attempts to invoke an internal URL (`169.254.169.254`) or an unapproved tool.
- **Root Cause**: Trusting model output without validation or SSRF checks.
- **Fix**: `validateExternalUrl()` in `apps/api/src/utils/security.ts` blocks private/loopback IPs, and `requiresApproval` pauses execution in `AWAITING_APPROVAL` state.
- **Prevention**: Tool allowlists, JSON schema validation, SSRF protection, and human-in-the-loop approvals.
