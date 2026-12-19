import { getDb } from '../../config/db.js';
import { utcNowSql } from '../../shared/time.js';

export function findUserByIdentifier(identifier) {
  return getDb()
    .prepare(
      `SELECT id, role, full_name, email, phone, password_hash, is_active, last_login_at
       FROM users WHERE email = ? OR phone = ?`
    )
    .get(identifier, identifier);
}

export function findUserById(id) {
  return getDb()
    .prepare(
      `SELECT id, role, full_name, email, phone, password_hash, is_active, last_login_at
       FROM users WHERE id = ?`
    )
    .get(id);
}

export function updateLastLogin(userId) {
  const now = utcNowSql();
  getDb()
    .prepare('UPDATE users SET last_login_at = ?, updated_at = ? WHERE id = ?')
    .run(now, now, userId);
}

export function updatePasswordHash(userId, passwordHash) {
  const now = utcNowSql();
  getDb()
    .prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?')
    .run(passwordHash, now, userId);
}
