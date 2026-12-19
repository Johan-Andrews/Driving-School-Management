import { getDb } from '../../config/db.js';

export function insertAuditLog({ actorId = null, action, entityType, entityId = null, changes = null }) {
  const db = getDb();
  const changesJson = changes == null ? null : JSON.stringify(changes);
  const info = db
    .prepare(
      `INSERT INTO audit_log (actor_id, action, entity_type, entity_id, changes)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(actorId, action, entityType, entityId, changesJson);
  return db.prepare('SELECT * FROM audit_log WHERE id = ?').get(info.lastInsertRowid);
}

export function listAuditLogs({ entityType, entityId, actorId, action, from, to, limit = 50, offset = 0 }) {
  const db = getDb();
  const where = [];
  const params = [];

  if (entityType) {
    where.push('a.entity_type = ?');
    params.push(entityType);
  }
  if (entityId) {
    where.push('a.entity_id = ?');
    params.push(Number(entityId));
  }
  if (actorId) {
    where.push('a.actor_id = ?');
    params.push(Number(actorId));
  }
  if (action) {
    where.push('a.action LIKE ?');
    params.push(`%${action}%`);
  }
  if (from) {
    where.push('a.at >= ?');
    params.push(from);
  }
  if (to) {
    where.push('a.at <= ?');
    params.push(to);
  }

  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = db.prepare(`SELECT COUNT(*) AS cnt FROM audit_log a ${clause}`).get(...params).cnt;
  const rows = db
    .prepare(
      `SELECT a.id, a.actor_id, u.full_name AS actor_name, u.role AS actor_role,
              a.action, a.entity_type, a.entity_id, a.changes, a.at
       FROM audit_log a
       LEFT JOIN users u ON u.id = a.actor_id
       ${clause}
       ORDER BY a.id DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset);

  return { rows, total };
}
