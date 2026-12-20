import 'dotenv/config';
import { Worker } from 'bullmq';
import IORedis from 'ioredis';
import { prisma, JobStatus } from '@agentsphere/database';

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
const connection = new IORedis(REDIS_URL, { maxRetriesPerRequest: null });

const worker = new Worker(
  'agentsphere-jobs',
  async (job) => {
    console.log(`Processing job ${job.id} (${job.name})`);
    const dbJob = await prisma.job.findUnique({ where: { idempotencyKey: job.id || '' } });
    if (dbJob && dbJob.status === JobStatus.COMPLETED) {
      return { skipped: true, reason: 'Already completed (idempotent)' };
    }
    return { processed: true, timestamp: new Date().toISOString() };
  },
  { connection: connection as any, concurrency: 5 }
);

worker.on('completed', (job) => {
  console.log(`Job ${job.id} completed`);
});

worker.on('failed', (job, err) => {
  console.error(`Job ${job?.id} failed:`, err.message);
});

console.log('AgentSphere BullMQ Worker started');
