import { getDb } from '../../config/db.js';
import { utcNowSql } from '../../shared/time.js';

export function listLearners({ q, status, limit = 25, offset = 0 }) {
  const db = getDb();
  const where = [];
  const params = [];

  if (status) {
    where.push('status = ?');
    params.push(status);
  }
  if (q) {
    where.push('(full_name LIKE ? OR phone LIKE ? OR learner_code LIKE ? OR email LIKE ?)');
    const like = `%${q}%`;
    params.push(like, like, like, like);
  }

  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = db.prepare(`SELECT COUNT(*) AS cnt FROM learners ${clause}`).get(...params).cnt;
  const rows = db
    .prepare(
      `SELECT id, learner_code, user_id, status, full_name, date_of_birth, gender, phone,
              whatsapp_phone, email, area, city, wants_vehicle, has_learner_licence,
              prefers_female_instructor, created_at, updated_at
       FROM learners ${clause}
       ORDER BY created_at DESC, id DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset);

  return { rows, total };
}

export function searchLearners(q, limit = 20) {
  const term = String(q || '').trim();
  if (!term) return [];
  const db = getDb();
  return db
    .prepare(
      `SELECT id, learner_code, full_name, phone, email, status, area
       FROM learners
       WHERE full_name LIKE ? OR phone LIKE ? OR learner_code LIKE ?
       ORDER BY full_name COLLATE NOCASE ASC
       LIMIT ?`
    )
    .all(`%${term}%`, `${term}%`, `%${term}%`, limit);
}

export function getLearnerById(id) {
  return getDb().prepare('SELECT * FROM learners WHERE id = ?').get(Number(id));
}

export function getLearnerByPhone(phone) {
  if (!phone) return null;
  return getDb().prepare('SELECT * FROM learners WHERE phone = ?').get(phone);
}

export function isGuardianOfLearner(userId, learnerId) {
  const row = getDb()
    .prepare(
      `SELECT 1 FROM learner_guardians lg
       JOIN guardians g ON g.id = lg.guardian_id
       WHERE g.user_id = ? AND lg.learner_id = ?`
    )
    .get(Number(userId), Number(learnerId));
  return Boolean(row);
}

export function insertLearner(data) {
  const db = getDb();
  const now = utcNowSql();
  const info = db
    .prepare(
      `INSERT INTO learners (
         user_id, status, full_name, date_of_birth, gender, phone, whatsapp_phone, email,
         occupation, address_line, area, city, pincode, pickup_address, wants_vehicle,
         has_learner_licence, prefers_female_instructor, preferred_slot_note,
         emergency_contact_name, emergency_contact_phone, notes, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      data.userId || null,
      data.status || 'prospect',
      data.fullName,
      data.dateOfBirth || null,
      data.gender || null,
      data.phone || null,
      data.whatsappPhone || null,
      data.email || null,
      data.occupation || null,
      data.addressLine || null,
      data.area || null,
      data.city || 'Pune',
      data.pincode || null,
      data.pickupAddress || null,
      data.wantsVehicle || null,
      data.hasLearnerLicence ? 1 : 0,
      data.prefersFemaleInstructor ? 1 : 0,
      data.preferredSlotNote || null,
      data.emergencyContactName || null,
      data.emergencyContactPhone || null,
      data.notes || null,
      now,
      now
    );
  return getLearnerById(info.lastInsertRowid);
}

export function updateLearner(id, fields) {
  const db = getDb();
  const map = {
    status: 'status',
    fullName: 'full_name',
    dateOfBirth: 'date_of_birth',
    gender: 'gender',
    phone: 'phone',
    whatsappPhone: 'whatsapp_phone',
    email: 'email',
    occupation: 'occupation',
    addressLine: 'address_line',
    area: 'area',
    city: 'city',
    pincode: 'pincode',
    pickupAddress: 'pickup_address',
    wantsVehicle: 'wants_vehicle',
    hasLearnerLicence: 'has_learner_licence',
    prefersFemaleInstructor: 'prefers_female_instructor',
    preferredSlotNote: 'preferred_slot_note',
    emergencyContactName: 'emergency_contact_name',
    emergencyContactPhone: 'emergency_contact_phone',
    notes: 'notes',
    userId: 'user_id',
  };

  const sets = [];
  const params = [];
  for (const [k, col] of Object.entries(map)) {
    if (fields[k] !== undefined) {
      sets.push(`${col} = ?`);
      if (k === 'hasLearnerLicence' || k === 'prefersFemaleInstructor') {
        params.push(fields[k] ? 1 : 0);
      } else {
        params.push(fields[k] === '' ? null : fields[k]);
      }
    }
  }
  if (sets.length === 0) return getLearnerById(id);

  sets.push('updated_at = ?');
  params.push(utcNowSql(), Number(id));
  db.prepare(`UPDATE learners SET ${sets.join(', ')} WHERE id = ?`).run(...params);
  return getLearnerById(id);
}

export function listLearnerDocuments(learnerId) {
  return getDb()
    .prepare(
      `SELECT d.id, d.learner_id, d.doc_type, d.doc_number, d.file_url,
              d.verified_by, u.full_name AS verified_by_name, d.verified_at,
              d.expires_on, d.uploaded_at
       FROM learner_documents d
       LEFT JOIN users u ON u.id = d.verified_by
       WHERE d.learner_id = ?
       ORDER BY d.uploaded_at DESC, d.id DESC`
    )
    .all(Number(learnerId));
}

export function getLearnerDocument(learnerId, docId) {
  return getDb()
    .prepare('SELECT * FROM learner_documents WHERE learner_id = ? AND id = ?')
    .get(Number(learnerId), Number(docId));
}

export function insertLearnerDocument({ learnerId, docType, docNumber, fileUrl, expiresOn }) {
  const db = getDb();
  const info = db
    .prepare(
      `INSERT INTO learner_documents (learner_id, doc_type, doc_number, file_url, expires_on, uploaded_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(Number(learnerId), docType, docNumber || null, fileUrl, expiresOn || null, utcNowSql());
  return getLearnerDocument(learnerId, info.lastInsertRowid);
}

export function verifyLearnerDocument(learnerId, docId, verifiedBy) {
  const db = getDb();
  db.prepare(
    `UPDATE learner_documents SET verified_by = ?, verified_at = ? WHERE learner_id = ? AND id = ?`
  ).run(Number(verifiedBy), utcNowSql(), Number(learnerId), Number(docId));
  return getLearnerDocument(learnerId, docId);
}

export function listGuardiansForLearner(learnerId) {
  return getDb()
    .prepare(
      `SELECT g.id, g.user_id, g.full_name, g.phone, g.email, g.created_at,
              lg.relationship, lg.is_payer, lg.can_view_progress
       FROM learner_guardians lg
       JOIN guardians g ON g.id = lg.guardian_id
       WHERE lg.learner_id = ?
       ORDER BY lg.is_payer DESC, g.full_name ASC`
    )
    .all(Number(learnerId));
}

export function linkGuardian({ learnerId, fullName, phone, email, userId, relationship, isPayer, canViewProgress }) {
  const db = getDb();
  return db.transaction(() => {
    let guardian = null;
    if (phone) {
      guardian = db.prepare('SELECT * FROM guardians WHERE phone = ?').get(phone);
    }
    if (!guardian && email) {
      guardian = db.prepare('SELECT * FROM guardians WHERE email = ?').get(email);
    }
    if (!guardian) {
      const info = db
        .prepare(
          `INSERT INTO guardians (user_id, full_name, phone, email)
           VALUES (?, ?, ?, ?)`
        )
        .run(userId || null, fullName, phone || null, email || null);
      guardian = db.prepare('SELECT * FROM guardians WHERE id = ?').get(info.lastInsertRowid);
    }

    db.prepare(
      `INSERT INTO learner_guardians (learner_id, guardian_id, relationship, is_payer, can_view_progress)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(learner_id, guardian_id) DO UPDATE SET
         relationship = excluded.relationship,
         is_payer = excluded.is_payer,
         can_view_progress = excluded.can_view_progress`
    ).run(
      Number(learnerId),
      guardian.id,
      relationship || null,
      isPayer ? 1 : 0,
      canViewProgress ? 1 : 0
    );

    return {
      ...guardian,
      relationship: relationship || null,
      is_payer: isPayer ? 1 : 0,
      can_view_progress: canViewProgress ? 1 : 0,
    };
  })();
}

export function unlinkGuardian(learnerId, guardianId) {
  const info = getDb()
    .prepare('DELETE FROM learner_guardians WHERE learner_id = ? AND guardian_id = ?')
    .run(Number(learnerId), Number(guardianId));
  return info.changes > 0;
}

// Read-only queries across tables/views for one-page learner history
export function getEnquiriesForLearner(learnerId) {
  return getDb()
    .prepare(
      `SELECT e.*, c.name AS course_name
       FROM enquiries e
       LEFT JOIN courses c ON c.id = e.interested_course
       WHERE e.learner_id = ?
       ORDER BY e.created_at DESC`
    )
    .all(Number(learnerId));
}

export function getEnrollmentsForLearner(learnerId) {
  return getDb()
    .prepare(
      `SELECT e.*, c.name AS course_name, c.code AS course_code, c.vehicle_type,
              p.lessons_used, p.lessons_booked_ahead, p.extra_lessons_taken, p.lessons_remaining
       FROM enrollments e
       JOIN courses c ON c.id = e.course_id
       LEFT JOIN v_enrollment_progress p ON p.enrollment_id = e.id
       WHERE e.learner_id = ?
       ORDER BY e.enrolled_on DESC, e.id DESC`
    )
    .all(Number(learnerId));
}

export function getActiveEnrollments(learnerId) {
  return getDb()
    .prepare("SELECT * FROM enrollments WHERE learner_id = ? AND status = 'active'")
    .all(Number(learnerId));
}

export function getEnrollmentById(id) {
  return getDb().prepare('SELECT * FROM enrollments WHERE id = ?').get(Number(id));
}

export function getRecentLessonsForLearner(learnerId, includePrivateNote = false) {
  const noteCol = includePrivateNote ? 'ln.private_note,' : '';
  return getDb()
    .prepare(
      `SELECT l.id, l.enrollment_id, l.kind, l.status, l.start_at, l.end_at, l.is_extra,
              u.full_name AS instructor_name, v.fleet_no AS vehicle_fleet_no,
              ln.summary AS note_summary, ln.overall_rating, ln.homework, ${noteCol}
              ln.created_at AS note_created_at
       FROM lessons l
       LEFT JOIN instructors i ON i.id = l.instructor_id
       LEFT JOIN users u ON u.id = i.user_id
       LEFT JOIN vehicles v ON v.id = l.vehicle_id
       LEFT JOIN lesson_notes ln ON ln.lesson_id = l.id
       WHERE l.learner_id = ?
       ORDER BY l.start_at DESC
       LIMIT 30`
    )
    .all(Number(learnerId));
}

export function getInvoicesForLearner(learnerId) {
  return getDb()
    .prepare(
      `SELECT i.id, i.invoice_no, i.issued_on, i.due_on, i.status, i.total_paise,
              b.paid_paise, b.balance_paise
       FROM invoices i
       LEFT JOIN v_invoice_balance b ON b.invoice_id = i.id
       WHERE i.learner_id = ?
       ORDER BY i.issued_on DESC, i.id DESC`
    )
    .all(Number(learnerId));
}

export function getLicenceApplicationsForLearner(learnerId) {
  return getDb()
    .prepare(
      `SELECT * FROM licence_applications
       WHERE learner_id = ?
       ORDER BY created_at DESC, id DESC`
    )
    .all(Number(learnerId));
}

export function getDlTestBookingsInRange(from, to) {
  const where = ["r.appt_type = 'dl_test'", "r.status = 'booked'"];
  const params = [];
  if (from) {
    where.push('r.scheduled_at >= ?');
    params.push(from);
  }
  if (to) {
    where.push('r.scheduled_at <= ?');
    params.push(to);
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
