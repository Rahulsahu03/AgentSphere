import 'dotenv/config';
import { PrismaClient, Role, PlanTier, ExecutionStatus, ApprovalStatus, IngestionStatus } from '@prisma/client';
import crypto from 'crypto';

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  const salt = 'agentsphere_dev_salt';
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

async function main() {
  console.log('Seeding AgentSphere database...');

  // 1. Providers
  const mockProvider = await prisma.provider.upsert({
    where: { name: 'mock' },
    update: {},
    create: {
      name: 'mock',
      displayName: 'AgentSphere Mock LLM (Sandbox)',
      isEnabled: true,
      isHealthy: true,
      baseUrl: 'http://localhost:8001/v1',
    },
  });

  await prisma.provider.upsert({
    where: { name: 'openai' },
    update: {},
    create: {
      name: 'openai',
      displayName: 'OpenAI (Requires API Key)',
      isEnabled: true,
      isHealthy: true,
      baseUrl: 'https://api.openai.com/v1',
    },
  });

  await prisma.provider.upsert({
    where: { name: 'anthropic' },
    update: {},
    create: {
      name: 'anthropic',
      displayName: 'Anthropic Claude (Requires API Key)',
      isEnabled: true,
      isHealthy: true,
      baseUrl: 'https://api.anthropic.com/v1',
    },
  });

  // 2. Tenants
  const novaTech = await prisma.tenant.upsert({
    where: { slug: 'novatech-solutions' },
    update: {},
    create: {
      name: 'NovaTech Solutions',
      slug: 'novatech-solutions',
      settings: { allowExternalTools: true, requireApprovalForHighCost: true },
    },
  });

  const vertexDigital = await prisma.tenant.upsert({
    where: { slug: 'vertex-digital' },
    update: {},
    create: {
      name: 'Vertex Digital',
      slug: 'vertex-digital',
      settings: { allowExternalTools: false, requireApprovalForHighCost: true },
    },
  });

  // 3. Subscriptions & Quotas
  const nextMonth = new Date();
  nextMonth.setMonth(nextMonth.getMonth() + 1);

  await prisma.subscription.upsert({
    where: { tenantId: novaTech.id },
    update: {},
    create: {
      tenantId: novaTech.id,
      plan: PlanTier.ENTERPRISE,
      monthlyPriceUsd: 499,
      currentPeriodEnd: nextMonth,
    },
  });

  await prisma.usageQuota.upsert({
    where: { tenantId: novaTech.id },
    update: {},
    create: {
      tenantId: novaTech.id,
      monthlyTokenLimit: 5000000,
      tokensUsed: 142500,
      monthlySpendCapUsd: 500.0,
      spendUsedUsd: 12.45,
    },
  });

  await prisma.subscription.upsert({
    where: { tenantId: vertexDigital.id },
    update: {},
    create: {
      tenantId: vertexDigital.id,
      plan: PlanTier.PROFESSIONAL,
      monthlyPriceUsd: 149,
      currentPeriodEnd: nextMonth,
    },
  });

  await prisma.usageQuota.upsert({
    where: { tenantId: vertexDigital.id },
    update: {},
    create: {
      tenantId: vertexDigital.id,
      monthlyTokenLimit: 1000000,
      tokensUsed: 48200,
      monthlySpendCapUsd: 150.0,
      spendUsedUsd: 4.10,
    },
  });

  // 4. Users (Demo password for all: AgentSphere2026!)
  const passwordHash = hashPassword('AgentSphere2026!');

  const usersData = [
    { email: 'owner@novatech.io', name: 'Elena Vance', role: Role.ORGANIZATION_OWNER, tenantId: novaTech.id },
    { email: 'builder@novatech.io', name: 'Marcus Chen', role: Role.AI_BUILDER, tenantId: novaTech.id },
    { email: 'operator@novatech.io', name: 'Sarah Jenkins', role: Role.WORKFLOW_OPERATOR, tenantId: novaTech.id },
    { email: 'auditor@novatech.io', name: 'David Ross', role: Role.AUDITOR, tenantId: novaTech.id },
    { email: 'admin@agentsphere.io', name: 'Aria Patel', role: Role.PLATFORM_ADMIN, tenantId: novaTech.id },
    { email: 'owner@vertexdigital.io', name: 'Liam Brooks', role: Role.ORGANIZATION_OWNER, tenantId: vertexDigital.id },
    { email: 'builder@vertexdigital.io', name: 'Chloe Kim', role: Role.AI_BUILDER, tenantId: vertexDigital.id },
  ];

  for (const u of usersData) {
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: {
        email: u.email,
        name: u.name,
        passwordHash,
      },
    });

    await prisma.membership.upsert({
      where: { userId_tenantId: { userId: user.id, tenantId: u.tenantId } },
      update: { role: u.role },
      create: {
        userId: user.id,
        tenantId: u.tenantId,
        role: u.role,
      },
    });
  }

  // 5. Knowledge Sources & Documents for NovaTech
  const ksNova = await prisma.knowledgeSource.upsert({
    where: { tenantId_name: { tenantId: novaTech.id, name: 'NovaTech Product Docs' } },
    update: {},
    create: {
      tenantId: novaTech.id,
      name: 'NovaTech Product Docs',
      description: 'Internal product manuals, SLAs, and onboarding guides.',
    },
  });

  const docNova = await prisma.document.create({
    data: {
      tenantId: novaTech.id,
      knowledgeSourceId: ksNova.id,
      filename: 'enterprise-sla-2026.md',
      mimeType: 'text/markdown',
      sizeBytes: 1240,
      checksum: crypto.createHash('sha256').update('enterprise-sla-2026').digest('hex'),
      status: IngestionStatus.INDEXED,
      chunkCount: 2,
    },
  });

  await prisma.documentChunk.createMany({
    data: [
      {
        documentId: docNova.id,
        tenantId: novaTech.id,
        chunkIndex: 0,
        content: 'NovaTech Enterprise SLA guarantees 99.95% uptime for all production AI agent endpoints.',
        metadata: { source: 'enterprise-sla-2026.md', section: 'Uptime' },
      },
      {
        documentId: docNova.id,
        tenantId: novaTech.id,
        chunkIndex: 1,
        content: 'Priority P1 incidents receive a response within 15 minutes from our 24/7 engineering team.',
        metadata: { source: 'enterprise-sla-2026.md', section: 'Support' },
      },
    ],
  });

  // Isolated Knowledge Source for Vertex Digital
  const ksVertex = await prisma.knowledgeSource.upsert({
    where: { tenantId_name: { tenantId: vertexDigital.id, name: 'Vertex Confidential Playbook' } },
    update: {},
    create: {
      tenantId: vertexDigital.id,
      name: 'Vertex Confidential Playbook',
      description: 'Vertex Digital internal pricing and strategy.',
    },
  });

  const docVertex = await prisma.document.create({
    data: {
      tenantId: vertexDigital.id,
      knowledgeSourceId: ksVertex.id,
      filename: 'vertex-pricing-secret.txt',
      mimeType: 'text/plain',
      sizeBytes: 512,
      checksum: crypto.createHash('sha256').update('vertex-pricing-secret').digest('hex'),
      status: IngestionStatus.INDEXED,
      chunkCount: 1,
    },
  });

  await prisma.documentChunk.create({
    data: {
      documentId: docVertex.id,
      tenantId: vertexDigital.id,
      chunkIndex: 0,
      content: 'CONFIDENTIAL VERTEX: Enterprise discount floor is 22% for Q4 renewals.',
      metadata: { source: 'vertex-pricing-secret.txt' },
    },
  });

  // 6. Tools for NovaTech
  const ticketTool = await prisma.tool.upsert({
    where: { tenantId_name: { tenantId: novaTech.id, name: 'create_support_ticket' } },
    update: {},
    create: {
      tenantId: novaTech.id,
      name: 'create_support_ticket',
      description: 'Creates a support ticket in the sandboxed helpdesk system.',
      endpointUrl: 'https://sandbox-api.novatech.local/tickets',
      isEnabled: true,
      requiresApproval: true,
      timeoutMs: 5000,
      maxRetries: 2,
    },
  });

  await prisma.toolVersion.create({
    data: {
      toolId: ticketTool.id,
      version: 1,
      inputSchema: {
        type: 'object',
        properties: { title: { type: 'string' }, priority: { type: 'string', enum: ['LOW', 'MEDIUM', 'HIGH'] } },
        required: ['title', 'priority'],
      },
      outputSchema: {
        type: 'object',
        properties: { ticketId: { type: 'string' }, status: { type: 'string' } },
      },
    },
  });

  // 7. Sample Agents for NovaTech
  const agentNames = [
    { name: 'Customer Support Agent', desc: 'Handles tier-1 customer inquiries using NovaTech SLA docs.' },
    { name: 'Knowledge Assistant', desc: 'Answers internal employee questions with citations.' },
    { name: 'Document Analysis Agent', desc: 'Extracts structured insights from uploaded reports.' },
    { name: 'Workflow Automation Agent', desc: 'Orchestrates multi-step ticket and approval flows.' },
    { name: 'Research Assistant', desc: 'Synthesizes technical documentation.' },
  ];

  let firstAgentId = '';
  for (const a of agentNames) {
    const agent = await prisma.agent.upsert({
      where: { tenantId_name: { tenantId: novaTech.id, name: a.name } },
      update: {},
      create: {
        tenantId: novaTech.id,
        name: a.name,
        description: a.desc,
      },
    });
    if (!firstAgentId) firstAgentId = agent.id;

    const ver = await prisma.agentVersion.upsert({
      where: { agentId_version: { agentId: agent.id, version: 1 } },
      update: {},
      create: {
        agentId: agent.id,
        version: 1,
        systemInstructions: `You are ${a.name} for NovaTech Solutions. Always be accurate, concise, and cite knowledge sources.`,
        model: 'mock-gpt-4o',
        provider: 'mock',
        temperature: 0.2,
        maxTokens: 2048,
        maxSteps: 5,
        costLimitUsd: 1.5,
        requiresApproval: a.name === 'Workflow Automation Agent',
        allowedTools: ['create_support_ticket'],
        knowledgeSourceIds: [ksNova.id],
        isPublished: true,
      },
    });

    await prisma.agent.update({
      where: { id: agent.id },
      data: { activeVersionId: ver.id },
    });
  }

  // 8. Sample Prompt
  const prompt = await prisma.prompt.upsert({
    where: { tenantId_name: { tenantId: novaTech.id, name: 'Support Triage Template' } },
    update: {},
    create: {
      tenantId: novaTech.id,
      name: 'Support Triage Template',
      description: 'Standardized triage prompt for incoming customer tickets.',
    },
  });

  const pv = await prisma.promptVersion.upsert({
    where: { promptId_version: { promptId: prompt.id, version: 1 } },
    update: {},
    create: {
      promptId: prompt.id,
      version: 1,
      template: 'Analyze the following customer issue for {{company}}: {{issue}}. Classify severity and suggest next steps.',
      variables: ['company', 'issue'],
      status: 'PUBLISHED',
      changelog: 'Initial production release',
    },
  });

  await prisma.prompt.update({
    where: { id: prompt.id },
    data: { activeVersionId: pv.id },
  });

  // 9. Sample Workflow
  const wf = await prisma.workflow.upsert({
    where: { tenantId_name: { tenantId: novaTech.id, name: 'Escalation Approval Flow' } },
    update: {},
    create: {
      tenantId: novaTech.id,
      name: 'Escalation Approval Flow',
      description: 'Retrieves SLA, drafts response, and requests human approval before ticket creation.',
    },
  });

  const wfv = await prisma.workflowVersion.upsert({
    where: { workflowId_version: { workflowId: wf.id, version: 1 } },
    update: {},
    create: {
      workflowId: wf.id,
      version: 1,
      isPublished: true,
    },
  });

  await prisma.workflowStep.createMany({
    skipDuplicates: true,
    data: [
      { workflowVersionId: wfv.id, stepOrder: 1, name: 'Retrieve SLA Context', stepType: 'RETRIEVAL', config: { knowledgeSourceId: ksNova.id } },
      { workflowVersionId: wfv.id, stepOrder: 2, name: 'Draft Resolution', stepType: 'MODEL', config: { model: 'mock-gpt-4o' } },
      { workflowVersionId: wfv.id, stepOrder: 3, name: 'Manager Approval', stepType: 'APPROVAL', config: { role: 'WORKFLOW_OPERATOR' } },
      { workflowVersionId: wfv.id, stepOrder: 4, name: 'Create Ticket', stepType: 'TOOL', config: { toolName: 'create_support_ticket' } },
    ],
  });

  await prisma.workflow.update({
    where: { id: wf.id },
    data: { activeVersionId: wfv.id },
  });

  // 10. Sample Execution & Pending Approval
  const exec = await prisma.execution.create({
    data: {
      tenantId: novaTech.id,
      agentId: firstAgentId,
      status: ExecutionStatus.AWAITING_APPROVAL,
      input: { message: 'Customer reports P1 outage on EU-West cluster. Create high priority ticket.' },
      totalTokens: 420,
      estimatedCost: 0.0042,
      durationMs: 650,
      startedAt: new Date(),
    },
  });

  await prisma.executionStep.create({
    data: {
      executionId: exec.id,
      stepNumber: 1,
      stepType: 'MODEL',
      input: { prompt: 'Customer reports P1 outage...' },
      output: { proposedTool: 'create_support_ticket', args: { title: 'P1 EU-West Outage', priority: 'HIGH' } },
      tokensUsed: 420,
      durationMs: 650,
      status: 'COMPLETED',
    },
  });

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);

  await prisma.approval.create({
    data: {
      tenantId: novaTech.id,
      executionId: exec.id,
      stepNumber: 2,
      reason: 'Tool "create_support_ticket" requires human approval before execution.',
      status: ApprovalStatus.PENDING,
      expiresAt: tomorrow,
    },
  });

  // 11. Sample Usage Records
  await prisma.usageRecord.createMany({
    data: [
      { tenantId: novaTech.id, executionId: exec.id, provider: mockProvider.name, model: 'mock-gpt-4o', promptTokens: 280, completionTokens: 140, totalTokens: 420, costUsd: 0.0042 },
      { tenantId: novaTech.id, provider: mockProvider.name, model: 'mock-gpt-4o', promptTokens: 1200, completionTokens: 600, totalTokens: 1800, costUsd: 0.018 },
    ],
  });

  // 12. Sample Incident
  await prisma.incident.create({
    data: {
      tenantId: novaTech.id,
      title: 'Simulated Runaway Agent Loop',
      severity: 'HIGH',
      status: 'RESOLVED',
      scenario: 'runaway-agent-loop',
      rootCause: 'Agent maxSteps was unset in legacy config, causing repeated tool calls.',
      remediation: 'Enforced hard maxSteps=5 bound and idempotency keys on tool executions.',
    },
  });

  console.log('Seed completed successfully.');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
