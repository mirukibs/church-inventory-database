import { buildApp } from './app.js';
import { config } from './infrastructure/config.js';
import { pool } from './infrastructure/db.js';

async function start() {
  const app = await buildApp();
  await app.listen({ port: config.port, host: config.host });

  const shutdown = async () => {
    await app.close();
    await pool.end();
    process.exit(0);
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

start().catch((err) => {
  console.error('Failed to start backend server:', err);
  process.exit(1);
});

