import { getDb } from '../../config/db.js';
import { utcNowSql } from '../../shared/time.js';

export function listApplications({ stage, q, limit = 100, offset = 0 }) {
  const db = getDb();
  const where = [];
  const params = [];

  if (stage) {
    where.push('la.stage = ?');
    params.push(stage);
  }
  if (q) {
    where.push('(l.full_name LIKE ? OR l.phone LIKE ? OR la.ll_number LIKE ? OR la.dl_number LIKE ?)');
    const like = `%${q}%`;
    params.push(like, like, like, like);
  }

  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = db
    .prepare(`SELECT COUNT(*) AS cnt FROM licence_applications la JOIN learners l ON l.id = la.learner_id ${clause}`)
    .get(...params).cnt;

  const rows = db
    .prepare(
      `SELECT la.*, l.full_name AS learner_name, l.learner_code, l.phone AS learner_phone,
              (SELECT COUNT(*) FROM rto_appointments r WHERE r.application_id = la.id) AS appointments_count,
              (SELECT MAX(r.scheduled_at) FROM rto_appointments r WHERE r.application_id = la.id AND r.status = 'booked') AS next_appointment_at
       FROM licence_applications la
       JOIN learners l ON l.id = la.learner_id
       ${clause}
       ORDER BY la.updated_at DESC, la.id DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset);

  return { rows, total };
}

export function getApplicationById(id) {
  const db = getDb();
  const app = db
    .prepare(
      `SELECT la.*, l.full_name AS learner_name, l.learner_code, l.phone AS learner_phone, l.user_id AS learner_user_id
       FROM licence_applications la
       JOIN learners l ON l.id = la.learner_id
       WHERE la.id = ?`
    )
    .get(Number(id));
  if (!app) return null;

  const history = db
    .prepare(
      `SELECT h.*, u.full_name AS changed_by_name
       FROM licence_stage_history h
       LEFT JOIN users u ON u.id = h.changed_by
       WHERE h.application_id = ?
       ORDER BY h.changed_at DESC, h.id DESC`
    )
    .all(Number(id));

  const appointments = db
    .prepare(
      `SELECT * FROM rto_appointments
       WHERE application_id = ?
       ORDER BY appt_type ASC, attempt_no DESC`
    )
    .all(Number(id));

  return { ...app, history, appointments };
}

export function getLatestApplicationForLearner(learnerId) {
  return getDb()
    .prepare('SELECT * FROM licence_applications WHERE learner_id = ? ORDER BY created_at DESC, id DESC LIMIT 1')
    .get(Number(learnerId));
}

export function getDlTestBookings(range = {}) {
  const where = ["r.appt_type = 'dl_test'", "r.status = 'booked'"];
  const params = [];
  if (range.from) {
    where.push('r.scheduled_at >= ?');
    params.push(range.from);
  }
  if (range.to) {
    where.push('r.scheduled_at <= ?');
    params.push(range.to);
  }
  return getDb()
    .prepare(
      `SELECT r.*, la.learner_id, l.full_name AS learner_name, l.phone AS learner_phone,
              la.ll_number, la.ll_expires_on
       FROM rto_appointments r
       JOIN licence_applications la ON la.id = r.application_id
       JOIN learners l ON l.id = la.learner_id
       WHERE ${where.join(' AND ')}
       ORDER BY r.scheduled_at ASC`
    )
    .all(...params);
}

export function listAlerts() {
  return getDb()
    .prepare(
      `SELECT v.*, l.full_name AS learner_name, l.phone AS learner_phone, l.learner_code
       FROM v_licence_alerts v
       JOIN learners l ON l.id = v.learner_id
       ORDER BY v.days_to_expiry ASC`
    )
    .all();
}

export function createApplication(data, actorId = null) {
  const db = getDb();
  const now = utcNowSql();
  return db.transaction(() => {
    const info = db
      .prepare(
        `INSERT INTO licence_applications (
           learner_id, enrollment_id, stage, rto_office, application_no,
           ll_number, ll_issued_on, dl_number, dl_issued_on, notes, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        data.learnerId,
        data.enrollmentId || null,
        data.stage || 'documents_pending',
        data.rtoOffice || 'Pune RTO',
        data.applicationNo || null,
        data.llNumber || null,
        data.llIssuedOn || null,
        data.dlNumber || null,
        data.dlIssuedOn || null,
        data.notes || null,
        now,
        now
      );

    db.prepare(
      `INSERT INTO licence_stage_history (application_id, from_stage, to_stage, changed_by, changed_at, note)
       VALUES (?, NULL, ?, ?, ?, ?)`
    ).run(info.lastInsertRowid, data.stage || 'documents_pending', actorId, now, 'Application created');

    return getApplicationById(info.lastInsertRowid);
  })();
}

