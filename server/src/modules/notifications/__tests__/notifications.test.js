import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { openSqlite } from '../../../../../db/migrate.js';
import { setDbForTest } from '../../../config/db.js';
import { createApp } from '../../../app.js';
import { enqueueNotification } from '../../../shared/notify.js';
import {
  registerNotificationProvider,
  renderTemplate,
  resetDefaultProviders,
  validateTemplatePlaceholders,
} from '../providers.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.resolve(__dirname, '../../../../../db/migrations');

function setupDb() {
  const db = openSqlite(':memory:');
  for (const file of [
    '001_schema.sql',
    '002_seed.sql',
    '003_member_d_fields.sql',
    '004_dev_data.sql',
    '006_users_id_number_and_deleted.sql',
    '007_enquiry_followup_template.sql',
    '008_notifications_system.sql',
    '009_custom_notification_template.sql',
    '011_notifications_messaging.sql',
  ]) {
    db.exec(fs.readFileSync(path.join(migrationsDir, file), 'utf8'));
  }
  return db;
}

describe('Notifications & Provider API', () => {
  let db;
  let app;
  const savedEnv = { ...process.env };

  beforeEach(async () => {
    resetDefaultProviders();
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_FROM;
    delete process.env.WHATSAPP_PHONE_NUMBER_ID;
    delete process.env.WHATSAPP_ACCESS_TOKEN;
    delete process.env.WHATSAPP_APP_SECRET;
    delete process.env.WHATSAPP_VERIFY_TOKEN;
    delete process.env.TWILIO_ACCOUNT_SID;
    delete process.env.SMS_WEBHOOK_URL;
    delete process.env.PUSH_WEBHOOK_URL;

    db = setupDb();
    setDbForTest(db);
    app = await createApp();
  });

  afterEach(() => {
    resetDefaultProviders();
    for (const k of Object.keys(process.env)) {
      if (!(k in savedEnv)) delete process.env[k];
    }
    Object.assign(process.env, savedEnv);
    db.close();
  });

  async function loginAs(identifier) {
    const agent = request.agent(app);
    const res = await agent.post('/api/v1/auth/login').send({ identifier, password: 'FirstGear@123' });
    expect(res.status).toBe(200);
    return agent;
  }

  it('validates template placeholders, renders variables, and prevents duplicates', () => {
    expect(renderTemplate('Hi {{name}}, due {{date}}', { name: 'Aarav', date: '2026-12-20' })).toBe(
      'Hi Aarav, due 2026-12-20'
    );
    expect(validateTemplatePlaceholders('Hi {{name}}, at {{time}}').valid).toBe(true);
    expect(validateTemplatePlaceholders('Bad {{Invalid-Key}}').valid).toBe(false);
    expect(validateTemplatePlaceholders('Unbalanced {{name').valid).toBe(false);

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
    expect(second.skippedDuplicate).toBe(true);

    // Learner user_id should be automatically resolved from learners.user_id (Aarav = user 5)
    const row = db.prepare('SELECT user_id, status, action_url FROM notifications WHERE id = ?').get(first.id);
    expect(row.user_id).toBe(5);
    expect(row.status).toBe('queued');
    expect(row.action_url).toBe('/scheduling/book');
  });

  it('keeps external notifications queued when providers are not configured (no fake delivery)', async () => {
    const owner = await loginAs('owner@firstgear.in');

    const statusRes = await owner.get('/api/v1/notifications/providers/status');
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.in_app.configured).toBe(true);
    expect(statusRes.body.data.email.configured).toBe(false);
    expect(statusRes.body.data.whatsapp.configured).toBe(false);
    expect(statusRes.body.data.sms.configured).toBe(false);

    const runRes = await owner.post('/api/v1/notifications/run-jobs');
    expect(runRes.status).toBe(200);
    expect(runRes.body.data.jobs.queued).toBeGreaterThanOrEqual(1);
    // Nothing externally sent without credentials!
    expect(runRes.body.data.dispatch.sent).toBe(0);
    expect(runRes.body.data.dispatch.skippedUnconfigured).toBeGreaterThanOrEqual(1);

    const queuedWa = await owner.get('/api/v1/notifications?status=queued&channel=whatsapp');
    expect(queuedWa.status).toBe(200);
    expect(queuedWa.body.data.length).toBeGreaterThanOrEqual(1);
    expect(queuedWa.body.data[0].error).toContain('not configured');

    // Re-running jobs should count skipped duplicates and insert 0 new rows
    const secondRun = await owner.post('/api/v1/notifications/run-jobs');
    expect(secondRun.status).toBe(200);
    expect(secondRun.body.data.jobs.queued).toBe(0);
    expect(secondRun.body.data.jobs.skippedDuplicates).toBeGreaterThanOrEqual(1);
  });

  it('dispatches via mocked provider as sent, confirms delivered via HMAC webhook, and handles failures/retries/cancel', async () => {
    process.env.WHATSAPP_APP_SECRET = 'test-secret-123';
    process.env.WHATSAPP_VERIFY_TOKEN = 'verify-me-123';

    const sentMessages = [];
    registerNotificationProvider('whatsapp', async (args) => {
      sentMessages.push(args);
      return { accepted: true, delivered: false, providerMessageId: 'wamid.TEST123' };
    });

    const owner = await loginAs('owner@firstgear.in');

    // Verify webhook GET challenge
    const badChallenge = await request(app).get(
      '/api/v1/notifications/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=1234'
    );
    expect(badChallenge.status).toBe(403);
    const okChallenge = await request(app).get(
      '/api/v1/notifications/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=verify-me-123&hub.challenge=hello'
    );
    expect(okChallenge.status).toBe(200);
    expect(okChallenge.text).toBe('hello');

    const queued = enqueueNotification({
      templateCode: 'payment_due',
      channel: 'whatsapp',
      learnerId: 1,
      entityType: 'manual_wa',
      entityId: 1,
      payload: { name: 'Aarav', amount: '500.00', date: '2026-12-30' },
    });

    // Dispatch -> status must be 'sent', NOT 'delivered'!
    const dispatchRes = await owner.post('/api/v1/notifications/dispatch');
    expect(dispatchRes.status).toBe(200);
    expect(dispatchRes.body.data.sent).toBe(1);
    expect(sentMessages.length).toBe(1);

    let row = db.prepare('SELECT status, delivered_at, provider_message_id FROM notifications WHERE id = ?').get(queued.id);
    expect(row.status).toBe('sent');
    expect(row.delivered_at).toBeNull();
    expect(row.provider_message_id).toBe('wamid.TEST123');

    // Webhook with invalid signature -> 401
    const webhookBody = {
      entry: [
        {
          changes: [
            {
              value: {
                statuses: [{ id: 'wamid.TEST123', status: 'delivered' }],
                messages: [{ id: 'wamid.IN1', from: '919822000005', text: { body: 'CANCEL PLEASE' }, timestamp: '123456' }],
              },
            },
          ],
        },
      ],
    };
    const invalidSigRes = await request(app)
      .post('/api/v1/notifications/webhooks/whatsapp')
      .set('X-Hub-Signature-256', 'sha256=deadbeef')
      .send(webhookBody);
    expect(invalidSigRes.status).toBe(401);

    // Valid HMAC signature -> marks delivered and logs reply separately in audit_log
    const raw = JSON.stringify(webhookBody);
    const sig = 'sha256=' + crypto.createHmac('sha256', 'test-secret-123').update(raw).digest('hex');
    const validRes = await request(app)
      .post('/api/v1/notifications/webhooks/whatsapp')
      .set('Content-Type', 'application/json')
      .set('X-Hub-Signature-256', sig)
      .send(raw);
    expect(validRes.status).toBe(200);
    expect(validRes.body.data.receiptsUpdated).toBe(1);
    expect(validRes.body.data.repliesLogged).toBe(1);

    row = db.prepare('SELECT status, delivered_at FROM notifications WHERE id = ?').get(queued.id);
    expect(row.status).toBe('delivered');
    expect(row.delivered_at).toBeTruthy();

    const replyAudit = db.prepare("SELECT * FROM audit_log WHERE action = 'whatsapp.incoming_reply'").get();
    expect(replyAudit).toBeTruthy();

    // Failing provider -> backoff -> failed on maxAttempts -> retry -> cancel
    registerNotificationProvider('whatsapp', async () => {
      throw new Error('Gateway 503');
    });
    const failNotif = enqueueNotification({
      templateCode: 'payment_due',
      channel: 'whatsapp',
      learnerId: 1,
      entityType: 'manual_fail',
      entityId: 2,
      maxAttempts: 2,
      payload: { name: 'Aarav', amount: '100.00', date: '2026-12-31' },
    });

    const d1 = await owner.post('/api/v1/notifications/dispatch');
    expect(d1.body.data.retrying).toBe(1);
    expect(db.prepare('SELECT status, attempts FROM notifications WHERE id = ?').get(failNotif.id)).toMatchObject({
      status: 'queued',
      attempts: 1,
    });

    const d2 = await owner.post('/api/v1/notifications/dispatch');
    expect(d2.body.data.failed).toBe(1);
    expect(db.prepare('SELECT status, error FROM notifications WHERE id = ?').get(failNotif.id)).toMatchObject({
      status: 'failed',
      error: 'Gateway 503',
    });

    // Retry resets to queued
    const retryRes = await owner.post(`/api/v1/notifications/${failNotif.id}/retry`);
    expect(retryRes.status).toBe(200);
    expect(retryRes.body.data.status).toBe('queued');
    expect(retryRes.body.data.attempts).toBe(0);

    // Cancel queued notification
    const cancelRes = await owner.post(`/api/v1/notifications/${failNotif.id}/cancel`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.status).toBe('cancelled');
  });

  it('enforces strict RBAC for owner management, office staff inbox, and learner privacy', async () => {
    const owner = await loginAs('owner@firstgear.in');
    const office = await loginAs('office@firstgear.in');
    const aarav = await loginAs('aarav@example.com');
    const priya = await loginAs('priya@example.com');

    // Run reminder jobs -> populates in_app notifications for learners, office staff, and owner
    await owner.post('/api/v1/notifications/run-jobs');

    // Office staff MUST be blocked from owner-only global management & templates
    expect((await office.get('/api/v1/notifications')).status).toBe(403);
    expect((await office.get('/api/v1/notifications/templates')).status).toBe(403);
    expect((await office.get('/api/v1/notifications/providers/status')).status).toBe(403);
    expect((await office.post('/api/v1/notifications/run-jobs')).status).toBe(403);
    expect(
      (
        await office.put('/api/v1/notifications/templates').send({
          code: 'custom_alert',
          channel: 'in_app',
          language: 'en',
          body: 'Hello {{name}}',
        })
      ).status
    ).toBe(403);

    // Office staff CAN read and manage their own inbox
    const officeInbox = await office.get('/api/v1/notifications/inbox');
    expect(officeInbox.status).toBe(200);
    expect(officeInbox.body.data.length).toBeGreaterThanOrEqual(1);
    expect((await office.get('/api/v1/notifications/inbox?filter=invalid')).status).toBe(400);

    // Learner Aarav sees ONLY Aarav's own notifications
    const aaravInbox = await aarav.get('/api/v1/notifications/inbox?filter=unread');
    expect(aaravInbox.status).toBe(200);
    expect(aaravInbox.body.data.length).toBeGreaterThanOrEqual(1);
    const aaravNotifId = aaravInbox.body.data[0].id;

    // Learner Priya MUST get 403 trying to mark Aarav's notification as read
    const priyaHack = await priya.patch(`/api/v1/notifications/inbox/${aaravNotifId}/read`);
    expect(priyaHack.status).toBe(403);

    // Learner Aarav marks one read, then marks all read
    const readOne = await aarav.patch(`/api/v1/notifications/inbox/${aaravNotifId}/read`);
    expect(readOne.status).toBe(200);
    expect(readOne.body.data.notification.read_at).toBeTruthy();

    const readAll = await aarav.post('/api/v1/notifications/inbox/read-all');
    expect(readAll.status).toBe(200);
    const countAfter = await aarav.get('/api/v1/notifications/inbox/unread-count');
    expect(countAfter.body.data.unreadCount).toBe(0);

    // Owner validates placeholders when saving template
    const badTpl = await owner.put('/api/v1/notifications/templates').send({
      code: 'custom_alert',
      channel: 'whatsapp',
      language: 'en',
      body: 'Bad {{Unclosed',
    });
    expect(badTpl.status).toBe(400);

    const okTpl = await owner.put('/api/v1/notifications/templates').send({
      code: 'custom_alert',
      channel: 'whatsapp',
      language: 'mr',
      body: 'Namaskar {{name}}',
    });
    expect(okTpl.status).toBe(200);
    expect(okTpl.body.data.placeholders).toEqual(['name']);
  });

  it('supports owner, office_staff, and instructor sending notifications and learner replying', async () => {
    const owner = await loginAs('owner@firstgear.in');
    const office = await loginAs('office@firstgear.in');
    const instructor = await loginAs('anjali@firstgear.in');
    const aarav = await loginAs('aarav@example.com');
    const priya = await loginAs('priya@example.com');

    // Aarav is user id 5; learners cannot list recipients or send notifications
    expect((await aarav.get('/api/v1/notifications/recipients')).status).toBe(403);
    expect(
      (
        await aarav.post('/api/v1/notifications/send').send({
          recipientUserIds: [1],
          title: 'Test',
          message: 'Blocked',
        })
      ).status
    ).toBe(403);

    // Owner, office staff, and instructor can fetch recipients and send to Aarav
    const recRes = await instructor.get('/api/v1/notifications/recipients?role=learner');
    expect(recRes.status).toBe(200);
    const aaravRec = recRes.body.data.find((u) => u.email === 'aarav@example.com');
    expect(aaravRec).toBeTruthy();

    const s1 = await owner.post('/api/v1/notifications/send').send({
      recipientUserIds: [aaravRec.id],
      title: 'Welcome from Owner',
      message: 'Please bring your ID tomorrow.',
      channel: 'in_app',
    });
    expect(s1.status).toBe(200);
    expect(s1.body.data.sent).toBe(1);

    const s2 = await office.post('/api/v1/notifications/send').send({
      recipientUserIds: [aaravRec.id],
      title: 'Fee Receipt Ready',
      message: 'Collect your receipt at the desk.',
      channel: 'in_app',
    });
    expect(s2.status).toBe(200);
    expect(s2.body.data.sent).toBe(1);

    const s3 = await instructor.post('/api/v1/notifications/send').send({
      recipientUserIds: [aaravRec.id],
      title: 'Pickup Location',
      message: 'I will pick you up at Gate 2.',
      channel: 'in_app',
    });
    expect(s3.status).toBe(200);
    expect(s3.body.data.sent).toBe(1);

    // Aarav receives all three with sender info
    const aaravInbox = await aarav.get('/api/v1/notifications/inbox');
    expect(aaravInbox.status).toBe(200);
    const titles = aaravInbox.body.data.map((n) => n.title);
    expect(titles).toContain('Welcome from Owner');
    expect(titles).toContain('Fee Receipt Ready');
    expect(titles).toContain('Pickup Location');

    const instMsg = aaravInbox.body.data.find((n) => n.title === 'Pickup Location');
    expect(instMsg.sender_role).toBe('instructor');

    // Priya MUST get 403 trying to reply to Aarav's notification
    const priyaReply = await priya
      .post(`/api/v1/notifications/${instMsg.id}/reply`)
      .send({ message: 'Snooping reply' });
    expect(priyaReply.status).toBe(403);

    // Aarav replies to instructor's notification
    const aaravReply = await aarav
      .post(`/api/v1/notifications/${instMsg.id}/reply`)
      .send({ message: 'Got it, I will be at Gate 2!' });
    expect(aaravReply.status).toBe(200);
    expect(aaravReply.body.data.reply.message).toBe('Got it, I will be at Gate 2!');

    // Instructor sees Aarav's reply in their inbox
    const instInbox = await instructor.get('/api/v1/notifications/inbox');
    expect(instInbox.status).toBe(200);
    const receivedReply = instInbox.body.data.find(
      (n) => n.message === 'Got it, I will be at Gate 2!'
    );
    expect(receivedReply).toBeTruthy();
    expect(receivedReply.sender_role).toBe('learner');

    // Instructor sees reply in sent thread too
    const instSent = await instructor.get('/api/v1/notifications/sent');
    expect(instSent.status).toBe(200);
    const sentPickup = instSent.body.data.find((n) => n.title === 'Pickup Location');
    expect(sentPickup.replies.length).toBe(1);
    expect(sentPickup.replies[0].message).toBe('Got it, I will be at Gate 2!');
  });
});
