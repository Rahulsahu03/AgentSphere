import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { requestIdMiddleware } from './middleware/auth';
import { rateLimiter } from './middleware/rateLimiter';
import { errorHandler } from './middleware/errorHandler';
import authRoutes from './routes/auth';
import agentRoutes from './routes/agents';
import promptRoutes from './routes/prompts';
import toolRoutes from './routes/tools';
import knowledgeRoutes from './routes/knowledge';
import workflowRoutes from './routes/workflows';
import executionRoutes from './routes/executions';
import approvalRoutes from './routes/approvals';
import billingRoutes from './routes/billing';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: process.env.CORS_ORIGIN || ['http://localhost:3000', 'http://localhost:3001'], credentials: true }));
  app.use(express.json({ limit: '2mb' }));
  app.use(requestIdMiddleware);
  app.use(rateLimiter(200, 60000));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'agentsphere-api', timestamp: new Date().toISOString() });
  });

  app.get('/ready', (_req, res) => {
    res.json({ status: 'ready', service: 'agentsphere-api' });
  });

  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/agents', agentRoutes);
  app.use('/api/v1/prompts', promptRoutes);
  app.use('/api/v1/tools', toolRoutes);
  app.use('/api/v1/knowledge', knowledgeRoutes);
  app.use('/api/v1/workflows', workflowRoutes);
  app.use('/api/v1/executions', executionRoutes);
  app.use('/api/v1/approvals', approvalRoutes);
  app.use('/api/v1', billingRoutes);

  app.use(errorHandler);
  return app;
}

const app = createApp();
export default app;
if (typeof module !== 'undefined') {
  module.exports = app;
  module.exports.createApp = createApp;
  module.exports.default = app;
}
