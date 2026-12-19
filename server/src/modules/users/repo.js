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

<<<<<<< HEAD
=======
// Read-only views over Member B's instructor/lesson tables for Owner & Office Staff
>>>>>>> 0d2b684e469d83c364cbc5069b4c8de0ca134cd1
export function listInstructors({ q, isActive, limit = 50, offset = 0 }) {
  const db = getDb();
  const where = ["u.role = 'instructor'"];
  const params = [];

  if (isActive !== undefined) {
    where.push('u.is_active = ?');
    params.push(isActive ? 1 : 0);
  }
  if (q) {
<<<<<<< HEAD
    where.push("(u.full_name LIKE ? OR u.email LIKE ? OR u.phone LIKE ? OR COALESCE(i.employee_code, '') LIKE ?)");
=======
    where.push('(u.full_name LIKE ? OR u.email LIKE ? OR u.phone LIKE ? OR COALESCE(i.employee_code, \'\') LIKE ?)');
>>>>>>> 0d2b684e469d83c364cbc5069b4c8de0ca134cd1
    const like = `%${q}%`;
    params.push(like, like, like, like);
  }

  const clause = `WHERE ${where.join(' AND ')}`;
  const total = db
    .prepare(`SELECT COUNT(*) AS cnt FROM users u LEFT JOIN instructors i ON i.user_id = u.id ${clause}`)
    .get(...params).cnt;

  const rows = db
    .prepare(
      `SELECT u.id AS user_id, u.full_name, u.email, u.phone, u.is_active, u.last_login_at, u.created_at,
              i.id AS instructor_id, i.employee_code, i.gender, i.licence_number, i.licence_expires_on, i.hired_on,
              (SELECT GROUP_CONCAT(ivt.vehicle_type, ', ') FROM instructor_vehicle_types ivt WHERE ivt.instructor_id = i.id) AS vehicle_types,
              (SELECT COALESCE(vh.lessons, 0) FROM v_instructor_hours vh WHERE vh.instructor_id = i.id AND vh.month = strftime('%Y-%m', 'now', '+330 minutes')) AS month_lessons,
              (SELECT COALESCE(vh.hours, 0) FROM v_instructor_hours vh WHERE vh.instructor_id = i.id AND vh.month = strftime('%Y-%m', 'now', '+330 minutes')) AS month_hours
       FROM users u
       LEFT JOIN instructors i ON i.user_id = u.id
       ${clause}
       ORDER BY u.full_name COLLATE NOCASE ASC
       LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset);

  return { rows, total };
}

export function getInstructorDetailByUserId(userId) {
  const db = getDb();
  const user = db
    .prepare(
      `SELECT u.id AS user_id, u.role, u.full_name, u.email, u.phone, u.is_active, u.last_login_at, u.created_at,
              i.id AS instructor_id, i.employee_code, i.gender, i.licence_number, i.licence_expires_on, i.hired_on
       FROM users u
       LEFT JOIN instructors i ON i.user_id = u.id
       WHERE u.id = ? AND u.role = 'instructor'`
    )
    .get(Number(userId));

  if (!user) return null;

  if (!user.instructor_id) {
    return {
      ...user,
      vehicle_types: [],
      shifts: [],
      time_off: [],
      month_stats: { lessons: 0, hours: 0 },
      lessons: [],
      learners: [],
    };
  }

  const vehicleTypes = db
    .prepare('SELECT vehicle_type FROM instructor_vehicle_types WHERE instructor_id = ? ORDER BY vehicle_type ASC')
    .all(user.instructor_id)
    .map((r) => r.vehicle_type);

  const shifts = db
    .prepare('SELECT id, weekday, start_time, end_time, label FROM instructor_shifts WHERE instructor_id = ? ORDER BY weekday ASC, start_time ASC')
    .all(user.instructor_id);

  const timeOff = db
    .prepare(
      `SELECT id, kind, start_at, end_at, status, reason
       FROM instructor_time_off
       WHERE instructor_id = ?
       ORDER BY start_at DESC
       LIMIT 10`
    )
    .all(user.instructor_id);

  const monthStats = db
    .prepare(
      `SELECT COALESCE(lessons, 0) AS lessons, COALESCE(hours, 0) AS hours
       FROM v_instructor_hours
       WHERE instructor_id = ? AND month = strftime('%Y-%m', 'now', '+330 minutes')`
    )
    .get(user.instructor_id) || { lessons: 0, hours: 0 };

  const lessons = db
    .prepare(
      `SELECT l.id, l.learner_id, le.full_name AS learner_name, le.phone AS learner_phone,
              l.kind, l.status, l.start_at, l.end_at, l.pickup_address, v.fleet_no AS vehicle_fleet_no
       FROM lessons l
       JOIN learners le ON le.id = l.learner_id
       LEFT JOIN vehicles v ON v.id = l.vehicle_id
       WHERE l.instructor_id = ?
       ORDER BY l.start_at DESC
       LIMIT 25`
    )
    .all(user.instructor_id);

  const learners = db
    .prepare(
      `SELECT DISTINCT le.id, le.learner_code, le.full_name, le.phone, le.status, le.area
       FROM lessons l
       JOIN learners le ON le.id = l.learner_id
       WHERE l.instructor_id = ?
       ORDER BY le.full_name COLLATE NOCASE ASC
       LIMIT 20`
    )
    .all(user.instructor_id);

  return {
    ...user,
    vehicle_types: vehicleTypes,
    shifts,
    time_off: timeOff,
    month_stats: monthStats,
    lessons,
    learners,
  };
}
