import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { openSqlite } from '../../../../db/migrate.js';
import { setDbForTest } from '../../config/db.js';
import { runAllReminderJobs } from '../index.js';
import {
  dispatchQueuedNotifications,
} from '../../modules/notifications/repo.js';
import {
  registerNotificationProvider,
  resetDefaultProviders,
} from '../../modules/notifications/providers.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.resolve(__dirname, '../../../../db/migrations');

describe('Scheduled reminder jobs', () => {
  let db;

  beforeEach(() => {
    resetDefaultProviders();
    db = openSqlite(':memory:');
    for (const file of [
      '001_schema.sql',
      '002_seed.sql',
      '003_member_d_fields.sql',
      '004_dev_data.sql',
      '007_enquiry_followup_template.sql',
      '008_notifications_system.sql',
    ]) {
      db.exec(fs.readFileSync(path.join(migrationsDir, file), 'utf8'));
    }
    setDbForTest(db);
  });

  afterEach(() => {
    resetDefaultProviders();
    db.close();
  });

  it('queues all 7 reminder job types, separates vehicle docs & service, delivers in_app immediately, and is idempotent', async () => {
    // Mock external providers to accept messages
    registerNotificationProvider('whatsapp', async () => ({
      accepted: true,
      delivered: false,
      providerMessageId: `wa-${Math.random().toString(36).slice(2)}`,
    }));
    registerNotificationProvider('email', async () => ({
      accepted: true,
      delivered: false,
      providerMessageId: `em-${Math.random().toString(36).slice(2)}`,
    }));

    // Add open enquiry due for follow-up
    db.prepare(
      `INSERT INTO enquiries (learner_id, source, status, next_follow_up_at)
       VALUES (1, 'call', 'new', datetime('now', '+2 hours'))`
    ).run();

    // Add expiring PUC document and due service on Car 1 (vehicle_id = 1)
    db.prepare(
      `INSERT INTO vehicle_documents (vehicle_id, doc_type, doc_number, issued_on, expires_on, cost_paise)
       VALUES (1, 'puc', 'PUC-CAR1-2026', date('now', '-300 days'), date('now', '+5 days'), 15000)`
    ).run();
    db.prepare(
      `INSERT INTO vehicle_maintenance (vehicle_id, kind, status, performed_on, next_due_on, cost_paise)
       VALUES (1, 'service', 'done', date('now', '-170 days'), date('now', '+5 days'), 350000)`
    ).run();

    // Add expiring LL alert for learner 2
    db.prepare(
      `UPDATE licence_applications SET stage = 'll_issued', ll_issued_on = date('now', '-165 days') WHERE id = 2`
    ).run();

    const first = runAllReminderJobs();
    expect(first.byJob.licenceExpiry).toBeGreaterThanOrEqual(1);
    expect(first.byJob.testEligible).toBeGreaterThanOrEqual(1);
    expect(first.byJob.vehicleDocs).toBeGreaterThanOrEqual(2);
    expect(first.byJob.vehicleService).toBeGreaterThanOrEqual(2);
    expect(first.byJob.payments).toBeGreaterThanOrEqual(1);
    expect(first.byJob.enquiries).toBeGreaterThanOrEqual(2);

    // Confirm Car 1 has distinct vehicle alerts (insurance, puc, service)
    const car1Entities = db
      .prepare("SELECT DISTINCT entity_type FROM notifications WHERE entity_id = 1 AND entity_type LIKE 'vehicle:%'")
      .all()
      .map((r) => r.entity_type);
    expect(car1Entities).toContain('vehicle:document:insurance');
    expect(car1Entities).toContain('vehicle:document:puc');
    expect(car1Entities).toContain('vehicle:service');

    // in_app notifications should already be delivered immediately
    const inAppDelivered = db
      .prepare("SELECT COUNT(*) AS c FROM notifications WHERE channel = 'in_app' AND status = 'delivered'")
      .get().c;
    expect(inAppDelivered).toBeGreaterThanOrEqual(1);

    // External queued rows dispatch as 'sent' (not 'delivered')
    const dispatch = await dispatchQueuedNotifications();
    expect(dispatch.failed).toBe(0);
    expect(dispatch.sent).toBeGreaterThanOrEqual(1);

    // Re-running must create 0 duplicates and report skippedDuplicates
    const second = runAllReminderJobs();
    expect(second.queued).toBe(0);
    expect(second.skippedDuplicates).toBeGreaterThan(0);
  });

  it('respects school_settings.reminder_hours_before for lesson reminders', () => {
    db.prepare('DELETE FROM lessons WHERE id IN (3, 6, 7)').run();
    const futureDate = new Date(Date.now() + 60 * 60 * 1000 * 60).toISOString().slice(0, 10);
    db.prepare(
      `INSERT INTO lessons (enrollment_id, learner_id, instructor_id, vehicle_id, kind, status, start_at, end_at)
       VALUES (1, 1, 2, 1, 'driving', 'scheduled', ?, ?)`
    ).run(`${futureDate} 03:30:00`, `${futureDate} 04:15:00`);

    db.prepare("UPDATE school_settings SET value = '24' WHERE key = 'reminder_hours_before'").run();
    expect(runAllReminderJobs().byJob.lessons).toBe(0);

    db.prepare("UPDATE school_settings SET value = '72' WHERE key = 'reminder_hours_before'").run();
    expect(runAllReminderJobs().byJob.lessons).toBe(2); // 1 in_app + 1 whatsapp
  });
});
