import { getDb } from '../../config/db.js';
import { utcNowSql } from '../../shared/time.js';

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

export function dispatchQueuedNotifications() {
  const db = getDb();
  const due = db
    .prepare("SELECT * FROM notifications WHERE status = 'queued' AND scheduled_for <= ? ORDER BY scheduled_for ASC LIMIT 50")
    .all(utcNowSql());

  const markSent = db.prepare("UPDATE notifications SET status = 'sent', sent_at = ? WHERE id = ?");
  let sentCount = 0;

  for (const row of due) {
    // Provider interface: logs to console now; swap in WhatsApp/SMS/email SDK here
    console.log(`[NOTIFY:${row.channel.toUpperCase()}] template=${row.template_code} learner=${row.learner_id} payload=${row.payload}`);
    markSent.run(utcNowSql(), row.id);
    sentCount += 1;
  }
  return { processed: due.length, sent: sentCount };
}
