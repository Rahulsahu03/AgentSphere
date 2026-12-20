import dotenv from 'dotenv';
import path from 'path';
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
import { createApp } from './app';
import { prisma } from '@agentsphere/database';

const PORT = Number(process.env.PORT || 4000);
const app = createApp();

if (!process.env.VERCEL) {
  const server = app.listen(PORT, () => {
    console.log(`AgentSphere API listening on port ${PORT}`);
  });

  async function shutdown() {
    console.log('Shutting down AgentSphere API gracefully...');
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  }

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

export default app;
