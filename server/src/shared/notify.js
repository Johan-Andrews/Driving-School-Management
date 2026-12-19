import { getDb } from '../config/db.js';
import { utcNowSql } from './time.js';

/**
 * Enqueue a notification idempotently (respects uq_notification_once).
 */
export function enqueueNotification({
  templateCode,
  channel = 'whatsapp',
  learnerId = null,
  userId = null,
  payload = {},
  entityType = null,
  entityId = null,
  scheduledFor = null,
}) {
  const db = getDb();
  const when = scheduledFor || utcNowSql();
  const stmt = db.prepare(`
    INSERT OR IGNORE INTO notifications
      (user_id, learner_id, channel, template_code, payload, entity_type, entity_id, scheduled_for, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'queued')
  `);
  const info = stmt.run(
    userId,
    learnerId,
    channel,
    templateCode,
    JSON.stringify(payload),
    entityType,
    entityId,
    when
  );
  return { inserted: info.changes > 0, id: info.lastInsertRowid || null };
}
