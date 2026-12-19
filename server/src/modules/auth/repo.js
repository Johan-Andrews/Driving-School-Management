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

export function registerUserTx({
  role,
  fullName,
  email = null,
  phone = null,
  passwordHash,
  area = null,
  learnerPhone = null,
  relationship = null,
}) {
  const db = getDb();
  const now = utcNowSql();

  return db.transaction(() => {
    const info = db
      .prepare(
        `INSERT INTO users (role, full_name, email, phone, password_hash, is_active, last_login_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)`
      )
      .run(role, fullName, email || null, phone || null, passwordHash, now, now, now);

    const userId = info.lastInsertRowid;
    let learnerId = null;
    let guardianId = null;
    let linkedLearnerId = null;

    if (role === 'learner') {
      // Reuse existing unlinked prospect learner with the same phone if present
      const existing = phone
        ? db.prepare('SELECT id, user_id FROM learners WHERE phone = ?').get(phone)
        : null;
      if (existing && !existing.user_id) {
        db.prepare('UPDATE learners SET user_id = ?, updated_at = ? WHERE id = ?').run(userId, now, existing.id);
        learnerId = existing.id;
      } else if (!existing) {
        const lInfo = db
          .prepare(
            `INSERT INTO learners (user_id, status, full_name, phone, email, area, created_at, updated_at)
             VALUES (?, 'prospect', ?, ?, ?, ?, ?, ?)`
          )
          .run(userId, fullName, phone || null, email || null, area || null, now, now);
        learnerId = lInfo.lastInsertRowid;
      }
    } else if (role === 'guardian') {
      const gInfo = db
        .prepare(
          `INSERT INTO guardians (user_id, full_name, phone, email, created_at)
           VALUES (?, ?, ?, ?, ?)`
        )
        .run(userId, fullName, phone || null, email || null, now);
      guardianId = gInfo.lastInsertRowid;

      if (learnerPhone) {
        const target = db.prepare('SELECT id FROM learners WHERE phone = ?').get(learnerPhone);
        if (target) {
          db.prepare(
            `INSERT OR IGNORE INTO learner_guardians (learner_id, guardian_id, relationship, is_payer, can_view_progress)
             VALUES (?, ?, ?, 1, 1)`
          ).run(target.id, guardianId, relationship || 'Parent');
          linkedLearnerId = target.id;
        }
      }
    }

    const user = findUserById(userId);
    return { user, learnerId, guardianId, linkedLearnerId };
  })();
}

export function getProfileByUserId(userId) {
  const db = getDb();
  const user = db
    .prepare(
      `SELECT id, role, full_name, email, phone, is_active, last_login_at, created_at, updated_at
       FROM users WHERE id = ?`
    )
    .get(Number(userId));
  if (!user) return null;

  let learner = null;
  if (user.role === 'learner') {
    learner =
      db
        .prepare('SELECT id, learner_code, area, pickup_address, status FROM learners WHERE user_id = ?')
        .get(user.id) || null;
  }

  return { ...user, learner };
}

export function updateProfileTx(userId, { fullName, email = null, phone = null, area, pickupAddress }) {
  const db = getDb();
  const now = utcNowSql();

  return db.transaction(() => {
    db.prepare(
      `UPDATE users SET full_name = ?, email = ?, phone = ?, updated_at = ? WHERE id = ?`
    ).run(fullName, email || null, phone || null, now, Number(userId));

    const user = db.prepare('SELECT role FROM users WHERE id = ?').get(Number(userId));
    if (user?.role === 'learner') {
      const sets = ['full_name = ?', 'email = ?', 'phone = ?', 'updated_at = ?'];
      const params = [fullName, email || null, phone || null, now];
      if (area !== undefined) {
        sets.push('area = ?');
        params.push(area || null);
      }
      if (pickupAddress !== undefined) {
        sets.push('pickup_address = ?');
        params.push(pickupAddress || null);
      }
      params.push(Number(userId));
      db.prepare(`UPDATE learners SET ${sets.join(', ')} WHERE user_id = ?`).run(...params);
    }

    return getProfileByUserId(userId);
  })();
}
