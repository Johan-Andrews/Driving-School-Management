import { getDb } from '../config/db.js';
import { utcNowSql } from './time.js';

function resolveDefaultActionUrl({ templateCode, entityType, isLearnerRecipient }) {
  if (templateCode === 'lesson_booked' || templateCode === 'lesson_reminder' || templateCode === 'lesson_moved' || templateCode === 'lesson_cancelled') {
    return isLearnerRecipient ? '/scheduling/book' : '/scheduling/board';
  }
  if (templateCode === 'instructor_absence') return '/scheduling/board';
  if (templateCode === 'vehicle_breakdown') return '/scheduling/board';
  if (templateCode === 'vehicle_doc_expiry' || templateCode === 'vehicle_service_due') return '/fleet';
  if (templateCode === 'enquiry_followup') return '/enquiries';
  if (templateCode === 'payment_due' || templateCode === 'payment_confirmed') {
    return isLearnerRecipient ? '/portal' : '/billing';
  }
  if (templateCode === 'll_expiry_warning' || templateCode === 'test_eligible') {
    return isLearnerRecipient ? '/portal' : '/licence';
  }
  if (templateCode === 'review_request') return isLearnerRecipient ? '/portal' : '/reviews';
  if (entityType === 'lesson') return isLearnerRecipient ? '/scheduling/book' : '/scheduling/board';
  if (entityType?.startsWith('vehicle')) return '/fleet';
  if (entityType === 'enquiry') return '/enquiries';
  return null;
}

/**
 * Enqueue a notification idempotently (respects uq_notification_once).
 * Automatically links learners.user_id when learnerId is provided and userId is omitted.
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
  actionUrl = null,
  maxAttempts = 3,
}) {
  const db = getDb();
  let resolvedUserId = userId;

  if (resolvedUserId == null && learnerId != null) {
    const learner = db.prepare('SELECT user_id FROM learners WHERE id = ?').get(learnerId);
    resolvedUserId = learner?.user_id ?? null;
  }

  const when = scheduledFor || utcNowSql();
  const isLearnerRecipient = learnerId != null && (userId == null || resolvedUserId === userId);
  const resolvedActionUrl =
    actionUrl || resolveDefaultActionUrl({ templateCode, entityType, isLearnerRecipient });
  const isInApp = channel === 'in_app';
  const status = isInApp ? 'delivered' : 'queued';
  const sentAt = isInApp ? when : null;
  const deliveredAt = isInApp ? when : null;

  const stmt = db.prepare(`
    INSERT OR IGNORE INTO notifications
      (user_id, learner_id, channel, template_code, payload, entity_type, entity_id,
       action_url, scheduled_for, sent_at, delivered_at, status, max_attempts)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const info = stmt.run(
    resolvedUserId,
    learnerId,
    channel,
    templateCode,
    JSON.stringify(payload),
    entityType,
    entityId,
    resolvedActionUrl,
    when,
    sentAt,
    deliveredAt,
    status,
    maxAttempts
  );
  const inserted = info.changes > 0;
  return {
    inserted,
    skippedDuplicate: !inserted && entityId != null,
    id: inserted ? Number(info.lastInsertRowid) : null,
  };
}

/**
 * Convenience helper to enqueue both an in-app notification and an external channel notification.
 */
export function enqueueInAppAndExternal({ externalChannel, ...args }) {
  const results = [];
  results.push({ channel: 'in_app', ...enqueueNotification({ ...args, channel: 'in_app' }) });
  if (externalChannel && externalChannel !== 'in_app') {
    results.push({ channel: externalChannel, ...enqueueNotification({ ...args, channel: externalChannel }) });
  }
  return results;
}
