# AgentSphere — Multi-Tenant AI Agent, Knowledge & Workflow Automation Platform

AgentSphere is an enterprise-grade, multi-tenant AI SaaS platform built with Next.js (App Router), Express.js, Python FastAPI, PostgreSQL (`pgvector`), Redis (`BullMQ`), and Docker.

## Architecture
- **Frontend (`apps/web`)**: Next.js 15, React 19, TypeScript, Tailwind CSS, TanStack Query.
- **Core API (`apps/api`)**: Node.js, Express.js, TypeScript, Prisma ORM, JWT + RBAC, AES-256-GCM secret encryption, SSRF & Prompt Injection defenses.
- **Background Worker (`apps/worker`)**: BullMQ + Redis for idempotent async jobs.
- **AI Model Gateway (`services/ai-gateway`)**: Python 3.11 + FastAPI with provider abstraction, streaming SSE, fallback to sandbox mock provider, and token accounting.
- **Document Pipeline (`services/document-pipeline`)**: Python 3.11 + FastAPI for file validation, chunking, metadata, and 384-dim embeddings.

## Quick Start
1. Copy `.env.example` to `.env`
2. Start infrastructure & services:
   ```bash
   docker compose up --build
   ```
3. Or run locally:
   ```bash
   npm install --legacy-peer-deps
   npm run db:generate
   npm run db:migrate
   npm run db:seed
   npm run dev:api
   npm run dev:web
   ```

## Demo Accounts (Password: `AgentSphere2026!`)
- **Organization Owner (NovaTech)**: `owner@novatech.io`
- **AI Builder (NovaTech)**: `builder@novatech.io`
- **Workflow Operator (NovaTech)**: `operator@novatech.io`
- **Auditor (NovaTech)**: `auditor@novatech.io`
- **Platform Admin**: `admin@agentsphere.io`
- **Organization Owner (Vertex Digital)**: `owner@vertexdigital.io`

## Testing
```bash
npm run test
pytest services/ai-gateway services/document-pipeline
```
