import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from './config/env.js';
import { runMigrations } from '../../db/migrate.js';
import { createApp } from './app.js';
import { startScheduledJobs } from './jobs/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function start() {
  // Ensure SQLite schema + seed are applied on startup
  const db = runMigrations(env.dbPath);
  db.close();

  const app = await createApp();
  startScheduledJobs();

  app.listen(env.port, () => {
    console.log(`FirstGear server running on http://localhost:${env.port}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
