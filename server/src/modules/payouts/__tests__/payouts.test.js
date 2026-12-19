import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openSqlite } from '../../../../../db/migrate.js';
import { setDbForTest } from '../../../config/db.js';
import { createApp } from '../../../app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.resolve(__dirname, '../../../../../db/migrations');

describe('Payout API', () => {
  let db;
  let app;
  let agent;

  beforeEach(async () => {
    db = openSqlite(':memory:');
    for (const file of ['001_schema.sql', '002_seed.sql', '003_member_d_fields.sql', '004_dev_data.sql']) {
      db.exec(fs.readFileSync(path.join(migrationsDir, file), 'utf8'));
    }
    setDbForTest(db);
    app = await createApp();
    agent = request.agent(app);

    const login = await agent
      .post('/api/v1/auth/login')
      .send({ identifier: 'owner@firstgear.in', password: 'FirstGear@123' });
    expect(login.status).toBe(200);
  });

  afterEach(() => db.close());

  it('upserts effective pay rates and transitions a payout through approval', async () => {
    const rate = await agent
      .post('/api/v1/payouts/rates')
      .send({ instructorId: 2, ratePerHourPaise: 60000, effectiveFrom: '2026-01-01' });
    expect(rate.status).toBe(201);

    db.prepare(`INSERT INTO instructor_pay_rates (instructor_id, rate_per_hour_paise, effective_from)
               VALUES (2, 50000, '2025-01-01')`).run();

    const calculated = await agent
      .post('/api/v1/payouts/calculate')
      .send({ instructorId: 2, periodStart: '2000-01-01', periodEnd: '2099-12-31' });
    expect(calculated.status).toBe(201);

    const approved = await agent
      .patch(`/api/v1/payouts/${calculated.body.data.id}/status`)
      .send({ status: 'approved' });
    expect(approved.status).toBe(200);

    const paid = await agent
      .patch(`/api/v1/payouts/${calculated.body.data.id}/status`)
      .send({ status: 'paid' });
    expect(paid.status).toBe(200);
  });

  it('calculates completed lesson hours once and prevents duplicate payout lines', async () => {
    db.prepare(`INSERT INTO instructor_pay_rates (instructor_id, rate_per_hour_paise, effective_from)
               VALUES (2, 50000, date('now', '-1 year'))`).run();

    const periodStart = '2000-01-01';
    const periodEnd = '2099-12-31';
    const first = await agent
      .post('/api/v1/payouts/calculate')
      .send({ instructorId: 2, periodStart, periodEnd });
    expect(first.status).toBe(201);
    expect(first.body.data.lines.length).toBe(2);

    const second = await agent
      .post('/api/v1/payouts/calculate')
      .send({ instructorId: 2, periodStart, periodEnd });
    expect(second.status).toBe(201);
    expect(second.body.data.lines.length).toBe(0);
  });
});
