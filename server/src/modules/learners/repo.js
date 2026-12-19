import { getDb } from '../../config/db.js';
import { utcNowSql } from '../../shared/time.js';

function hasWantsVehiclesCol(db) {
  const cols = db.prepare('PRAGMA table_info(learners)').all();
  return cols.some((c) => c.name === 'wants_vehicles');
}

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
  const multiCol = hasWantsVehiclesCol(db) ? ', wants_vehicles' : '';
  const rows = db
    .prepare(
      `SELECT id, learner_code, user_id, status, full_name, date_of_birth, gender, phone,
              whatsapp_phone, email, area, city, wants_vehicle${multiCol}, has_learner_licence,
              prefers_female_instructor, created_at, updated_at,
              (SELECT d.id FROM learner_documents d WHERE d.learner_id = learners.id ORDER BY d.uploaded_at DESC, d.id DESC LIMIT 1) AS latest_doc_id,
              (SELECT COALESCE(d.doc_number, d.file_url) FROM learner_documents d WHERE d.learner_id = learners.id ORDER BY d.uploaded_at DESC, d.id DESC LIMIT 1) AS latest_doc_name,
              (SELECT COUNT(*) FROM learner_documents d WHERE d.learner_id = learners.id) AS docs_count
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
  const vehiclesList = Array.isArray(data.wantsVehicles) && data.wantsVehicles.length > 0
    ? [...new Set(data.wantsVehicles)]
    : data.wantsVehicle
    ? [data.wantsVehicle]
    : [];
  const primaryVehicle = vehiclesList[0] || null;
  const multiVehicles = vehiclesList.length ? vehiclesList.join(',') : null;
  const useMulti = hasWantsVehiclesCol(db);

  const info = db
    .prepare(
      `INSERT INTO learners (
         user_id, status, full_name, date_of_birth, gender, phone, whatsapp_phone, email,
         occupation, address_line, area, city, pincode, pickup_address, wants_vehicle${useMulti ? ', wants_vehicles' : ''},
         has_learner_licence, prefers_female_instructor, preferred_slot_note,
         emergency_contact_name, emergency_contact_phone, notes, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?${useMulti ? ', ?' : ''}, ?, ?, ?, ?, ?, ?, ?, ?)`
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
      primaryVehicle,
      ...(useMulti ? [multiVehicles] : []),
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

export function getLearnerDependencies(learnerId) {
  const db = getDb();
  const id = Number(learnerId);
  return db
    .prepare(
      `SELECT
         (SELECT COUNT(*) FROM enrollments WHERE learner_id = ?) AS enrollments,
         (SELECT COUNT(*) FROM lessons WHERE learner_id = ?) AS lessons,
         (SELECT COUNT(*) FROM invoices WHERE learner_id = ?) AS invoices,
         (SELECT COUNT(*) FROM payments WHERE learner_id = ?) AS payments,
         (SELECT COUNT(*) FROM licence_applications WHERE learner_id = ?) AS licence_applications`
    )
    .get(id, id, id, id, id);
}

export function deleteLearnerTx(learnerId) {
  const db = getDb();
  const id = Number(learnerId);
  return db.transaction(() => {
    db.prepare('DELETE FROM enquiries WHERE learner_id = ?').run(id);
    const info = db.prepare('DELETE FROM learners WHERE id = ?').run(id);
    return info.changes > 0;
  })();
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

export function deleteLearnerDocument(learnerId, docId) {
  const info = getDb()
    .prepare('DELETE FROM learner_documents WHERE learner_id = ? AND id = ?')
    .run(Number(learnerId), Number(docId));
  return info.changes > 0;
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

// ---------------------------------------------------------------------
// Role-based Dashboard queries (read-only across tables/views)
// ---------------------------------------------------------------------
export function getOwnerDashboardData() {
  const db = getDb();
  const counts = db
    .prepare(
      `SELECT
         (SELECT COUNT(*) FROM learners WHERE status = 'active') AS active_learners,
         (SELECT COUNT(*) FROM learners WHERE status = 'prospect') AS prospects,
         (SELECT COUNT(*) FROM enquiries WHERE status NOT IN ('converted','lost')) AS open_enquiries,
         (SELECT COUNT(*) FROM enquiries WHERE status NOT IN ('converted','lost') AND next_follow_up_at IS NOT NULL AND next_follow_up_at <= datetime('now', '+1 day')) AS follow_ups_due,
         (SELECT COUNT(*) FROM enrollments WHERE status = 'active') AS active_enrollments,
         (SELECT COUNT(*) FROM v_licence_alerts) AS licence_alerts,
         (SELECT COUNT(*) FROM learner_documents WHERE verified_at IS NULL) AS pending_docs,
         (SELECT COALESCE(SUM(outstanding_paise), 0) FROM v_learner_outstanding) AS outstanding_paise,
         (SELECT COALESCE(SUM(amount_paise), 0) FROM payments WHERE status = 'completed' AND strftime('%Y-%m', received_at, '+330 minutes') = strftime('%Y-%m', 'now', '+330 minutes')) AS collections_month_paise,
         (SELECT COUNT(*) FROM users WHERE is_active = 1) AS active_users`
    )
    .get();

  const usersByRole = db
    .prepare('SELECT role, COUNT(*) AS count FROM users WHERE is_active = 1 GROUP BY role ORDER BY role ASC')
    .all();

  const upcomingDlTests = db
    .prepare(
      `SELECT r.id, r.scheduled_at, r.attempt_no, r.appt_type, la.learner_id, l.full_name AS learner_name, la.ll_expires_on
       FROM rto_appointments r
       JOIN licence_applications la ON la.id = r.application_id
       JOIN learners l ON l.id = la.learner_id
       WHERE r.status = 'booked'
       ORDER BY r.scheduled_at ASC
       LIMIT 6`
    )
    .all();

  const licenceAlerts = db
    .prepare(
      `SELECT v.application_id, v.learner_id, l.full_name AS learner_name, v.alert, v.ll_expires_on, v.days_to_expiry
       FROM v_licence_alerts v
       JOIN learners l ON l.id = v.learner_id
       ORDER BY v.days_to_expiry ASC
       LIMIT 6`
    )
    .all();

  const recentAudit = db
    .prepare(
      `SELECT a.id, a.action, a.entity_type, a.entity_id, a.at, u.full_name AS actor_name
       FROM audit_log a
       LEFT JOIN users u ON u.id = a.actor_id
       ORDER BY a.id DESC
       LIMIT 8`
    )
    .all();

  return { counts, usersByRole, upcomingDlTests, licenceAlerts, recentAudit };
}

export function getOfficeDashboardData() {
  const db = getDb();
  const counts = db
    .prepare(
      `SELECT
         (SELECT COUNT(*) FROM enquiries WHERE status NOT IN ('converted','lost')) AS open_enquiries,
         (SELECT COUNT(*) FROM enquiries WHERE status NOT IN ('converted','lost') AND next_follow_up_at IS NOT NULL AND next_follow_up_at <= datetime('now', '+1 day')) AS follow_ups_due,
         (SELECT COUNT(*) FROM learners WHERE status = 'prospect') AS prospects,
         (SELECT COUNT(*) FROM enrollments WHERE status = 'active') AS active_enrollments,
         (SELECT COUNT(*) FROM learner_documents WHERE verified_at IS NULL) AS pending_docs,
         (SELECT COUNT(*) FROM v_licence_alerts) AS licence_alerts`
    )
    .get();

  const followUps = db
    .prepare(
      `SELECT e.id, e.source, e.status, e.next_follow_up_at, l.id AS learner_id, l.full_name, l.phone, c.name AS course_name
       FROM enquiries e
       JOIN learners l ON l.id = e.learner_id
       LEFT JOIN courses c ON c.id = e.interested_course
       WHERE e.status NOT IN ('converted','lost')
       ORDER BY COALESCE(e.next_follow_up_at, '9999-12-31 23:59:59') ASC, e.created_at DESC
       LIMIT 8`
    )
    .all();

  const unverifiedDocs = db
    .prepare(
      `SELECT d.id, d.learner_id, l.full_name AS learner_name, d.doc_type, d.uploaded_at
       FROM learner_documents d
       JOIN learners l ON l.id = d.learner_id
       WHERE d.verified_at IS NULL
       ORDER BY d.uploaded_at ASC
       LIMIT 6`
    )
    .all();

  const upcomingTests = db
    .prepare(
      `SELECT r.id, r.appt_type, r.attempt_no, r.scheduled_at, la.learner_id, l.full_name AS learner_name
       FROM rto_appointments r
       JOIN licence_applications la ON la.id = r.application_id
       JOIN learners l ON l.id = la.learner_id
       WHERE r.status = 'booked'
       ORDER BY r.scheduled_at ASC
       LIMIT 6`
    )
    .all();

  const licenceAlerts = db
    .prepare(
      `SELECT v.application_id, v.learner_id, l.full_name AS learner_name, v.alert, v.ll_expires_on, v.days_to_expiry
       FROM v_licence_alerts v
       JOIN learners l ON l.id = v.learner_id
       ORDER BY v.days_to_expiry ASC
       LIMIT 6`
    )
    .all();

  return { counts, followUps, unverifiedDocs, upcomingTests, licenceAlerts };
}

export function getInstructorDashboardData(userId) {
  const db = getDb();
  const instructor = db
    .prepare(
      `SELECT i.id, i.employee_code, i.gender, i.licence_number, i.licence_expires_on,
              GROUP_CONCAT(ivt.vehicle_type, ', ') AS vehicle_types
       FROM instructors i
       LEFT JOIN instructor_vehicle_types ivt ON ivt.instructor_id = i.id
       WHERE i.user_id = ?
       GROUP BY i.id`
    )
    .get(Number(userId));

  if (!instructor) {
    return {
      instructor: null,
      counts: { today_lessons: 0, upcoming_lessons: 0, month_lessons: 0, month_hours: 0, active_learners: 0, licence_alerts: 0 },
      todayLessons: [],
      upcomingLessons: [],
      shifts: [],
      recentLearners: [],
      lessonBreakdown: [],
      vehicleBreakdown: [],
      skillAverages: [],
    };
  }

  const todayLessons = db
    .prepare(
      `SELECT l.id, l.learner_id, le.full_name AS learner_name, le.phone AS learner_phone,
              l.kind, l.status, l.start_at, l.end_at, l.pickup_address, v.fleet_no AS vehicle_fleet_no
       FROM lessons l
       JOIN learners le ON le.id = l.learner_id
       LEFT JOIN vehicles v ON v.id = l.vehicle_id
       WHERE l.instructor_id = ?
         AND date(l.start_at, '+330 minutes') = date('now', '+330 minutes')
       ORDER BY l.start_at ASC`
    )
    .all(instructor.id);

  const upcomingLessons = db
    .prepare(
      `SELECT l.id, l.learner_id, le.full_name AS learner_name, le.phone AS learner_phone,
              l.kind, l.status, l.start_at, l.end_at, l.pickup_address, v.fleet_no AS vehicle_fleet_no
       FROM lessons l
       JOIN learners le ON le.id = l.learner_id
       LEFT JOIN vehicles v ON v.id = l.vehicle_id
       WHERE l.instructor_id = ?
         AND l.status IN ('scheduled','confirmed')
         AND l.start_at >= datetime('now')
       ORDER BY l.start_at ASC
       LIMIT 10`
    )
    .all(instructor.id);

  const monthStats = db
    .prepare(
      `SELECT COALESCE(lessons, 0) AS month_lessons, COALESCE(hours, 0) AS month_hours
       FROM v_instructor_hours
       WHERE instructor_id = ? AND month = strftime('%Y-%m', 'now', '+330 minutes')`
    )
    .get(instructor.id) || { month_lessons: 0, month_hours: 0 };

  const shifts = db
    .prepare(
      `SELECT weekday, start_time, end_time, label
       FROM instructor_shifts
       WHERE instructor_id = ?
       ORDER BY weekday ASC, start_time ASC`
    )
    .all(instructor.id);

  const recentLearners = db
    .prepare(
      `SELECT DISTINCT le.id, le.learner_code, le.full_name, le.phone, le.status, le.area
       FROM lessons l
       JOIN learners le ON le.id = l.learner_id
       WHERE l.instructor_id = ?
       ORDER BY l.start_at DESC
       LIMIT 8`
    )
    .all(instructor.id);

  const lessonBreakdown = db
    .prepare(
      `SELECT status, COUNT(*) AS count
       FROM lessons
       WHERE instructor_id = ?
       GROUP BY status
       ORDER BY count DESC`
    )
    .all(instructor.id);

  const vehicleBreakdown = db
    .prepare(
      `SELECT COALESCE(v.vehicle_type, l.kind) AS category, COUNT(*) AS count
       FROM lessons l
       LEFT JOIN vehicles v ON v.id = l.vehicle_id
       WHERE l.instructor_id = ?
       GROUP BY category
       ORDER BY count DESC`
    )
    .all(instructor.id);

  const skillAverages = db
    .prepare(
      `SELECT sk.name AS skill_name, ROUND(AVG(s.rating), 1) AS avg_rating, COUNT(*) AS assessments
       FROM lesson_skill_scores s
       JOIN lessons l ON l.id = s.lesson_id
       JOIN skills sk ON sk.id = s.skill_id
       WHERE l.instructor_id = ?
       GROUP BY s.skill_id
       ORDER BY avg_rating DESC, assessments DESC
       LIMIT 6`
    )
    .all(instructor.id);

  const licenceAlertsCount = db.prepare('SELECT COUNT(*) AS cnt FROM v_licence_alerts').get().cnt;

  return {
    instructor,
    counts: {
      today_lessons: todayLessons.length,
      upcoming_lessons: upcomingLessons.length,
      month_lessons: monthStats.month_lessons,
      month_hours: monthStats.month_hours,
      active_learners: recentLearners.length,
      licence_alerts: licenceAlertsCount,
    },
    todayLessons,
    upcomingLessons,
    shifts,
    recentLearners,
    lessonBreakdown,
    vehicleBreakdown,
    skillAverages,
  };
}

export function getLearnerOrGuardianDashboardData(user) {
  const db = getDb();
  let linkedLearners = [];

  if (user.role === 'learner') {
    linkedLearners = db
      .prepare('SELECT id, learner_code, full_name, phone, status, area FROM learners WHERE user_id = ?')
      .all(Number(user.id));
  } else if (user.role === 'guardian') {
    linkedLearners = db
      .prepare(
        `SELECT l.id, l.learner_code, l.full_name, l.phone, l.status, l.area,
                lg.relationship, lg.is_payer, lg.can_view_progress
         FROM learner_guardians lg
         JOIN guardians g ON g.id = lg.guardian_id
         JOIN learners l ON l.id = lg.learner_id
         WHERE g.user_id = ?
         ORDER BY l.full_name ASC`
      )
      .all(Number(user.id));
  }

  const summaries = linkedLearners.map((learner) => {
    const enrollments = db
      .prepare(
        `SELECT e.id, c.name AS course_name, e.status, e.lessons_included,
                COALESCE(p.lessons_used, 0) AS lessons_used,
                COALESCE(p.lessons_booked_ahead, 0) AS lessons_booked_ahead,
                p.lessons_remaining
         FROM enrollments e
         JOIN courses c ON c.id = e.course_id
         LEFT JOIN v_enrollment_progress p ON p.enrollment_id = e.id
         WHERE e.learner_id = ? AND e.status = 'active'`
      )
      .all(learner.id);

    // Explicitly excludes private_note from lesson_notes for learner/guardian safety
    const upcomingLessons = db
      .prepare(
        `SELECT l.id, l.kind, l.status, l.start_at, l.end_at, l.pickup_address,
                u.full_name AS instructor_name, v.fleet_no AS vehicle_fleet_no
         FROM lessons l
         LEFT JOIN instructors i ON i.id = l.instructor_id
         LEFT JOIN users u ON u.id = i.user_id
         LEFT JOIN vehicles v ON v.id = l.vehicle_id
         WHERE l.learner_id = ? AND l.status IN ('scheduled','confirmed') AND l.start_at >= datetime('now')
         ORDER BY l.start_at ASC
         LIMIT 5`
      )
      .all(learner.id);

    const recentNotes = db
      .prepare(
        `SELECT l.id, l.start_at, ln.summary, ln.overall_rating, ln.homework
         FROM lesson_notes ln
         JOIN lessons l ON l.id = ln.lesson_id
         WHERE l.learner_id = ?
         ORDER BY l.start_at DESC
         LIMIT 3`
      )
      .all(learner.id);

    const licence = db
      .prepare(
        `SELECT id, stage, ll_number, ll_issued_on, earliest_test_on, ll_expires_on, dl_number
         FROM licence_applications
         WHERE learner_id = ?
         ORDER BY created_at DESC, id DESC
         LIMIT 1`
      )
      .get(learner.id) || null;

    const balance = db
      .prepare('SELECT COALESCE(outstanding_paise, 0) AS outstanding_paise, oldest_due_on FROM v_learner_outstanding WHERE learner_id = ?')
      .get(learner.id) || { outstanding_paise: 0, oldest_due_on: null };

    const readiness = db
      .prepare('SELECT attempts_considered, avg_score_pct, is_ready FROM v_ll_test_readiness WHERE learner_id = ?')
      .get(learner.id) || null;

    return { learner, enrollments, upcomingLessons, recentNotes, licence, balance, readiness };
  });

  return { role: user.role, learners: summaries };
}
