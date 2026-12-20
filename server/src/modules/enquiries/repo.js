import { getDb } from '../../config/db.js';
import { utcNowSql } from '../../shared/time.js';

export function listActiveCourses() {
  return getDb()
    .prepare(
      `SELECT id, code, name, vehicle_type, pricing, price_paise, lessons_included, lesson_minutes,
              extra_lesson_price_paise, includes_pickup, includes_theory, simulator_sessions,
              includes_licence_help, includes_rto_booking, includes_test_day_car
       FROM courses WHERE is_active = 1 ORDER BY price_paise ASC`
    )
    .all();
}

export function listEnquiries({ status, source, q, followUpDue, limit = 50, offset = 0 }) {
  const db = getDb();
  const where = [];
  const params = [];

  if (status) {
    where.push('e.status = ?');
    params.push(status);
  }
  if (source) {
    where.push('e.source = ?');
    params.push(source);
  }
  if (q) {
    where.push('(l.full_name LIKE ? OR l.phone LIKE ? OR l.area LIKE ?)');
    const like = `%${q}%`;
    params.push(like, like, like);
  }
  if (followUpDue === 'true' || followUpDue === '1') {
    where.push("e.status NOT IN ('converted','lost') AND e.next_follow_up_at IS NOT NULL AND e.next_follow_up_at <= datetime('now', '+1 day')");
  }

  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = db
    .prepare(`SELECT COUNT(*) AS cnt FROM enquiries e JOIN learners l ON l.id = e.learner_id ${clause}`)
    .get(...params).cnt;

  const rows = db
    .prepare(
      `SELECT e.*,
              l.learner_code, l.full_name, l.phone, l.email, l.area, l.pickup_address,
              l.wants_vehicle, l.has_learner_licence, l.prefers_female_instructor, l.preferred_slot_note,
              c.name AS course_name, c.price_paise AS course_price_paise,
              u.full_name AS assigned_to_name,
              (SELECT COUNT(*) FROM enquiry_notes n WHERE n.enquiry_id = e.id) AS notes_count
       FROM enquiries e
       JOIN learners l ON l.id = e.learner_id
       LEFT JOIN courses c ON c.id = e.interested_course
       LEFT JOIN users u ON u.id = e.assigned_to
       ${clause}
       ORDER BY
         CASE WHEN e.status IN ('converted','lost') THEN 1 ELSE 0 END ASC,
         COALESCE(e.next_follow_up_at, '9999-12-31 23:59:59') ASC,
         e.created_at DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset);

  return { rows, total };
}

export function getEnquiryStats() {
  return getDb()
    .prepare(
      `SELECT
         COUNT(*) AS total_enquiries,
         SUM(CASE WHEN source = 'call' THEN 1 ELSE 0 END) AS phone_call_enquiries,
         SUM(CASE WHEN status NOT IN ('converted','lost') AND (next_follow_up_at IS NOT NULL OR status = 'contacted') THEN 1 ELSE 0 END) AS pending_follow_ups,
         SUM(CASE WHEN status = 'converted' THEN 1 ELSE 0 END) AS converted_enquiries,
         ROUND(
           CASE WHEN COUNT(*) = 0 THEN 0
           ELSE 100.0 * SUM(CASE WHEN status = 'converted' THEN 1 ELSE 0 END) / COUNT(*)
           END,
           1
         ) AS conversion_rate_pct
       FROM enquiries`
    )
    .get();
}

export function getEnquiryById(id) {
  const db = getDb();
  const enquiry = db
    .prepare(
      `SELECT e.*,
              l.learner_code, l.full_name, l.phone, l.email, l.area, l.address_line,
              l.pickup_address, l.wants_vehicle, l.has_learner_licence, l.prefers_female_instructor,
              l.preferred_slot_note, l.status AS learner_status,
              c.name AS course_name, c.price_paise AS course_price_paise, c.vehicle_type AS course_vehicle_type,
              u.full_name AS assigned_to_name
       FROM enquiries e
       JOIN learners l ON l.id = e.learner_id
       LEFT JOIN courses c ON c.id = e.interested_course
       LEFT JOIN users u ON u.id = e.assigned_to
       WHERE e.id = ?`
    )
    .get(Number(id));
  if (!enquiry) return null;

  const notes = db
    .prepare(
      `SELECT n.id, n.enquiry_id, n.note, n.created_by, u.full_name AS author_name, n.created_at
       FROM enquiry_notes n
       LEFT JOIN users u ON u.id = n.created_by
       WHERE n.enquiry_id = ?
       ORDER BY n.created_at DESC, n.id DESC`
    )
    .all(Number(id));

  return { ...enquiry, notes };
}

export function createEnquiryWithLearner(data) {
  const db = getDb();
  const now = utcNowSql();

  return db.transaction(() => {
    let learner = db.prepare('SELECT id, full_name, phone, learner_code FROM learners WHERE phone = ?').get(data.phone);
    const deduped = Boolean(learner);

    if (!learner) {
      const info = db
        .prepare(
          `INSERT INTO learners (
             full_name, phone, email, status, area, address_line, pickup_address,
             wants_vehicle, has_learner_licence, prefers_female_instructor, preferred_slot_note,
             created_at, updated_at
           ) VALUES (?, ?, ?, 'prospect', ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          data.fullName,
          data.phone,
          data.email || null,
          data.pickupArea || null,
          data.pickupAddress || data.pickupArea || null,
          data.pickupAddress || data.pickupArea || null,
          data.vehicleType || null,
          data.hasLl ? 1 : 0,
          data.prefersFemaleInstructor ? 1 : 0,
          data.preferredSlotNote || null,
          now,
          now
        );
      learner = db.prepare('SELECT id, full_name, phone, learner_code FROM learners WHERE id = ?').get(info.lastInsertRowid);
    } else if (data.preferredSlotNote || data.pickupAddress || data.pickupArea || data.vehicleType) {
      db.prepare(
        `UPDATE learners SET
           wants_vehicle = COALESCE(?, wants_vehicle),
           has_learner_licence = CASE WHEN ? = 1 THEN 1 ELSE has_learner_licence END,
           preferred_slot_note = COALESCE(?, preferred_slot_note),
           pickup_address = COALESCE(?, pickup_address),
           area = COALESCE(?, area),
           updated_at = ?
         WHERE id = ?`
      ).run(
        data.vehicleType || null,
        data.hasLl ? 1 : 0,
        data.preferredSlotNote || null,
        data.pickupAddress || null,
        data.pickupArea || null,
        now,
        learner.id
      );
    }

    const createdAt = data.enquiryDate || now;
    const enqInfo = db
      .prepare(
        `INSERT INTO enquiries (
           learner_id, source, status, interested_course, assigned_to,
           next_follow_up_at, created_by, created_at, updated_at
         ) VALUES (?, ?, 'new', ?, ?, ?, ?, ?, ?)`
      )
      .run(
        learner.id,
        data.source || 'website',
        data.interestedCourseId || null,
        data.assignedTo || null,
        data.nextFollowUpAt || null,
        data.createdBy || null,
        createdAt,
        now
      );

    const noteParts = [];
    if (data.vehicleType) noteParts.push(`Vehicle: ${data.vehicleType}`);
    if (data.hasLl) noteParts.push('Has LL: Yes');
    if (data.pickupArea) noteParts.push(`Area: ${data.pickupArea}`);
    if (data.notes) noteParts.push(data.notes);
    if (noteParts.length) {
      db.prepare('INSERT INTO enquiry_notes (enquiry_id, note, created_by, created_at) VALUES (?, ?, ?, ?)').run(
        enqInfo.lastInsertRowid,
        noteParts.join(' | '),
        data.createdBy || null,
        now
      );
    }

    return { enquiryId: enqInfo.lastInsertRowid, learner, deduped };
  })();
}

