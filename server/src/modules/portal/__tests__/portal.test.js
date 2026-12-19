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

describe('Learner & Guardian Portal API', () => {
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

  it('returns learner overview without leaking private_note', async () => {
    const agent = request.agent(app);
    await agent.post('/api/v1/auth/login').send({ identifier: 'aarav@example.com', password: 'FirstGear@123' });

    const res = await agent.get('/api/v1/portal/overview');
    expect(res.status).toBe(200);
    const snap = res.body.data.learners[0];
    expect(snap.learner.full_name).toBe('Aarav Sharma');
    expect(snap.enrollments.length).toBe(1);
    expect(snap.lessons.length).toBeGreaterThan(0);
    for (const lesson of snap.lessons) {
      expect(lesson).not.toHaveProperty('private_note');
    }
  });

  it('allows a learner to pay only their own outstanding invoice', async () => {
    const agent = request.agent(app);
    await agent.post('/api/v1/auth/login').send({ identifier: 'aarav@example.com', password: 'FirstGear@123' });

    const ownPayment = await agent
      .post('/api/v1/billing/invoices/1/pay-now')
      .send({ amountPaise: 10000, referenceNo: 'UPI-DEMO' });
    expect(ownPayment.status).toBe(201);

    const balance = db.prepare('SELECT * FROM v_invoice_balance WHERE invoice_id = 1').get();
    expect(balance.balance_paise).toBe(515000);

    const denied = await agent
      .post('/api/v1/billing/invoices/2/pay-now')
      .send({ amountPaise: 10000 });
    expect(denied.status).toBe(403);
  });

  it('returns linked learner overview for guardian', async () => {
    const agent = request.agent(app);
    await agent
      .post('/api/v1/auth/login')
      .send({ identifier: 'suresh.parent@example.com', password: 'FirstGear@123' });

    const res = await agent.get('/api/v1/portal/overview');
    expect(res.status).toBe(200);
    expect(res.body.data.learners.length).toBe(1);
    expect(res.body.data.learners[0].learner.full_name).toBe('Aarav Sharma');
  });
});
