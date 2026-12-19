import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { openSqlite } from '../migrate.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.resolve(__dirname, '../migrations');

function createTestDb() {
  const db = openSqlite(':memory:');
  for (const file of ['001_schema.sql', '002_seed.sql', '003_member_d_fields.sql', '004_dev_data.sql']) {
    db.exec(fs.readFileSync(path.join(migrationsDir, file), 'utf8'));
  }
  return db;
}

describe('SQLite database business rules', () => {
  let db;
  beforeEach(() => {
    db = createTestDb();
  });
  afterEach(() => {
    db.close();
  });

  it('rejects double-booking an instructor or vehicle or learner', () => {
    // 2026-12-28 is a Monday (weekday 1); 03:30 UTC = 09:00 IST (inside both shifts)
    db.prepare(
      `INSERT INTO lessons (enrollment_id, learner_id, instructor_id, vehicle_id, kind, status, start_at, end_at)
       VALUES (1, 1, 2, 1, 'driving', 'scheduled', '2026-12-28 03:30:00', '2026-12-28 04:15:00')`
    ).run();

    // Same instructor (2), different learner (2) and vehicle (2)
    expect(() =>
      db
        .prepare(
          `INSERT INTO lessons (enrollment_id, learner_id, instructor_id, vehicle_id, kind, status, start_at, end_at)
           VALUES (2, 2, 2, 2, 'driving', 'scheduled', '2026-12-28 03:45:00', '2026-12-28 04:30:00')`
        )
        .run()
    ).toThrow(/lesson_slots/);

    // Same vehicle (1), different instructor (1) and learner (2)
    expect(() =>
      db
        .prepare(
          `INSERT INTO lessons (enrollment_id, learner_id, instructor_id, vehicle_id, kind, status, start_at, end_at)
           VALUES (2, 2, 1, 1, 'driving', 'scheduled', '2026-12-28 03:30:00', '2026-12-28 04:15:00')`
        )
        .run()
    ).toThrow(/lesson_slots/);
  });

  it('rejects booking outside instructor shift', () => {
    // Instructor 1 works 06:00-14:00 IST; 11:00 UTC = 16:30 IST (outside shift)
    expect(() =>
      db
        .prepare(
          `INSERT INTO lessons (enrollment_id, learner_id, instructor_id, vehicle_id, kind, status, start_at, end_at)
           VALUES (2, 2, 1, 2, 'driving', 'scheduled', '2026-12-28 11:00:00', '2026-12-28 11:45:00')`
        )
        .run()
    ).toThrow(/INSTRUCTOR_NOT_ON_SHIFT/);
  });

  it('rejects booking a vehicle in downtime', () => {
    db.prepare(
      `INSERT INTO vehicle_downtime (vehicle_id, start_at, end_at, reason)
       VALUES (1, '2026-12-28 00:00:00', '2026-12-29 00:00:00', 'Clutch repair')`
    ).run();

    expect(() =>
      db
        .prepare(
          `INSERT INTO lessons (enrollment_id, learner_id, instructor_id, vehicle_id, kind, status, start_at, end_at)
           VALUES (1, 1, 2, 1, 'driving', 'scheduled', '2026-12-28 03:30:00', '2026-12-28 04:15:00')`
        )
        .run()
    ).toThrow(/VEHICLE_UNAVAILABLE/);
  });

  it('rejects DL test booking before 30-day wait after LL issue', () => {
    // Learner 2 has ll_applied; give them an LL issued today
    const today = new Date().toISOString().slice(0, 10);
    db.prepare("UPDATE licence_applications SET stage = 'll_issued', ll_issued_on = ? WHERE id = 2").run(today);

    // Booking DL test 5 days from today must fail
    const soon = new Date(Date.now() + 5 * 86400 * 1000).toISOString().replace('T', ' ').slice(0, 19);
    expect(() =>
      db
        .prepare(
          `INSERT INTO rto_appointments (application_id, appt_type, attempt_no, scheduled_at, status)
           VALUES (2, 'dl_test', 1, ?, 'booked')`
        )
        .run(soon)
    ).toThrow(/TEST_BEFORE_EARLIEST_DATE/);
  });
});