export function updateEnquiry(id, fields) {
  const db = getDb();
  const sets = [];
  const params = [];

  const map = {
    status: 'status',
    interestedCourseId: 'interested_course',
    assignedTo: 'assigned_to',
    nextFollowUpAt: 'next_follow_up_at',
    lostReason: 'lost_reason',
    convertedAt: 'converted_at',
  };

  for (const [k, col] of Object.entries(map)) {
    if (fields[k] !== undefined) {
      sets.push(`${col} = ?`);
      params.push(fields[k] === '' ? null : fields[k]);
    }
  }
  if (sets.length === 0) return getEnquiryById(id);

  sets.push('updated_at = ?');
  params.push(utcNowSql(), Number(id));
  db.prepare(`UPDATE enquiries SET ${sets.join(', ')} WHERE id = ?`).run(...params);
  return getEnquiryById(id);
}

export function addNote(enquiryId, note, createdBy) {
  const db = getDb();
  const now = utcNowSql();
  const info = db
    .prepare('INSERT INTO enquiry_notes (enquiry_id, note, created_by, created_at) VALUES (?, ?, ?, ?)')
    .run(Number(enquiryId), note, createdBy || null, now);
  return db
    .prepare(
      `SELECT n.id, n.enquiry_id, n.note, n.created_by, u.full_name AS author_name, n.created_at
       FROM enquiry_notes n
       LEFT JOIN users u ON u.id = n.created_by
       WHERE n.id = ?`
    )
    .get(info.lastInsertRowid);
}
