import { getDb } from '../../config/db.js';
import { utcNowSql } from '../../shared/time.js';
import {
  extractPlaceholders,
  renderTemplate,
  sendViaProvider,
} from './providers.js';

function addMinutesUtcSql(minutes) {
  return new Date(Date.now() + minutes * 60 * 1000)
    .toISOString()
    .replace('T', ' ')
    .slice(0, 19);
}

function parsePayload(raw) {
  try {
    return JSON.parse(raw || '{}');
  } catch {
    return {};
  }
}

export function listTemplates() {
  const rows = getDb()
    .prepare('SELECT * FROM notification_templates ORDER BY code, channel, language')
    .all();
  return rows.map((t) => ({
    ...t,
    placeholders: [...new Set([...extractPlaceholders(t.subject), ...extractPlaceholders(t.body)])],
  }));
}

export function upsertTemplate({ code, channel, language, subject, body }) {
  const db = getDb();
  const cleanCode = code.trim();
  db.prepare(
    `INSERT INTO notification_templates (code, channel, language, subject, body)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(code, channel, language) DO UPDATE SET subject = excluded.subject, body = excluded.body`
  ).run(cleanCode, channel, language, subject || null, body);
  const saved = db
    .prepare('SELECT * FROM notification_templates WHERE code = ? AND channel = ? AND language = ?')
    .get(cleanCode, channel, language);
  return {
    ...saved,
    placeholders: [...new Set([...extractPlaceholders(saved.subject), ...extractPlaceholders(saved.body)])],
  };
}

function getTemplateForNotification(db, code, channel) {
  return db
    .prepare(
      `SELECT subject, body, language
       FROM notification_templates
       WHERE code = ? AND channel = ?
       ORDER BY CASE language WHEN 'en' THEN 0 ELSE 1 END, language ASC
       LIMIT 1`
    )
    .get(code, channel);
}

function enrichNotificationRow(db, row) {
  const tpl = getTemplateForNotification(db, row.template_code, row.channel);
  const parsedPayload = parsePayload(row.payload);
  const rendered_message = tpl ? renderTemplate(tpl.body, parsedPayload) : (parsedPayload.message ?? null);
  const rendered_subject = tpl?.subject ? renderTemplate(tpl.subject, parsedPayload) : (parsedPayload.title ?? null);
  const recipient_contact =
    row.channel === 'email'
      ? row.learner_email || row.user_email || null
      : row.channel === 'in_app'
        ? 'In-App Inbox'
        : row.learner_phone || row.user_phone || null;

  return {
    ...row,
    template_subject: rendered_subject,
    rendered_message,
    recipient_contact,
    payload_obj: parsedPayload,
  };
}

