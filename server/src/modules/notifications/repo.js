import { getDb } from '../../config/db.js';
import { utcNowSql } from '../../shared/time.js';
import { renderTemplate, sendViaProvider } from './providers.js';

export function listTemplates() {
  return getDb().prepare('SELECT * FROM notification_templates ORDER BY code, channel, language').all();
}

export function upsertTemplate({ code, channel, language, subject, body }) {
  const db = getDb();
  db.prepare(
    `INSERT INTO notification_templates (code, channel, language, subject, body)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(code, channel, language) DO UPDATE SET subject = excluded.subject, body = excluded.body`
  ).run(code, channel, language, subject || null, body);
  return db
    .prepare('SELECT * FROM notification_templates WHERE code = ? AND channel = ? AND language = ?')
    .get(code, channel, language);
}

export function listNotifications({ status, limit = 100 }) {
  const db = getDb();
  const where = status ? 'WHERE n.status = ?' : '';
  const params = status ? [status, limit] : [limit];
  return db
    .prepare(
      `SELECT n.*, l.full_name AS learner_name, l.phone AS learner_phone, u.full_name AS user_name
       FROM notifications n
       LEFT JOIN learners l ON l.id = n.learner_id
       LEFT JOIN users u ON u.id = n.user_id
       ${where}
       ORDER BY n.created_at DESC LIMIT ?`
    )
    .all(...params);
}

export async function dispatchQueuedNotifications() {
  const db = getDb();
  const due = db
    .prepare(
      `SELECT n.*, l.phone AS learner_phone, l.email AS learner_email, u.phone AS user_phone, u.email AS user_email
       FROM notifications n
       LEFT JOIN learners l ON l.id = n.learner_id
       LEFT JOIN users u ON u.id = n.user_id
       WHERE n.status = 'queued' AND n.scheduled_for <= ?
       ORDER BY n.scheduled_for ASC LIMIT 50`
    )
    .all(utcNowSql());

  const tplStmt = db.prepare(
    "SELECT subject, body FROM notification_templates WHERE code = ? AND channel = ? AND language = 'en' LIMIT 1"
  );
  const markSent = db.prepare("UPDATE notifications SET status = 'sent', sent_at = ?, error = NULL WHERE id = ?");
  const markFailed = db.prepare("UPDATE notifications SET status = 'failed', error = ? WHERE id = ?");

  let sentCount = 0;
  let failedCount = 0;

  for (const row of due) {
    try {
      const tpl = tplStmt.get(row.template_code, row.channel);
      const payload = JSON.parse(row.payload || '{}');
      const message = renderTemplate(tpl?.body, payload);
      const recipient =
        row.channel === 'email'
          ? row.learner_email || row.user_email || 'unknown@firstgear.in'
          : row.learner_phone || row.user_phone || 'unknown';

      await sendViaProvider(row.channel, { recipient, subject: tpl?.subject, message, row });
      markSent.run(utcNowSql(), row.id);
      sentCount += 1;
    } catch (err) {
      markFailed.run(String(err?.message || err), row.id);
      failedCount += 1;
    }
  }

  return { processed: due.length, sent: sentCount, failed: failedCount };
}

export function retryNotification(id) {
  const db = getDb();
  const row = db.prepare('SELECT * FROM notifications WHERE id = ?').get(id);
  if (!row) return null;
  db.prepare("UPDATE notifications SET status = 'queued', error = NULL, scheduled_for = ? WHERE id = ?").run(
    utcNowSql(),
    id
  );
  return db.prepare('SELECT * FROM notifications WHERE id = ?').get(id);
}
