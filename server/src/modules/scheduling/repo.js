import { getDb } from '../../config/db.js';

export function getSettingsMap() {
  const rows = getDb().prepare('SELECT key, value FROM school_settings').all();
  const map = {};
  for (const r of rows) map[r.key] = r.value;
  return map;
}

export function getSetting(key, fallback) {
  const row = getDb().prepare('SELECT value FROM school_settings WHERE key = ?').get(key);
  return row ? row.value : fallback;
}

export function getLearnerByUserId(userId) {
  return getDb().prepare('SELECT * FROM learners WHERE user_id = ?').get(userId);
}

export function getLearnerById(id) {
  return getDb().prepare('SELECT * FROM learners WHERE id = ?').get(id);
}

export function getGuardianLinkedLearnerIds(userId) {
  return getDb()
    .prepare(
      `SELECT lg.learner_id
       FROM learner_guardians lg
       JOIN guardians g ON g.id = lg.guardian_id
       WHERE g.user_id = ?`
    )
    .all(userId)
    .map((r) => r.learner_id);
}

export function getInstructorByUserId(userId) {
  return getDb()
    .prepare(
      `SELECT i.*, u.full_name
       FROM instructors i
       JOIN users u ON u.id = i.user_id
       WHERE i.user_id = ?`
    )
    .get(userId);
}

export function getInstructorBasic(id) {
  return getDb()
    .prepare(
      `SELECT i.*, u.full_name, u.phone
       FROM instructors i
       JOIN users u ON u.id = i.user_id
       WHERE i.id = ?`
    )
    .get(id);
}

export function getEnrollmentProgress(enrollmentId) {
  return getDb().prepare('SELECT * FROM v_enrollment_progress WHERE enrollment_id = ?').get(enrollmentId);
}

export function getEnrollmentProgressForLearner(learnerId) {
  return getDb().prepare('SELECT * FROM v_enrollment_progress WHERE learner_id = ? ORDER BY enrollment_id DESC').all(learnerId);
}

export function getActiveLearnersList() {
  return getDb()
    .prepare(
      `SELECT l.id, l.full_name, l.phone, l.prefers_female_instructor, l.address_line,
              e.id AS enrollment_id, c.name AS course_name, c.vehicle_type, c.lesson_minutes,
              e.pickup_required, e.pickup_address
       FROM learners l
       LEFT JOIN enrollments e ON e.learner_id = l.id AND e.status = 'active'
       LEFT JOIN courses c ON c.id = e.course_id
       WHERE l.status IN ('active', 'prospect')
       ORDER BY l.full_name ASC`
    )
    .all();
}

export function getActiveInstructorsForScheduling({ vehicleType = null, weekday = null, instructorId = null } = {}) {
  const db = getDb();
  const clauses = ['i.is_active = 1'];
  const params = [];

  if (vehicleType) {
    clauses.push('EXISTS (SELECT 1 FROM instructor_vehicle_types ivt WHERE ivt.instructor_id = i.id AND ivt.vehicle_type = ?)');
    params.push(vehicleType);
  }
  if (instructorId) {
    clauses.push('i.id = ?');
    params.push(instructorId);
  }

  const rows = db
    .prepare(
      `SELECT i.id, i.user_id, i.employee_code, i.gender, u.full_name, u.phone
       FROM instructors i
       JOIN users u ON u.id = i.user_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY u.full_name ASC`
    )
    .all(...params);

  return rows.map((row) => {
    const shiftClauses = ['instructor_id = ?'];
    const shiftParams = [row.id];
    if (weekday) {
      shiftClauses.push('weekday = ?');
      shiftParams.push(weekday);
    }
    const shifts = db
      .prepare(`SELECT * FROM instructor_shifts WHERE ${shiftClauses.join(' AND ')} ORDER BY weekday, start_time`)
      .all(...shiftParams);
    const vehicleTypes = db
      .prepare('SELECT vehicle_type FROM instructor_vehicle_types WHERE instructor_id = ?')
      .all(row.id)
      .map((r) => r.vehicle_type);
    return { ...row, shifts, vehicle_types: vehicleTypes };
  });
}