export function listNotifications({ status, channel, q, page = 1, pageSize = 100 } = {}) {
  const db = getDb();
  const safePage = Math.max(1, Number(page) || 1);
  const safeSize = Math.min(200, Math.max(1, Number(pageSize) || 100));
  const offset = (safePage - 1) * safeSize;

  const where = [];
  const params = [];

  if (status) {
    where.push('n.status = ?');
    params.push(status);
  }
  if (channel) {
    where.push('n.channel = ?');
    params.push(channel);
  }
  if (q) {
    const like = `%${q}%`;
    where.push(
      `(n.template_code LIKE ? OR COALESCE(l.full_name, '') LIKE ? OR COALESCE(u.full_name, '') LIKE ? OR COALESCE(l.phone, '') LIKE ? OR COALESCE(u.email, '') LIKE ?)`
    );
    params.push(like, like, like, like, like);
  }

  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = db
    .prepare(
      `SELECT COUNT(*) AS total
       FROM notifications n
       LEFT JOIN learners l ON l.id = n.learner_id
       LEFT JOIN users u ON u.id = n.user_id
       ${clause}`
    )
    .get(...params).total;

  const rows = db
    .prepare(
      `SELECT n.*,
              l.full_name AS learner_name, l.phone AS learner_phone, l.email AS learner_email,
              u.full_name AS user_name, u.phone AS user_phone, u.email AS user_email
       FROM notifications n
       LEFT JOIN learners l ON l.id = n.learner_id
       LEFT JOIN users u ON u.id = n.user_id
       ${clause}
       ORDER BY n.created_at DESC, n.id DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, safeSize, offset);

  return {
    rows: rows.map((row) => enrichNotificationRow(db, row)),
    meta: { page: safePage, pageSize: safeSize, total },
  };
}

function buildInboxScope(db, user) {
  if (user.role === 'learner') {
    const learner = db.prepare('SELECT id FROM learners WHERE user_id = ?').get(user.id);
    if (learner) {
      return {
        sql: "n.channel = 'in_app' AND (n.user_id = ? OR n.learner_id = ?)",
        params: [user.id, learner.id],
      };
    }
  }
  return {
    sql: "n.channel = 'in_app' AND n.user_id = ?",
    params: [user.id],
  };
}

function getThreadReplies(db, rootIds) {
  if (!rootIds.length) return new Map();
  const placeholders = rootIds.map(() => '?').join(', ');
  const rows = db
    .prepare(
      `SELECT n.*,
              su.full_name AS sender_name, su.role AS sender_role,
              ru.full_name AS recipient_name, ru.role AS recipient_role
       FROM notifications n
       LEFT JOIN users su ON su.id = n.sender_id
       LEFT JOIN users ru ON ru.id = n.user_id
       WHERE n.channel = 'in_app'
         AND n.status <> 'cancelled'
         AND n.parent_id IN (${placeholders})
       ORDER BY n.created_at ASC, n.id ASC`
    )
    .all(...rootIds);

  const byRoot = new Map();
  for (const r of rows) {
    const parsed = parsePayload(r.payload);
    const tpl = getTemplateForNotification(db, r.template_code, r.channel);
    const message = tpl ? renderTemplate(tpl.body, parsed) : parsed.message || '';
    const list = byRoot.get(r.parent_id) || [];
    list.push({
      id: r.id,
      parent_id: r.parent_id,
      sender_id: r.sender_id,
      sender_name: r.sender_name || parsed.sender_name || 'System',
      sender_role: r.sender_role || parsed.sender_role || null,
      recipient_id: r.user_id,
      recipient_name: r.recipient_name || null,
      recipient_role: r.recipient_role || null,
      message,
      read_at: r.read_at,
      created_at: r.created_at,
    });
    byRoot.set(r.parent_id, list);
  }
  return byRoot;
}

export function listInbox({ user, filter = 'all', page = 1, pageSize = 30 }) {
  const db = getDb();
  const safePage = Math.max(1, Number(page) || 1);
  const safeSize = Math.min(100, Math.max(1, Number(pageSize) || 30));
  const offset = (safePage - 1) * safeSize;

  const scope = buildInboxScope(db, user);
  const clauses = [scope.sql, "n.status <> 'cancelled'"];
  const params = [...scope.params];

  if (filter === 'unread') clauses.push('n.read_at IS NULL');
  else if (filter === 'read') clauses.push('n.read_at IS NOT NULL');

  const where = `WHERE ${clauses.join(' AND ')}`;
  const total = db.prepare(`SELECT COUNT(*) AS total FROM notifications n ${where}`).get(...params).total;
  const unreadCount = getUnreadCount({ user });

  const rows = db
    .prepare(
      `SELECT n.*,
              l.full_name AS learner_name, l.phone AS learner_phone, l.email AS learner_email,
              u.full_name AS user_name, u.phone AS user_phone, u.email AS user_email,
              su.full_name AS sender_name, su.role AS sender_role
       FROM notifications n
       LEFT JOIN learners l ON l.id = n.learner_id
       LEFT JOIN users u ON u.id = n.user_id
       LEFT JOIN users su ON su.id = n.sender_id
       ${where}
       ORDER BY (n.read_at IS NOT NULL) ASC, n.created_at DESC, n.id DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, safeSize, offset);

  const threadRootIds = [...new Set(rows.map((r) => r.parent_id || r.id))];
  const repliesByRoot = getThreadReplies(db, threadRootIds);

  return {
    rows: rows.map((row) => {
      const enriched = enrichNotificationRow(db, row);
      const rootId = enriched.parent_id || enriched.id;
      const replies = repliesByRoot.get(rootId) || [];
      return {
        id: enriched.id,
        parent_id: enriched.parent_id,
        root_id: rootId,
        template_code: enriched.template_code,
        title: enriched.template_subject || enriched.template_code.replace(/_/g, ' '),
        message: enriched.rendered_message || '',
        sender_id: enriched.sender_id,
        sender_name: enriched.sender_name || enriched.payload_obj?.sender_name || null,
        sender_role: enriched.sender_role || enriched.payload_obj?.sender_role || null,
        entity_type: enriched.entity_type,
        entity_id: enriched.entity_id,
        action_url: enriched.action_url,
        status: enriched.status,
        read_at: enriched.read_at,
        created_at: enriched.created_at,
        delivered_at: enriched.delivered_at,
        can_reply: true,
        replies,
      };
    }),
    meta: { page: safePage, pageSize: safeSize, total, unreadCount },
  };
}

