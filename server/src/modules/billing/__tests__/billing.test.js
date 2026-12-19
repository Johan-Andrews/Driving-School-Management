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

describe('Billing API', () => {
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

  it('creates payment schedules, refunds a payment and charges an extra lesson', async () => {
    db.prepare(`
      INSERT INTO enrollments (id, learner_id, course_id, status, fee_agreed_paise, extra_lesson_price_paise, lessons_included)
      VALUES (3, 1, 1, 'active', 350000, 25000, 10)
    `).run();

    const invoiceRes = await agent.post('/api/v1/billing/invoices/enrollment/3');
    expect(invoiceRes.status).toBe(201);

    const schedule = await agent
      .post(`/api/v1/billing/invoices/${invoiceRes.body.data.id}/schedule`)
      .send({ label: 'Half now', amountPaise: 175000, dueOn: '2026-12-20', dueMilestone: 'joining' });
    expect(schedule.status).toBe(201);

    const payment = await agent
      .post(`/api/v1/billing/invoices/${invoiceRes.body.data.id}/payments`)
      .send({ amountPaise: 175000, method: 'upi', referenceNo: 'UPI-SCHEDULE' });
    expect(payment.status).toBe(201);

    const refund = await agent
      .post(`/api/v1/billing/payments/${payment.body.data.id}/refunds`)
      .send({ amountPaise: 50000, reason: 'Lesson cancelled' });
    expect(refund.status).toBe(201);

    const extra = await agent.post('/api/v1/billing/extra-lessons/1');
    expect(extra.status).toBe(201);
  });

  it('creates a GST-inclusive course invoice and records a partial payment', async () => {
    db.prepare(`
      INSERT INTO enrollments (id, learner_id, course_id, status, fee_agreed_paise, extra_lesson_price_paise, lessons_included)
      VALUES (3, 1, 1, 'active', 350000, 25000, 10)
    `).run();

    const invoiceRes = await agent.post('/api/v1/billing/invoices/enrollment/3');
    expect(invoiceRes.status).toBe(201);

    const invoice = invoiceRes.body.data;
    expect(invoice.invoice_no).toMatch(/^FG\/\d{4}-\d{2}\//);
    expect(invoice.total_paise).toBe(350000);
    expect(invoice.gst_total_paise).toBeGreaterThan(0);

    const paymentRes = await agent
      .post(`/api/v1/billing/invoices/${invoice.id}/payments`)
      .send({ amountPaise: 175000, method: 'upi', referenceNo: 'UPI123' });
    expect(paymentRes.status).toBe(201);

    const balance = db.prepare('SELECT * FROM v_invoice_balance WHERE invoice_id = ?').get(invoice.id);
    expect(balance.paid_paise).toBe(175000);
    expect(balance.balance_paise).toBe(175000);
  });
});