export function getApprovedTimeOffBetween(fromUtc, toUtc) {
  return getDb()
    .prepare(
      `SELECT * FROM instructor_time_off
       WHERE status = 'approved' AND start_at < ? AND end_at > ?`
    )
    .all(toUtc, fromUtc);
}

export function getActiveVehicles(vehicleType = null) {
  const db = getDb();
  const clauses = ["v.status <> 'retired'"];
  const params = [];
  if (vehicleType) {
    clauses.push('v.vehicle_type = ?');
    params.push(vehicleType);
  }
  const rows = db
    .prepare(
      `SELECT v.*,
              (SELECT MAX(vd.expires_on) FROM vehicle_documents vd WHERE vd.vehicle_id = v.id AND vd.doc_type = 'insurance') AS insurance_expires_on
       FROM vehicles v
       WHERE ${clauses.join(' AND ')}
       ORDER BY v.fleet_no ASC`
    )
    .all(...params);
  return rows;
}

export function getVehicleDowntimeBetween(fromUtc, toUtc) {
  return getDb()
    .prepare(
      `SELECT * FROM vehicle_downtime
       WHERE start_at < ? AND COALESCE(end_at, '9999-12-31 23:59:59') > ?`
    )
    .all(toUtc, fromUtc);
}

export function getOccupiedSlotsBetween(fromUtc, toUtc) {
  return getDb()
    .prepare(
      `SELECT resource_type, resource_id, slot_start, lesson_id
       FROM lesson_slots
       WHERE slot_start >= ? AND slot_start < ?`
    )
    .all(fromUtc, toUtc);
}

export function getLessonById(id) {
  return getDb()
    .prepare(
      `SELECT l.*,
              lr.full_name AS learner_name, lr.phone AS learner_phone, lr.prefers_female_instructor,
              iu.full_name AS instructor_name, i.gender AS instructor_gender,
              v.fleet_no, v.vehicle_type, v.registration_no,
              ss.name AS simulator_name,
              c.name AS course_name,
              ep.lessons_included, ep.lessons_used, ep.lessons_remaining
       FROM lessons l
       JOIN learners lr ON lr.id = l.learner_id
       LEFT JOIN instructors i ON i.id = l.instructor_id
       LEFT JOIN users iu ON iu.id = i.user_id
       LEFT JOIN vehicles v ON v.id = l.vehicle_id
       LEFT JOIN simulator_stations ss ON ss.id = l.simulator_station_id
       LEFT JOIN enrollments e ON e.id = l.enrollment_id
       LEFT JOIN courses c ON c.id = e.course_id
       LEFT JOIN v_enrollment_progress ep ON ep.enrollment_id = l.enrollment_id
       WHERE l.id = ?`
    )
    .get(id);
}

