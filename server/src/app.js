import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { getDb } from './config/db.js';
import { errorHandler } from './middleware/errorHandler.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export async function createApp() {
  const app = express();

  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(cors({ origin: env.clientOrigin, credentials: true }));
  app.use(
    express.json({
      limit: '10mb',
      verify: (req, _res, buf) => {
        req.rawBody = buf;
      },
    })
  );
  app.use(cookieParser());

  app.get('/api/v1/health', (_req, res) => {
    const db = getDb();
    const row = db.prepare('SELECT count(*) AS tables FROM sqlite_master WHERE type = ?').get('table');
    res.json({ data: { status: 'ok', database: 'sqlite', tables: row.tables } });
  });

  // Auto-load all modules in src/modules/*/index.js
  const modulesDir = path.join(__dirname, 'modules');
  if (fs.existsSync(modulesDir)) {
    const dirs = fs.readdirSync(modulesDir, { withFileTypes: true }).filter((d) => d.isDirectory());
    for (const dir of dirs) {
      const indexFile = path.join(modulesDir, dir.name, 'index.js');
      if (fs.existsSync(indexFile)) {
        const mod = await import(pathToFileURL(indexFile).href);
        if (mod.basePath && mod.router) {
          app.use(`/api/v1${mod.basePath}`, mod.router);
        }
      }
    }
  }

  app.use(errorHandler);
  return app;
}
