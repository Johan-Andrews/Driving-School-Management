import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { openSqlite } from '../../../../../db/migrate.js';
import { setDbForTest } from '../../../config/db.js';
import { createApp } from '../../../app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.resolve(__dirname, '../../../../../db/migrations');

describe('Owner Reports & Share Links API', () => {
  let db;
  let app;

  beforeEach(async () => {
    db = openSqlite(':memory:');
    for (const file of ['001_schema.sql', '002_seed.sql', '003_member_d_fields.sql', '004_dev_data.sql']) {
      db.exec(fs.readFileSync(path.join(migrationsDir, file), 'utf8'));
    }
    setDbForTest(db);
    app = await createApp();
  });

  afterEach(() => {
    db.close();
  });

  it('returns summary KPIs, exports CSV, and serves valid share links', async () => {
    const agent = request.agent(app);
    await agent.post('/api/v1/auth/login').send({ identifier: 'owner@firstgear.in', password: 'FirstGear@123' });

    const sumRes = await agent.get('/api/v1/reports/summary');
    expect(sumRes.status).toBe(200);
    expect(sumRes.body.data.kpis.totalBilledPaise).toBeGreaterThan(0);
    expect(sumRes.body.data.kpis.totalCollectedPaise).toBeGreaterThan(0);

    const csvRes = await agent.get('/api/v1/reports/export/outstanding');
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');

    const shareRes = await agent
      .post('/api/v1/reports/shares')
      .send({ reportCode: 'owner_summary', expiresInHours: 24 });
    expect(shareRes.status).toBe(201);
    const token = shareRes.body.data.token;

    const pubRes = await request(app).get(`/api/v1/reports/shared/${token}`);
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.data.summary.kpis.totalBilledPaise).toBe(sumRes.body.data.kpis.totalBilledPaise);

    const emptyRangeRes = await agent.get('/api/v1/reports/summary?from=2099-01-01&to=2099-01-31');
    expect(emptyRangeRes.status).toBe(200);
    expect(emptyRangeRes.body.data.kpis.totalBilledPaise).toBe(0);
    expect(emptyRangeRes.body.data.kpis.totalCollectedPaise).toBe(0);
    expect(emptyRangeRes.body.data.collectionsDaily).toEqual([]);
    expect(emptyRangeRes.body.data.incomeByCourse).toEqual([]);
  });
});
