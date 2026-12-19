import * as repo from './repo.js';

export function recordAudit({ actorId = null, action, entityType, entityId = null, changes = null }) {
  return repo.insertAuditLog({ actorId, action, entityType, entityId, changes });
}

export function getAuditLogs(query) {
  const page = Number(query.page || 1);
  const pageSize = Math.min(Number(query.pageSize || 25), 100);
  const offset = (page - 1) * pageSize;

  const { rows, total } = repo.listAuditLogs({
    entityType: query.entityType,
    entityId: query.entityId,
    actorId: query.actorId,
    action: query.action,
    from: query.from,
    to: query.to,
    limit: pageSize,
    offset,
  });

  const data = rows.map((row) => ({
    ...row,
    changes: row.changes ? safeParseJson(row.changes) : null,
  }));

  return { data, meta: { page, pageSize, total } };
}

function safeParseJson(str) {
  try {
    return JSON.parse(str);
  } catch {
    return str;
  }
}
