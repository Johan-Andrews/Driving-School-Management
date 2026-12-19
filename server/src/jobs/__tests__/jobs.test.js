import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { openSqlite } from '../../../../db/migrate.js';
import { setDbForTest } from '../../config/db.js';
import { runAllReminderJobs } from '../index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.resolve(__dirname, '../../../../db/migrations');

describe('Scheduled reminder jobs', () => {
  let db;

  beforeEach(() => {
    db = openSqlite(':memory:');
    for (const file of ['001_schema.sql', '002_seed.sql', '003_member_d_fields.sql', '004_dev_data.sql']) {
      db.exec(fs.readFileSync(path.join(migrationsDir, file), 'utf8'));
    }
    setDbForTest(db);
  });

  afterEach(() => {
    db.close();
  });

  it('queues reminders on first run and is idempotent on re-run', () => {
    // Add an open enquiry due for follow-up
    db.prepare(
      `INSERT INTO enquiries (learner_id, source, status, next_follow_up_at)
       VALUES (1, 'call', 'new', datetime('now', '+2 hours'))`
    ).run();

    const first = runAllReminderJobs();
    expect(first.queued).toBeGreaterThanOrEqual(3);

    const second = runAllReminderJobs();
    expect(second.queued).toBe(0);
  });
});
