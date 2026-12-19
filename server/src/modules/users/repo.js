import { getDb } from '../../config/db.js';
import { utcNowSql } from '../../shared/time.js';

const SAFE_COLUMNS = 'id, role, full_name, email, phone, is_active, last_login_at, created_at, updated_at';

export function listUsers({ role, q, isActive, limit = 50, offset = 0 }) {
  const db = getDb();
  const where = [];
  const params = [];

  if (role) {
    where.push('role = ?');
    params.push(role);
  }
  if (isActive !== undefined) {
    where.push('is_active = ?');
    params.push(isActive ? 1 : 0);
  }
  if (q) {
    where.push('(full_name LIKE ? OR email LIKE ? OR phone LIKE ?)');
    const like = `%${q}%`;
    params.push(like, like, like);
  }

  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = db.prepare(`SELECT COUNT(*) AS cnt FROM users ${clause}`).get(...params).cnt;
  const rows = db
    .prepare(`SELECT ${SAFE_COLUMNS} FROM users ${clause} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`)
    .all(...params, limit, offset);

  return { rows, total };
}

export function getUserById(id) {
  return getDb().prepare(`SELECT ${SAFE_COLUMNS} FROM users WHERE id = ?`).get(id);
}

export function insertUser({ role, fullName, email = null, phone = null, passwordHash = null, isActive = 1 }) {
  const db = getDb();
  const now = utcNowSql();
  const info = db
    .prepare(
      `INSERT INTO users (role, full_name, email, phone, password_hash, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(role, fullName, email || null, phone || null, passwordHash, isActive ? 1 : 0, now, now);
  return getUserById(info.lastInsertRowid);
}

export function updateUser(id, fields) {
  const db = getDb();
  const sets = [];
  const params = [];

  const map = {
    role: 'role',
    fullName: 'full_name',
    email: 'email',
    phone: 'phone',
    isActive: 'is_active',
    passwordHash: 'password_hash',
  };

  for (const [key, col] of Object.entries(map)) {
    if (fields[key] !== undefined) {
      sets.push(`${col} = ?`);
      if (key === 'isActive') params.push(fields[key] ? 1 : 0);
      else if (key === 'email' || key === 'phone') params.push(fields[key] || null);
      else params.push(fields[key]);
    }
  }

  if (sets.length === 0) return getUserById(id);

  sets.push('updated_at = ?');
  params.push(utcNowSql(), id);
  db.prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`).run(...params);
  return getUserById(id);
}
