import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { openSqlite } from '../../../../../db/migrate.js';
import { setDbForTest } from '../../../config/db.js';
import { createApp } from '../../../app.js';
import { enqueueNotification } from '../../../shared/notify.js';
import { renderTemplate } from '../providers.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.resolve(__dirname, '../../../../../db/migrations');

describe('Notifications & Provider API', () => {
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

  it('renders templates and enqueues idempotently', () => {
    expect(renderTemplate('Hi {{name}}, due {{date}}', { name: 'Aarav', date: '2026-12-20' })).toBe(
      'Hi Aarav, due 2026-12-20'
    );

    const first = enqueueNotification({
      templateCode: 'lesson_reminder',
      channel: 'whatsapp',
      learnerId: 1,
      entityType: 'lesson',
      entityId: 99,
      payload: { name: 'Aarav' },
    });
    const second = enqueueNotification({
      templateCode: 'lesson_reminder',
      channel: 'whatsapp',
      learnerId: 1,
      entityType: 'lesson',
      entityId: 99,
      payload: { name: 'Aarav' },
    });
    expect(first.inserted).toBe(true);
    expect(second.inserted).toBe(false);
  });

  it('allows staff to dispatch and retry notifications', async () => {
    const agent = request.agent(app);
    await agent.post('/api/v1/auth/login').send({ identifier: 'owner@firstgear.in', password: 'FirstGear@123' });

    const runRes = await agent.post('/api/v1/notifications/run-jobs');
    expect(runRes.status).toBe(200);
    expect(runRes.body.data.jobs.queued).toBeGreaterThanOrEqual(1);
    expect(runRes.body.data.dispatch.sent).toBeGreaterThanOrEqual(1);

    const listRes = await agent.get('/api/v1/notifications');
    expect(listRes.status).toBe(200);
    const firstId = listRes.body.data[0].id;

    const retryRes = await agent.post(`/api/v1/notifications/${firstId}/retry`);
    expect(retryRes.status).toBe(200);
    expect(retryRes.body.data.status).toBe('queued');
  });
});