export function listRecipients({ user, role, q } = {}) {
  const db = getDb();
  const where = ['u.is_active = 1', 'u.deleted_at IS NULL', 'u.id <> ?'];
  const params = [user.id];

  if (role) {
    where.push('u.role = ?');
    params.push(role);
  }
  if (q) {
    const like = `%${q}%`;
    where.push('(u.full_name LIKE ? OR COALESCE(u.email, \'\') LIKE ? OR COALESCE(u.phone, \'\') LIKE ?)');
    params.push(like, like, like);
  }

  return db
    .prepare(
      `SELECT u.id, u.role, u.full_name, u.email, u.phone,
              l.id AS learner_id, l.learner_code
       FROM users u
       LEFT JOIN learners l ON l.user_id = u.id
       WHERE ${where.join(' AND ')}
       ORDER BY
         CASE u.role
           WHEN 'learner' THEN 1
           WHEN 'instructor' THEN 2
           WHEN 'office_staff' THEN 3
           WHEN 'owner' THEN 4
           ELSE 5
         END,
         u.full_name ASC`
    )
    .all(...params);
}

export function sendCustomNotifications({
  sender,
  recipientUserIds,
  title,
  message,
  channel = 'in_app',
  alsoSendInApp = true,
}) {
  const db = getDb();
  const uniqueIds = [...new Set((recipientUserIds || []).map(Number).filter((n) => Number.isInteger(n) && n > 0))];
  if (uniqueIds.length === 0) return { sent: 0, notifications: [] };

  const findUser = db.prepare(
    `SELECT u.id, u.role, u.full_name, u.email, u.phone, l.id AS learner_id
     FROM users u
     LEFT JOIN learners l ON l.user_id = u.id
     WHERE u.id = ? AND u.is_active = 1 AND u.deleted_at IS NULL`
  );

  const insertNotif = db.prepare(
    `INSERT INTO notifications
       (user_id, sender_id, learner_id, channel, template_code, payload,
        entity_type, entity_id, action_url, scheduled_for, sent_at, delivered_at,
        status, max_attempts)
     VALUES (?, ?, ?, ?, 'custom_message', ?, 'direct_message', NULL, '/notifications/inbox', ?, ?, ?, ?, 3)`
  );

  const now = utcNowSql();
  const payload = JSON.stringify({
    title: title.trim(),
    message: message.trim(),
    sender_name: sender.fullName,
    sender_role: sender.role,
  });

  const created = [];
  const missingUserIds = [];

  for (const recipientId of uniqueIds) {
    const recipient = findUser.get(recipientId);
    if (!recipient) {
      missingUserIds.push(recipientId);
      continue;
    }

    const channels = new Set();
    if (channel === 'in_app' || alsoSendInApp) channels.add('in_app');
    if (channel !== 'in_app') channels.add(channel);

    for (const ch of channels) {
      const isInApp = ch === 'in_app';
      const info = insertNotif.run(
        recipient.id,
        sender.id,
        recipient.learner_id ?? null,
        ch,
        payload,
        now,
        isInApp ? now : null,
        isInApp ? now : null,
        isInApp ? 'delivered' : 'queued'
      );
      created.push({
        id: Number(info.lastInsertRowid),
        recipient_id: recipient.id,
        recipient_name: recipient.full_name,
        recipient_role: recipient.role,
        channel: ch,
        status: isInApp ? 'delivered' : 'queued',
      });
    }
  }

  return {
    sent: created.length,
    recipientsCount: uniqueIds.length - missingUserIds.length,
    missingUserIds,
    notifications: created,
  };
}