export function listLessons({
  from = null,
  to = null,
  learnerId = null,
  learnerIds = null,
  instructorId = null,
  vehicleId = null,
  status = null,
  kind = null,
  limit = 100,
} = {}) {
  const db = getDb();
  const clauses = [];
  const params = [];

  if (from) {
    clauses.push('l.end_at > ?');
    params.push(from);
  }
  if (to) {
    clauses.push('l.start_at < ?');
    params.push(to);
  }
  if (learnerId) {
    clauses.push('l.learner_id = ?');
    params.push(learnerId);
  }
  if (Array.isArray(learnerIds)) {
    if (learnerIds.length === 0) return [];
    clauses.push(`l.learner_id IN (${learnerIds.map(() => '?').join(',')})`);
    params.push(...learnerIds);
  }
  if (instructorId) {
    clauses.push('l.instructor_id = ?');
    params.push(instructorId);
  }
  if (vehicleId) {
    clauses.push('l.vehicle_id = ?');
    params.push(vehicleId);
  }
  if (status) {
    clauses.push('l.status = ?');
    params.push(status);
  }
  if (kind) {
    clauses.push('l.kind = ?');
    params.push(kind);
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  params.push(limit);

  return db
    .prepare(
      `SELECT l.*,
              lr.full_name AS learner_name, lr.phone AS learner_phone,
              iu.full_name AS instructor_name, i.gender AS instructor_gender,
              v.fleet_no, v.vehicle_type,
              ss.name AS simulator_name,
              c.name AS course_name,
              ep.lessons_included, ep.lessons_used, ep.lessons_remaining,
              EXISTS (SELECT 1 FROM lesson_notes ln WHERE ln.lesson_id = l.id) AS has_note
       FROM lessons l
       JOIN learners lr ON lr.id = l.learner_id
       LEFT JOIN instructors i ON i.id = l.instructor_id
       LEFT JOIN users iu ON iu.id = i.user_id
       LEFT JOIN vehicles v ON v.id = l.vehicle_id
       LEFT JOIN simulator_stations ss ON ss.id = l.simulator_station_id
       LEFT JOIN enrollments e ON e.id = l.enrollment_id
       LEFT JOIN courses c ON c.id = e.course_id
       LEFT JOIN v_enrollment_progress ep ON ep.enrollment_id = l.enrollment_id
       ${where}
       ORDER BY l.start_at ASC
       LIMIT ?`
    )
    .all(...params);
}

export function insertLesson(data) {
  const db = getDb();
  const info = db
    .prepare(
      `INSERT INTO lessons (
         learner_id, enrollment_id, kind, instructor_id, vehicle_id, simulator_station_id,
         start_at, end_at, status, is_extra, pickup_required, pickup_address, pickup_lat, pickup_lng, booked_by
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      data.learnerId,
      data.enrollmentId ?? null,
      data.kind,
      data.instructorId ?? null,
      data.vehicleId ?? null,
      data.simulatorStationId ?? null,
      data.startAt,
      data.endAt,
      data.status || 'scheduled',
      data.isExtra ? 1 : 0,
      data.pickupRequired ? 1 : 0,
      data.pickupAddress ?? null,
      data.pickupLat ?? null,
      data.pickupLng ?? null,
      data.bookedBy ?? null
    );
  return getLessonById(Number(info.lastInsertRowid));
}

export function updateLesson(id, patch) {
  const db = getDb();
  const fields = [];
  const params = [];
  const map = {
    startAt: 'start_at',
    endAt: 'end_at',
    instructorId: 'instructor_id',
    vehicleId: 'vehicle_id',
    simulatorStationId: 'simulator_station_id',
    status: 'status',
    pickupAddress: 'pickup_address',
    cancelledAt: 'cancelled_at',
    cancelledBy: 'cancelled_by',
    cancelReason: 'cancel_reason',
  };
  for (const [k, col] of Object.entries(map)) {
    if (patch[k] !== undefined) {
      fields.push(`${col} = ?`);
      params.push(patch[k]);
    }
  }
  if (patch.pickupRequired !== undefined) {
    fields.push('pickup_required = ?');
    params.push(patch.pickupRequired ? 1 : 0);
  }
  if (fields.length === 0) return getLessonById(id);

  fields.push("updated_at = datetime('now')");
  params.push(id);
  db.prepare(`UPDATE lessons SET ${fields.join(', ')} WHERE id = ?`).run(...params);
  return getLessonById(id);
}

export function insertChangeLog({ lessonId, changeType, oldValues, newValues, reason = null, incidentId = null, changedBy = null }) {
  return getDb()
    .prepare(
      `INSERT INTO lesson_change_log (lesson_id, change_type, old_values, new_values, reason, incident_id, changed_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      lessonId,
      changeType,
      oldValues ? JSON.stringify(oldValues) : null,
      newValues ? JSON.stringify(newValues) : null,
      reason,
      incidentId,
      changedBy
    );
}

export function listChangeLog(lessonId = null, limit = 50) {
  const db = getDb();
  if (lessonId) {
    return db
      .prepare(
        `SELECT cl.*, u.full_name AS changed_by_name
         FROM lesson_change_log cl
         LEFT JOIN users u ON u.id = cl.changed_by
         WHERE cl.lesson_id = ?
         ORDER BY cl.changed_at DESC, cl.id DESC`
      )
      .all(lessonId);
  }
  return db
    .prepare(
      `SELECT cl.*, u.full_name AS changed_by_name, lr.full_name AS learner_name
       FROM lesson_change_log cl
       JOIN lessons l ON l.id = cl.lesson_id
       JOIN learners lr ON lr.id = l.learner_id
       LEFT JOIN users u ON u.id = cl.changed_by
       ORDER BY cl.changed_at DESC, cl.id DESC
       LIMIT ?`
    )
    .all(limit);
}

export function insertSickTimeOff({ instructorId, startAt, endAt, reason, createdBy }) {
  const info = getDb()
    .prepare(
      `INSERT INTO instructor_time_off (instructor_id, kind, start_at, end_at, status, reason, created_by)
       VALUES (?, 'sick', ?, ?, 'approved', ?, ?)`
    )
    .run(instructorId, startAt, endAt, reason, createdBy ?? null);
  return Number(info.lastInsertRowid);
}

export function getLastPracticeLessonForLearner(learnerId) {
  return getDb()
    .prepare(
      `SELECT l.instructor_id, l.vehicle_id, v.vehicle_type, e.id AS enrollment_id
       FROM lessons l
       LEFT JOIN vehicles v ON v.id = l.vehicle_id
       LEFT JOIN enrollments e ON e.id = l.enrollment_id
       WHERE l.learner_id = ? AND l.kind = 'driving' AND l.status IN ('completed', 'scheduled', 'confirmed')
         AND l.instructor_id IS NOT NULL AND l.vehicle_id IS NOT NULL
       ORDER BY CASE WHEN l.status = 'completed' THEN 0 ELSE 1 END, l.start_at DESC
       LIMIT 1`
    )
    .get(learnerId);
}

export function getVehicleById(id) {
  return getDb()
    .prepare(
      `SELECT v.*,
              (SELECT MAX(vd.expires_on) FROM vehicle_documents vd WHERE vd.vehicle_id = v.id AND vd.doc_type = 'insurance') AS insurance_expires_on
       FROM vehicles v
       WHERE v.id = ?`
    )
    .get(id);
}

export function getInstructorCertifiedVehicleTypes(instructorId) {
  return getDb()
    .prepare('SELECT vehicle_type FROM instructor_vehicle_types WHERE instructor_id = ?')
    .all(instructorId)
    .map((r) => r.vehicle_type);
}

export function getInstructorHoursBetween({ instructorId, from, to }) {
  const rows = getDb()
    .prepare(
      `SELECT id, learner_id, kind, start_at, end_at,
              (CAST(strftime('%s', end_at) AS INTEGER) - CAST(strftime('%s', start_at) AS INTEGER)) / 60 AS minutes
       FROM lessons
       WHERE instructor_id = ? AND status = 'completed' AND start_at >= ? AND start_at < ?
       ORDER BY start_at ASC`
    )
    .all(instructorId, from, to);
  const totalMinutes = rows.reduce((sum, r) => sum + Number(r.minutes || 0), 0);
  return {
    instructorId,
    from,
    to,
    lessonCount: rows.length,
    totalMinutes,
    totalHours: Number((totalMinutes / 60).toFixed(2)),
    lessons: rows,
  };
}

export function getLessonsForVehicleBetween(vehicleId, from, to) {
  return listLessons({ vehicleId, from, to, limit: 500 });
}

export function getLessonsForInstructorBetween(instructorId, from, to) {
  return listLessons({ instructorId, from, to, limit: 500 });
}

export function getActiveSimulatorStations() {
  return getDb().prepare('SELECT * FROM simulator_stations WHERE is_active = 1 ORDER BY name').all();
}

export function listSimulatorStations() {
  return getDb().prepare('SELECT * FROM simulator_stations ORDER BY name').all();
}

export function createSimulatorStation({ name, isActive = true }) {
  const db = getDb();
  const info = db
    .prepare('INSERT INTO simulator_stations (name, is_active) VALUES (?, ?)')
    .run(name, isActive ? 1 : 0);
  return db.prepare('SELECT * FROM simulator_stations WHERE id = ?').get(Number(info.lastInsertRowid));
}

export function updateSimulatorStation(id, isActive) {
  const db = getDb();
  db.prepare('UPDATE simulator_stations SET is_active = ? WHERE id = ?').run(isActive ? 1 : 0, id);
  return db.prepare('SELECT * FROM simulator_stations WHERE id = ?').get(id);
}

export function listClassSessions({ from = null, to = null } = {}) {
  const db = getDb();
  const clauses = [];
  const params = [];
  if (from) {
    clauses.push('cs.end_at > ?');
    params.push(from);
  }
  if (to) {
    clauses.push('cs.start_at < ?');
    params.push(to);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const sessions = db
    .prepare(
      `SELECT cs.*, iu.full_name AS instructor_name,
              (SELECT COUNT(*) FROM class_attendance ca WHERE ca.class_session_id = cs.id) AS enrolled_count,
              (SELECT COUNT(*) FROM class_attendance ca WHERE ca.class_session_id = cs.id AND ca.attended = 1) AS attended_count
       FROM class_sessions cs
       LEFT JOIN instructors i ON i.id = cs.instructor_id
       LEFT JOIN users iu ON iu.id = i.user_id
       ${where}
       ORDER BY cs.start_at DESC`
    )
    .all(...params);
  return sessions;
}

export function getClassSessionById(id) {
  const db = getDb();
  const session = db
    .prepare(
      `SELECT cs.*, iu.full_name AS instructor_name
       FROM class_sessions cs
       LEFT JOIN instructors i ON i.id = cs.instructor_id
       LEFT JOIN users iu ON iu.id = i.user_id
       WHERE cs.id = ?`
    )
    .get(id);
  if (!session) return null;
  const attendance = db
    .prepare(
      `SELECT ca.*, lr.full_name AS learner_name, lr.phone AS learner_phone
       FROM class_attendance ca
       JOIN learners lr ON lr.id = ca.learner_id
       WHERE ca.class_session_id = ?
       ORDER BY lr.full_name`
    )
    .all(id);
  return { ...session, attendance };
}

export function createClassSession(data) {
  const db = getDb();
  const info = db
    .prepare(
      `INSERT INTO class_sessions (title, vehicle_type, instructor_id, start_at, end_at, room, capacity)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      data.title,
      data.vehicleType ?? null,
      data.instructorId ?? null,
      data.startAt,
      data.endAt,
      data.room ?? null,
      data.capacity ?? 20
    );
  return getClassSessionById(Number(info.lastInsertRowid));
}

export function upsertClassAttendance(sessionId, records) {
  const db = getDb();
  const run = db.transaction(() => {
    const stmt = db.prepare(
      `INSERT INTO class_attendance (class_session_id, learner_id, enrollment_id, attended)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(class_session_id, learner_id) DO UPDATE SET
         attended = excluded.attended,
         enrollment_id = COALESCE(excluded.enrollment_id, class_attendance.enrollment_id)`
    );
    for (const r of records) {
      stmt.run(sessionId, r.learnerId, r.enrollmentId ?? null, r.attended ? 1 : 0);
    }
  });
  run();
  return getClassSessionById(sessionId);
}

