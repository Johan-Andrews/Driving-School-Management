import { getDb } from '../../config/db.js';
import { utcNowSql } from '../../shared/time.js';

export function getCourseById(courseId) {
  return getDb().prepare('SELECT * FROM courses WHERE id = ?').get(Number(courseId));
}

export function listEnrollments({ learnerId, status, limit = 25, offset = 0 }) {
  const db = getDb();
  const where = [];
  const params = [];
  if (learnerId) {
    where.push('e.learner_id = ?');
    params.push(Number(learnerId));
  }
  if (status) {
    where.push('e.status = ?');
    params.push(status);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = db.prepare(`SELECT COUNT(*) AS cnt FROM enrollments e ${clause}`).get(...params).cnt;
  const rows = db
    .prepare(
      `SELECT e.*, l.full_name AS learner_name, l.learner_code, l.phone AS learner_phone,
              c.name AS course_name, c.code AS course_code, c.vehicle_type,
              p.lessons_used, p.lessons_booked_ahead, p.extra_lessons_taken, p.lessons_remaining
       FROM enrollments e
       JOIN learners l ON l.id = e.learner_id
       JOIN courses c ON c.id = e.course_id
       LEFT JOIN v_enrollment_progress p ON p.enrollment_id = e.id
       ${clause}
       ORDER BY e.created_at DESC, e.id DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset);
  return { rows, total };
}

export function getEnrollmentById(id) {
  return getDb()
    .prepare(
      `SELECT e.*, l.full_name AS learner_name, l.learner_code, l.phone AS learner_phone, l.user_id AS learner_user_id,
              c.name AS course_name, c.code AS course_code, c.vehicle_type, c.pricing,
              p.lessons_used, p.lessons_booked_ahead, p.extra_lessons_taken, p.lessons_remaining
       FROM enrollments e
       JOIN learners l ON l.id = e.learner_id
       JOIN courses c ON c.id = e.course_id
       LEFT JOIN v_enrollment_progress p ON p.enrollment_id = e.id
       WHERE e.id = ?`
    )
    .get(Number(id));
}

export function getActiveEnrollments(learnerId) {
  return getDb()
    .prepare("SELECT * FROM enrollments WHERE learner_id = ? AND status = 'active'")
    .all(Number(learnerId));
}

export function createEnrollmentTx(payload) {
  const db = getDb();
  const now = utcNowSql();
  return db.transaction(() => {
    const info = db
      .prepare(
        `INSERT INTO enrollments (
           learner_id, course_id, status, enrolled_on, starts_on, ends_on,
           fee_agreed_paise, discount_paise, lessons_included, extra_lesson_price_paise,
           primary_instructor_id, pickup_required, pickup_address,
           terms_version, signed_at, signature_file_url, signed_ip, enrolled_by, notes,
           created_at, updated_at
         ) VALUES (?, ?, ?, date('now'), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        payload.learnerId,
        payload.courseId,
        payload.status || 'active',
        payload.startsOn || null,
        payload.endsOn || null,
        payload.feeAgreedPaise,
        payload.discountPaise || 0,
        payload.lessonsIncluded,
        payload.extraLessonPricePaise,
        payload.primaryInstructorId || null,
        payload.pickupRequired ? 1 : 0,
        payload.pickupAddress || null,
        payload.termsVersion || 'v1',
        payload.signatureFileUrl ? now : null,
        payload.signatureFileUrl || null,
        payload.signedIp || null,
        payload.enrolledBy || null,
        payload.notes || null,
        now,
        now
      );

    // Promote prospect -> active learner on enrollment
    db.prepare(
      `UPDATE learners SET status = 'active', updated_at = ?
       WHERE id = ? AND status = 'prospect'`
    ).run(now, payload.learnerId);

    // Copy signature reference into learner_documents if provided
    if (payload.signatureFileUrl) {
      db.prepare(
        `INSERT INTO learner_documents (learner_id, doc_type, file_url, uploaded_at)
         VALUES (?, 'signature', ?, ?)`
      ).run(payload.learnerId, payload.signatureFileUrl, now);
    }

    return getEnrollmentById(info.lastInsertRowid);
  })();
}

export function updateEnrollment(id, fields) {
  const db = getDb();
  const now = utcNowSql();
  const sets = [];
  const params = [];

  const map = {
    status: 'status',
    startsOn: 'starts_on',
    endsOn: 'ends_on',
    primaryInstructorId: 'primary_instructor_id',
    pickupRequired: 'pickup_required',
    pickupAddress: 'pickup_address',
    notes: 'notes',
    signatureFileUrl: 'signature_file_url',
    signedAt: 'signed_at',
    signedIp: 'signed_ip',
    termsVersion: 'terms_version',
  };

  for (const [k, col] of Object.entries(map)) {
    if (fields[k] !== undefined) {
      sets.push(`${col} = ?`);
      if (k === 'pickupRequired') params.push(fields[k] ? 1 : 0);
      else params.push(fields[k] === '' ? null : fields[k]);
    }
  }

  if (sets.length === 0) return getEnrollmentById(id);

  sets.push('updated_at = ?');
  params.push(now, Number(id));
  db.prepare(`UPDATE enrollments SET ${sets.join(', ')} WHERE id = ?`).run(...params);
  return getEnrollmentById(id);
}