export function listSentNotifications({ user, page = 1, pageSize = 50 }) {
  const db = getDb();
  const safePage = Math.max(1, Number(page) || 1);
  const safeSize = Math.min(100, Math.max(1, Number(pageSize) || 50));
  const offset = (safePage - 1) * safeSize;

  const total = db
    .prepare(
      `SELECT COUNT(*) AS total
       FROM notifications n
       WHERE n.sender_id = ? AND n.channel = 'in_app' AND n.status <> 'cancelled'`
    )
    .get(user.id).total;

  const rows = db
    .prepare(
      `SELECT n.*,
              ru.full_name AS recipient_name, ru.role AS recipient_role,
              ru.email AS recipient_email, ru.phone AS recipient_phone
       FROM notifications n
       LEFT JOIN users ru ON ru.id = n.user_id
       WHERE n.sender_id = ? AND n.channel = 'in_app' AND n.status <> 'cancelled'
       ORDER BY n.created_at DESC, n.id DESC
       LIMIT ? OFFSET ?`
    )
    .all(user.id, safeSize, offset);

  const rootIds = [...new Set(rows.map((r) => r.parent_id || r.id))];
  const repliesByRoot = getThreadReplies(db, rootIds);

  return {
    rows: rows.map((row) => {
      const enriched = enrichNotificationRow(db, row);
      const rootId = enriched.parent_id || enriched.id;
      return {
        id: enriched.id,
        parent_id: enriched.parent_id,
        root_id: rootId,
        template_code: enriched.template_code,
        title: enriched.template_subject || enriched.template_code.replace(/_/g, ' '),
        message: enriched.rendered_message || '',
        recipient_id: enriched.user_id,
        recipient_name: enriched.recipient_name || 'Unknown',
        recipient_role: enriched.recipient_role || null,
        read_at: enriched.read_at,
        created_at: enriched.created_at,
        status: enriched.status,
        replies: repliesByRoot.get(rootId) || [],
      };
    }),
    meta: { page: safePage, pageSize: safeSize, total },
  };
}

