import { getDb } from '../../config/db.js';

function attachDetails(db, row) {
  if (!row) return null;
  const vehicleTypes = db
    .prepare('SELECT vehicle_type FROM instructor_vehicle_types WHERE instructor_id = ? ORDER BY vehicle_type')
    .all(row.id)
    .map((r) => r.vehicle_type);
  const shifts = db
    .prepare('SELECT * FROM instructor_shifts WHERE instructor_id = ? ORDER BY weekday, start_time')
    .all(row.id);
  return { ...row, vehicle_types: vehicleTypes, shifts };
}

export function listInstructors({ activeOnly = false, gender = null, vehicleType = null } = {}) {
  const db = getDb();
  const clauses = [];
  const params = [];

  if (activeOnly) {
    clauses.push('i.is_active = 1');
  }
  if (gender) {
    clauses.push('i.gender = ?');
    params.push(gender);
  }
  if (vehicleType) {
    clauses.push('EXISTS (SELECT 1 FROM instructor_vehicle_types ivt WHERE ivt.instructor_id = i.id AND ivt.vehicle_type = ?)');
    params.push(vehicleType);
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT i.*, u.full_name, u.email, u.phone
       FROM instructors i
       JOIN users u ON u.id = i.user_id
       ${where}
       ORDER BY u.full_name ASC`
    )
    .all(...params);

  return rows.map((r) => attachDetails(db, r));
}

export function getInstructorById(id) {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT i.*, u.full_name, u.email, u.phone
       FROM instructors i
       JOIN users u ON u.id = i.user_id
       WHERE i.id = ?`
    )
    .get(id);
  return attachDetails(db, row);
}