export function updateApplication(id, fields, actorId = null, stageNote = null) {
  const db = getDb();
  const now = utcNowSql();
  return db.transaction(() => {
    const existing = db.prepare('SELECT * FROM licence_applications WHERE id = ?').get(Number(id));
    if (!existing) return null;

    const map = {
      stage: 'stage',
      rtoOffice: 'rto_office',
      applicationNo: 'application_no',
      llNumber: 'll_number',
      llIssuedOn: 'll_issued_on',
      dlNumber: 'dl_number',
      dlIssuedOn: 'dl_issued_on',
      notes: 'notes',
    };

    const sets = [];
    const params = [];
    for (const [k, col] of Object.entries(map)) {
      if (fields[k] !== undefined) {
        sets.push(`${col} = ?`);
        params.push(fields[k] === '' ? null : fields[k]);
      }
    }

    if (sets.length > 0) {
      sets.push('updated_at = ?');
      params.push(now, Number(id));
      db.prepare(`UPDATE licence_applications SET ${sets.join(', ')} WHERE id = ?`).run(...params);
    }

    if (fields.stage && fields.stage !== existing.stage) {
      db.prepare(
        `INSERT INTO licence_stage_history (application_id, from_stage, to_stage, changed_by, changed_at, note)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(Number(id), existing.stage, fields.stage, actorId, now, stageNote || null);
    }

    return getApplicationById(id);
  })();
}

export function getNextAttemptNo(applicationId, apptType) {
  const row = getDb()
    .prepare(
      `SELECT COALESCE(MAX(attempt_no), 0) + 1 AS next_no
       FROM rto_appointments WHERE application_id = ? AND appt_type = ?`
    )
    .get(Number(applicationId), apptType);
  return row.next_no;
}

export function createAppointment({ applicationId, apptType, attemptNo, scheduledAt, bookingRef, feePaise, status = 'booked' }) {
  const db = getDb();
  const info = db
    .prepare(
      `INSERT INTO rto_appointments (application_id, appt_type, attempt_no, scheduled_at, booking_ref, status, fee_paise)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(Number(applicationId), apptType, attemptNo, scheduledAt, bookingRef || null, status, feePaise ?? null);
  return db.prepare('SELECT * FROM rto_appointments WHERE id = ?').get(info.lastInsertRowid);
}

export function setAppointmentLesson(appointmentId, lessonId) {
  getDb()
    .prepare('UPDATE rto_appointments SET test_lesson_id = ? WHERE id = ?')
    .run(lessonId, Number(appointmentId));
}

export function getAppointmentById(appointmentId) {
  return getDb().prepare('SELECT * FROM rto_appointments WHERE id = ?').get(Number(appointmentId));
}

export function updateAppointmentResult(appointmentId, { status, failReason, resultAt }) {
  const db = getDb();
  db.prepare(
    `UPDATE rto_appointments
     SET status = ?, fail_reason = ?, result_at = ?
     WHERE id = ?`
  ).run(status, failReason || null, resultAt || utcNowSql(), Number(appointmentId));
  return getAppointmentById(appointmentId);
}