export function replyToNotification({ id, user, message }) {
  const db = getDb();
  const original = db
    .prepare("SELECT * FROM notifications WHERE id = ? AND channel = 'in_app' AND status <> 'cancelled'")
    .get(id);
  if (!original) return { notFound: true };

  // Verify the user is either the recipient (user_id / learner_id) or the original sender
  const scope = buildInboxScope(db, user);
  const isRecipient = Boolean(
    db.prepare(`SELECT 1 AS ok FROM notifications n WHERE n.id = ? AND ${scope.sql}`).get(id, ...scope.params)
  );
  const isSender = original.sender_id === user.id;

  if (!isRecipient && !isSender) return { forbidden: true };

  // Determine who receives the reply
  let targetUserId = null;
  if (isRecipient) {
    targetUserId = original.sender_id;
    // Fallback for system-generated alerts with no sender_id: route reply to the first active owner
    if (!targetUserId) {
      const owner = db
        .prepare("SELECT id FROM users WHERE role = 'owner' AND is_active = 1 AND deleted_at IS NULL ORDER BY id ASC LIMIT 1")
        .get();
      targetUserId = owner?.id ?? null;
    }
  } else {
    targetUserId = original.user_id;
  }

  if (!targetUserId) {
    return { noRecipient: true };
  }

  const targetUser = db
    .prepare('SELECT u.id, u.full_name, u.role, l.id AS learner_id FROM users u LEFT JOIN learners l ON l.user_id = u.id WHERE u.id = ?')
    .get(targetUserId);

  const rootId = original.parent_id || original.id;
  const rootRow =
    rootId === original.id
      ? original
      : db.prepare('SELECT * FROM notifications WHERE id = ?').get(rootId) || original;
  const rootEnriched = enrichNotificationRow(db, rootRow);
  const rootTitle = (rootEnriched.template_subject || rootRow.template_code.replace(/_/g, ' ')).replace(/^Reply:\s*/i, '');

  const now = utcNowSql();
  const payload = JSON.stringify({
    title: rootTitle,
    message: message.trim(),
    sender_name: user.fullName,
    sender_role: user.role,
  });

  // Mark original notification as read if recipient is replying
  if (isRecipient && !original.read_at) {
    db.prepare('UPDATE notifications SET read_at = ? WHERE id = ?').run(now, original.id);
  }

  const info = db
    .prepare(
      `INSERT INTO notifications
         (user_id, sender_id, parent_id, learner_id, channel, template_code, payload,
          entity_type, entity_id, action_url, scheduled_for, sent_at, delivered_at,
          status, max_attempts)
       VALUES (?, ?, ?, ?, 'in_app', 'notification_reply', ?, 'reply', NULL, '/notifications/inbox', ?, ?, ?, 'delivered', 1)`
    )
    .run(
      targetUserId,
      user.id,
      rootId,
      targetUser?.learner_id ?? null,
      payload,
      now,
      now,
      now
    );

  const created = {
    id: Number(info.lastInsertRowid),
    parent_id: rootId,
    sender_id: user.id,
    sender_name: user.fullName,
    sender_role: user.role,
    recipient_id: targetUserId,
    recipient_name: targetUser?.full_name || null,
    recipient_role: targetUser?.role || null,
    message: message.trim(),
    read_at: null,
    created_at: now,
  };

  return {
    reply: created,
    unreadCount: getUnreadCount({ user }),
  };
}

export function getUnreadCount({ user }) {
  const db = getDb();
  const scope = buildInboxScope(db, user);
  return db
    .prepare(
      `SELECT COUNT(*) AS cnt
       FROM notifications n
       WHERE ${scope.sql} AND n.status <> 'cancelled' AND n.read_at IS NULL`
    )
    .get(...scope.params).cnt;
}

export function markInboxNotificationRead({ id, user }) {
  const db = getDb();
  const row = db.prepare("SELECT * FROM notifications WHERE id = ? AND channel = 'in_app'").get(id);
  if (!row) return { notFound: true };

  const scope = buildInboxScope(db, user);
  const ownsRow = db
    .prepare(`SELECT 1 AS ok FROM notifications n WHERE n.id = ? AND ${scope.sql}`)
    .get(id, ...scope.params);
  if (!ownsRow) return { forbidden: true };

  if (!row.read_at) {
    db.prepare('UPDATE notifications SET read_at = ? WHERE id = ?').run(utcNowSql(), id);
  }
  const updated = db.prepare('SELECT id, read_at FROM notifications WHERE id = ?').get(id);
  return { row: updated, unreadCount: getUnreadCount({ user }) };
}

