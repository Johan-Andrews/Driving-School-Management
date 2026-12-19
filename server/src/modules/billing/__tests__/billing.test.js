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

  it('charges a refresher lesson at the GST-inclusive price', async () => {
    db.prepare(`
      INSERT INTO enrollments (id, learner_id, course_id, status, fee_agreed_paise, extra_lesson_price_paise, lessons_included)
      VALUES (3, 1, 4, 'active', 70000, 70000, NULL)
    `).run();
    db.prepare(`
      INSERT INTO lessons (id, enrollment_id, learner_id, instructor_id, kind, status, start_at, end_at)
      VALUES (30, 3, 1, 1, 'refresher', 'completed', '2027-01-10 03:30:00', '2027-01-10 04:30:00')
    `).run();

    const charged = await agent.post('/api/v1/billing/refresher-lessons/30');
    expect(charged.status).toBe(201);

    const detail = await agent.get(`/api/v1/billing/invoices/${charged.body.data.id}`);
    expect(detail.status).toBe(200);
    expect(detail.body.data.items.some((item) => item.item_type === 'refresher_lesson')).toBe(true);
  });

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

  it('adds government and licence fees while keeping government fees outside GST', async () => {
    db.prepare(`
      INSERT INTO enrollments (id, learner_id, course_id, status, fee_agreed_paise, extra_lesson_price_paise, lessons_included)
      VALUES (3, 1, 1, 'active', 350000, 25000, 10)
    `).run();

    const invoiceRes = await agent.post('/api/v1/billing/invoices/enrollment/3');
    expect(invoiceRes.status).toBe(201);

    const government = await agent
      .post(`/api/v1/billing/invoices/${invoiceRes.body.data.id}/fees`)
      .send({ itemType: 'government_fee', description: 'LL and RTO government fee', amountPaise: 40000 });
    expect(government.status).toBe(201);

    const licence = await agent
      .post(`/api/v1/billing/invoices/${invoiceRes.body.data.id}/fees`)
      .send({ itemType: 'licence_service_fee', description: 'Licence documentation service', amountPaise: 30000 });
    expect(licence.status).toBe(201);

    const detail = await agent.get(`/api/v1/billing/invoices/${invoiceRes.body.data.id}`);
    expect(detail.status).toBe(200);
    expect(detail.body.data.government_fees_total_paise).toBe(40000);
    expect(detail.body.data.items.find((item) => item.is_government_fee === 1).gst_rate_pct).toBe(0);
  });

  it('lists invoices with learner and balance information', async () => {
    const response = await agent.get('/api/v1/billing/invoices');
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body.data)).toBe(true);
    expect(response.body.data.length).toBeGreaterThanOrEqual(2);
  });

  it('rejects payment when the invoice is fully paid', async () => {
    db.prepare(`
      INSERT INTO enrollments (id, learner_id, course_id, status, fee_agreed_paise, extra_lesson_price_paise, lessons_included)
      VALUES (3, 1, 1, 'active', 350000, 25000, 10)
    `).run();

    const invoiceRes = await agent.post('/api/v1/billing/invoices/enrollment/3');
    expect(invoiceRes.status).toBe(201);

    const paid = await agent
      .post(`/api/v1/billing/invoices/${invoiceRes.body.data.id}/payments`)
      .send({ amountPaise: 350000, method: 'upi' });
    expect(paid.status).toBe(201);

    const blocked = await agent
      .post(`/api/v1/billing/invoices/${invoiceRes.body.data.id}/payments`)
      .send({ amountPaise: 1000, method: 'upi' });
    expect(blocked.status).toBe(409);
    expect(blocked.body.error.message).toBe('This invoice is already paid');

    const fee = await agent
      .post(`/api/v1/billing/invoices/${invoiceRes.body.data.id}/fees`)
      .send({ itemType: 'government_fee', description: 'Late government fee', amountPaise: 40000 });
    expect(fee.status).toBe(201);

    const detail = await agent.get(`/api/v1/billing/invoices/${invoiceRes.body.data.id}`);
    expect(detail.body.data.status).toBe('partially_paid');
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