export function getInstructorByUserId(userId) {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT i.*, u.full_name, u.email, u.phone
       FROM instructors i
       JOIN users u ON u.id = i.user_id
       WHERE i.user_id = ?`
    )
    .get(userId);
  return attachDetails(db, row);
}

export function getUserById(userId) {
  return getDb().prepare('SELECT id, role, full_name, email, phone, is_active FROM users WHERE id = ?').get(userId);
}

export function insertInstructor({
  userId,
  employeeCode = null,
  gender,
  licenceNumber = null,
  licenceExpiresOn = null,
  hiredOn = null,
  vehicleTypes = ['car'],
}) {
  const db = getDb();
  const run = db.transaction(() => {
    const info = db
      .prepare(
        `INSERT INTO instructors (user_id, employee_code, gender, licence_number, licence_expires_on, hired_on, is_active)
         VALUES (?, ?, ?, ?, ?, ?, 1)`
      )
      .run(userId, employeeCode, gender, licenceNumber, licenceExpiresOn, hiredOn);
    const instructorId = Number(info.lastInsertRowid);
    const insertType = db.prepare(
      'INSERT INTO instructor_vehicle_types (instructor_id, vehicle_type) VALUES (?, ?)'
    );
    for (const vt of [...new Set(vehicleTypes)]) {
      insertType.run(instructorId, vt);
    }
    return instructorId;
  });
  const id = run();
  return getInstructorById(id);
}

export function updateInstructorRecord(id, patch) {
  const db = getDb();
  const run = db.transaction(() => {
    const fields = [];
    const params = [];
    const map = {
      employeeCode: 'employee_code',
      gender: 'gender',
      licenceNumber: 'licence_number',
      licenceExpiresOn: 'licence_expires_on',
      hiredOn: 'hired_on',
    };
    for (const [key, col] of Object.entries(map)) {
      if (patch[key] !== undefined) {
        fields.push(`${col} = ?`);
        params.push(patch[key]);
      }
    }
    if (patch.isActive !== undefined) {
      fields.push('is_active = ?');
      params.push(patch.isActive ? 1 : 0);
    }
    if (fields.length > 0) {
      fields.push("updated_at = datetime('now')");
      params.push(id);
      db.prepare(`UPDATE instructors SET ${fields.join(', ')} WHERE id = ?`).run(...params);
    }
    if (patch.vehicleTypes !== undefined) {
      db.prepare('DELETE FROM instructor_vehicle_types WHERE instructor_id = ?').run(id);
      const insertType = db.prepare(
        'INSERT INTO instructor_vehicle_types (instructor_id, vehicle_type) VALUES (?, ?)'
      );
      for (const vt of [...new Set(patch.vehicleTypes)]) {
        insertType.run(id, vt);
      }
    }
  });
  run();
  return getInstructorById(id);
}

export function listShifts(instructorId) {
  return getDb()
    .prepare('SELECT * FROM instructor_shifts WHERE instructor_id = ? ORDER BY weekday, start_time')
    .all(instructorId);
}

export function addShift(instructorId, { weekday, startTime, endTime, label = null }) {
  const db = getDb();
  const info = db
    .prepare(
      'INSERT INTO instructor_shifts (instructor_id, weekday, start_time, end_time, label) VALUES (?, ?, ?, ?, ?)'
    )
    .run(instructorId, weekday, startTime, endTime, label);
  return db.prepare('SELECT * FROM instructor_shifts WHERE id = ?').get(Number(info.lastInsertRowid));
}

export function replaceAllShifts(instructorId, shifts) {
  const db = getDb();
  const run = db.transaction(() => {
    db.prepare('DELETE FROM instructor_shifts WHERE instructor_id = ?').run(instructorId);
    const stmt = db.prepare(
      'INSERT INTO instructor_shifts (instructor_id, weekday, start_time, end_time, label) VALUES (?, ?, ?, ?, ?)'
    );
    for (const s of shifts) {
      stmt.run(instructorId, s.weekday, s.startTime, s.endTime, s.label ?? null);
    }
  });
  run();
  return listShifts(instructorId);
}

export function deleteShift(instructorId, shiftId) {
  const info = getDb()
    .prepare('DELETE FROM instructor_shifts WHERE id = ? AND instructor_id = ?')
    .run(shiftId, instructorId);
  return info.changes > 0;
}

export function listTimeOff({ instructorId = null, from = null, to = null, status = null } = {}) {
  const db = getDb();
  const clauses = [];
  const params = [];

  if (instructorId) {
    clauses.push('t.instructor_id = ?');
    params.push(instructorId);
  }
  if (status) {
    clauses.push('t.status = ?');
    params.push(status);
  }
  if (from) {
    clauses.push('t.end_at > ?');
    params.push(from);
  }
  if (to) {
    clauses.push('t.start_at < ?');
    params.push(to);
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  return db
    .prepare(
      `SELECT t.*, u.full_name AS instructor_name
       FROM instructor_time_off t
       JOIN instructors i ON i.id = t.instructor_id
       JOIN users u ON u.id = i.user_id
       ${where}
       ORDER BY t.start_at DESC`
    )
    .all(...params);
}

export function getTimeOffById(id) {
  return getDb().prepare('SELECT * FROM instructor_time_off WHERE id = ?').get(id);
}

export function insertTimeOff({ instructorId, kind, startAt, endAt, status, reason = null, createdBy = null }) {
  const db = getDb();
  const info = db
    .prepare(
      `INSERT INTO instructor_time_off (instructor_id, kind, start_at, end_at, status, reason, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(instructorId, kind, startAt, endAt, status, reason, createdBy);
  return getTimeOffById(Number(info.lastInsertRowid));
}

export function updateTimeOffStatus(id, { status, reason }) {
  const db = getDb();
  if (reason !== undefined) {
    db.prepare('UPDATE instructor_time_off SET status = ?, reason = ? WHERE id = ?').run(status, reason, id);
  } else {
    db.prepare('UPDATE instructor_time_off SET status = ? WHERE id = ?').run(status, id);
  }
  return getTimeOffById(id);
}

export function listAvailableUsersForInstructor() {
  return getDb()
    .prepare(
      `SELECT u.id, u.full_name, u.email, u.phone
       FROM users u
       WHERE u.role = 'instructor' AND u.is_active = 1
         AND NOT EXISTS (SELECT 1 FROM instructors i WHERE i.user_id = u.id)
       ORDER BY u.full_name`
    )
    .all();
}