export function markAllInboxRead({ user }) {
  const db = getDb();
  const scope = buildInboxScope(db, user);
  const info = db
    .prepare(
      `UPDATE notifications
       SET read_at = ?
       WHERE id IN (
         SELECT n.id FROM notifications n
         WHERE ${scope.sql} AND n.status <> 'cancelled' AND n.read_at IS NULL
       )`
    )
    .run(utcNowSql(), ...scope.params);
  return { updated: info.changes, unreadCount: 0 };
}

export async function dispatchQueuedNotifications({ limit = 100, respectBackoff = true } = {}) {
  const db = getDb();
  const now = utcNowSql();
  const backoffClause = respectBackoff ? 'AND (n.next_retry_at IS NULL OR n.next_retry_at <= ?)' : '';
  const queryParams = respectBackoff ? [now, now, limit] : [now, limit];

  const due = db
    .prepare(
      `SELECT n.*, l.phone AS learner_phone, l.email AS learner_email, u.phone AS user_phone, u.email AS user_email
       FROM notifications n
       LEFT JOIN learners l ON l.id = n.learner_id
       LEFT JOIN users u ON u.id = n.user_id
       WHERE n.status = 'queued' AND n.scheduled_for <= ? ${backoffClause}
       ORDER BY n.scheduled_for ASC, n.id ASC
       LIMIT ?`
    )
    .all(...queryParams);

  const markSent = db.prepare(
    `UPDATE notifications
     SET status = 'sent', sent_at = ?, provider_message_id = ?, attempts = ?, error = NULL, next_retry_at = NULL
     WHERE id = ?`
  );
  const markDelivered = db.prepare(
    `UPDATE notifications
     SET status = 'delivered', sent_at = COALESCE(sent_at, ?), delivered_at = ?, provider_message_id = ?, attempts = ?, error = NULL, next_retry_at = NULL
     WHERE id = ?`
  );
  const markRetryQueued = db.prepare(
    `UPDATE notifications
     SET status = 'queued', attempts = ?, error = ?, next_retry_at = ?
     WHERE id = ?`
  );
  const markFailed = db.prepare(
    `UPDATE notifications
     SET status = 'failed', attempts = ?, error = ?, next_retry_at = NULL
     WHERE id = ?`
  );
  const markUnconfigured = db.prepare(
    `UPDATE notifications
     SET error = ?
     WHERE id = ?`
  );

  let sent = 0;
  let delivered = 0;
  let failed = 0;
  let retrying = 0;
  let skippedUnconfigured = 0;
  const unconfiguredReasons = new Set();

  for (const row of due) {
    const nextAttempt = Number(row.attempts || 0) + 1;
    const maxAttempts = Math.max(1, Number(row.max_attempts || 3));

    try {
      const tpl = getTemplateForNotification(db, row.template_code, row.channel);
      if (!tpl) {
        // Missing template is non-retryable until owner adds the template
        markFailed.run(nextAttempt, `Missing template '${row.template_code}' for channel '${row.channel}'`, row.id);
        failed += 1;
        continue;
      }

      const recipient =
        row.channel === 'email'
          ? row.learner_email || row.user_email || null
          : row.channel === 'in_app'
            ? String(row.user_id || row.learner_id || '')
            : row.learner_phone || row.user_phone || null;

      if (!recipient) {
        markFailed.run(
          nextAttempt,
          row.channel === 'email' ? 'Missing recipient email address' : 'Missing recipient phone number',
          row.id
        );
        failed += 1;
        continue;
      }

      const payload = parsePayload(row.payload);
      const message = renderTemplate(tpl.body, payload);
      const subject = tpl.subject ? renderTemplate(tpl.subject, payload) : null;

      const result = await sendViaProvider(row.channel, { recipient, subject, message, row });

      // Never fake external success when credentials are missing — keep row queued!
      if (result?.notConfigured) {
        markUnconfigured.run(result.reason || `${row.channel} provider not configured`, row.id);
        skippedUnconfigured += 1;
        if (result.reason) unconfiguredReasons.add(result.reason);
        continue;
      }

      const ts = utcNowSql();
      if (result?.delivered === true || row.channel === 'in_app') {
        markDelivered.run(ts, ts, result?.providerMessageId || null, nextAttempt, row.id);
        delivered += 1;
      } else {
        // External provider accepted message; await webhook receipt for 'delivered'
        markSent.run(ts, result?.providerMessageId || null, nextAttempt, row.id);
        sent += 1;
      }
    } catch (err) {
      const errMsg = String(err?.message || err);
      if (nextAttempt >= maxAttempts) {
        markFailed.run(nextAttempt, errMsg, row.id);
        failed += 1;
      } else {
        const backoffMinutes = 5 * Math.pow(3, nextAttempt - 1); // 5m, 15m, ...
        markRetryQueued.run(nextAttempt, errMsg, addMinutesUtcSql(backoffMinutes), row.id);
        retrying += 1;
      }
    }
  }

  return {
    processed: due.length,
    sent,
    delivered,
    failed,
    retrying,
    skippedUnconfigured,
    unconfiguredReasons: [...unconfiguredReasons],
  };
}

export function getNotificationById(id) {
  return getDb().prepare('SELECT * FROM notifications WHERE id = ?').get(id);
}

export function retryNotification(id) {
  const db = getDb();
  const row = getNotificationById(id);
  if (!row) return { notFound: true };
  if (row.status !== 'failed') return { invalidStatus: row.status };

  db.prepare(
    `UPDATE notifications
     SET status = 'queued', error = NULL, attempts = 0, next_retry_at = NULL, scheduled_for = ?
     WHERE id = ?`
  ).run(utcNowSql(), id);
  return { row: getNotificationById(id) };
}

export function cancelNotification(id) {
  const db = getDb();
  const row = getNotificationById(id);
  if (!row) return { notFound: true };
  if (row.status !== 'queued') return { invalidStatus: row.status };

  db.prepare("UPDATE notifications SET status = 'cancelled', next_retry_at = NULL WHERE id = ?").run(id);
  return { row: getNotificationById(id) };
}

export function applyDeliveryReceipt({ providerMessageId, status, error = null }) {
  const db = getDb();
  if (!providerMessageId) return { updated: false };

  const row = db
    .prepare('SELECT id, status FROM notifications WHERE provider_message_id = ?')
    .get(providerMessageId);
  if (!row) return { updated: false };

  const now = utcNowSql();
  if (status === 'delivered' && ['sent', 'queued'].includes(row.status)) {
    db.prepare(
      "UPDATE notifications SET status = 'delivered', delivered_at = ?, sent_at = COALESCE(sent_at, ?), error = NULL WHERE id = ?"
    ).run(now, now, row.id);
    return { updated: true, id: row.id, status: 'delivered' };
  }
  if (status === 'failed' && row.status !== 'delivered') {
    db.prepare("UPDATE notifications SET status = 'failed', error = ? WHERE id = ?").run(
      error || 'Provider reported delivery failure',
      row.id
    );
    return { updated: true, id: row.id, status: 'failed' };
  }
  return { updated: false, id: row.id, status: row.status };
}

export function logIncomingWhatsAppReply({ from, text, messageId, timestamp }) {
  const db = getDb();
  // Keep incoming replies strictly separated in audit_log — never auto-cancel or reschedule lessons!
  db.prepare(
    `INSERT INTO audit_log (actor_id, action, entity_type, entity_id, changes)
     VALUES (NULL, 'whatsapp.incoming_reply', 'whatsapp_reply', NULL, ?)`
  ).run(JSON.stringify({ from, text, messageId, timestamp }));
}
