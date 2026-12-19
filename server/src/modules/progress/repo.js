import { getDb } from '../../config/db.js';

export function listSkills({ vehicleType = null, activeOnly = true } = {}) {
  const db = getDb();
  const clauses = [];
  const params = [];
  if (activeOnly) clauses.push('is_active = 1');
  if (vehicleType) {
    clauses.push('(vehicle_type IS NULL OR vehicle_type = ?)');
    params.push(vehicleType);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  return db.prepare(`SELECT * FROM skills ${where} ORDER BY vehicle_type, sort_order, name`).all(...params);
}

export function createSkill({ code, name, category = null, vehicleType = null, sortOrder = 0 }) {
  const db = getDb();
  const info = db
    .prepare(
      'INSERT INTO skills (code, name, category, vehicle_type, sort_order, is_active) VALUES (?, ?, ?, ?, ?, 1)'
    )
    .run(code, name, category, vehicleType, sortOrder);
  return db.prepare('SELECT * FROM skills WHERE id = ?').get(Number(info.lastInsertRowid));
}

export function getLessonBasic(lessonId) {
  return getDb()
    .prepare(
      `SELECT l.*, v.vehicle_type, lr.full_name AS learner_name
       FROM lessons l
       JOIN learners lr ON lr.id = l.learner_id
       LEFT JOIN vehicles v ON v.id = l.vehicle_id
       WHERE l.id = ?`
    )
    .get(lessonId);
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

export function getLearnerByUserId(userId) {
  return getDb().prepare('SELECT * FROM learners WHERE user_id = ?').get(userId);
}

export function getLearnerById(learnerId) {
  return getDb().prepare('SELECT id, full_name, phone, email, status, area FROM learners WHERE id = ?').get(learnerId);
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

export function instructorTeachesLearner(instructorId, learnerId) {
  const row = getDb()
    .prepare('SELECT 1 AS ok FROM lessons WHERE instructor_id = ? AND learner_id = ? LIMIT 1')
    .get(instructorId, learnerId);
  return Boolean(row);
}

export function saveLessonNoteAndScores({ lessonId, instructorId, summary, overallRating, homework, privateNote, skillScores, markCompleted }) {
  const db = getDb();
  const run = db.transaction(() => {
    db.prepare(
      `INSERT INTO lesson_notes (lesson_id, instructor_id, summary, overall_rating, homework, private_note)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(lesson_id) DO UPDATE SET
         instructor_id = excluded.instructor_id,
         summary = excluded.summary,
         overall_rating = excluded.overall_rating,
         homework = excluded.homework,
         private_note = excluded.private_note`
    ).run(lessonId, instructorId, summary ?? null, overallRating ?? null, homework ?? null, privateNote ?? null);

    if (Array.isArray(skillScores) && skillScores.length > 0) {
      const upsertScore = db.prepare(
        `INSERT INTO lesson_skill_scores (lesson_id, skill_id, rating, comment)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(lesson_id, skill_id) DO UPDATE SET
           rating = excluded.rating,
           comment = excluded.comment`
      );
      for (const s of skillScores) {
        upsertScore.run(lessonId, s.skillId, s.rating, s.comment ?? null);
      }
    }

    if (markCompleted) {
      db.prepare("UPDATE lessons SET status = 'completed', updated_at = datetime('now') WHERE id = ? AND status IN ('scheduled','confirmed','in_progress')").run(lessonId);
    }
  });
  run();
  return getLessonNoteDetail(lessonId, true);
}

export function getLessonNoteDetail(lessonId, includePrivateNote) {
  const db = getDb();
  const privateCol = includePrivateNote ? 'ln.private_note,' : '';
  const note = db
    .prepare(
      `SELECT ln.lesson_id, ln.instructor_id, ln.summary, ln.overall_rating, ln.homework,
              ${privateCol}
              ln.created_at, iu.full_name AS instructor_name
       FROM lesson_notes ln
       JOIN instructors i ON i.id = ln.instructor_id
       JOIN users iu ON iu.id = i.user_id
       WHERE ln.lesson_id = ?`
    )
    .get(lessonId);

  const scores = db
    .prepare(
      `SELECT s.lesson_id, s.skill_id, sk.name AS skill_name, sk.category, s.rating, s.comment
       FROM lesson_skill_scores s
       JOIN skills sk ON sk.id = s.skill_id
       WHERE s.lesson_id = ?
       ORDER BY sk.sort_order, sk.name`
    )
    .all(lessonId);

  return { note: note || null, skillScores: scores };
}

export function getLearnerProgressOverview(learnerId, includePrivateNote) {
  const db = getDb();
  const learner = getLearnerById(learnerId);
  if (!learner) return null;

  const enrollments = db.prepare('SELECT * FROM v_enrollment_progress WHERE learner_id = ? ORDER BY enrollment_id DESC').all(learnerId);
  const skills = db.prepare('SELECT * FROM v_learner_skill_latest WHERE learner_id = ? ORDER BY skill_name').all(learnerId);

  const privateCol = includePrivateNote ? 'ln.private_note,' : '';
  const recentNotes = db
    .prepare(
      `SELECT l.id AS lesson_id, l.start_at, l.end_at, l.kind, l.status, l.is_extra,
              iu.full_name AS instructor_name, v.fleet_no,
              ln.summary, ln.overall_rating, ln.homework,
              ${privateCol}
              ln.created_at AS noted_at
       FROM lessons l
       LEFT JOIN lesson_notes ln ON ln.lesson_id = l.id
       LEFT JOIN instructors i ON i.id = l.instructor_id
       LEFT JOIN users iu ON iu.id = i.user_id
       LEFT JOIN vehicles v ON v.id = l.vehicle_id
       WHERE l.learner_id = ? AND (ln.lesson_id IS NOT NULL OR l.status = 'completed')
       ORDER BY l.start_at DESC
       LIMIT 30`
    )
    .all(learnerId);

  const scoreStmt = db.prepare(
    `SELECT s.skill_id, sk.name AS skill_name, s.rating, s.comment
     FROM lesson_skill_scores s
     JOIN skills sk ON sk.id = s.skill_id
     WHERE s.lesson_id = ?
     ORDER BY sk.sort_order, sk.name`
  );

  const notesWithScores = recentNotes.map((n) => ({
    ...n,
    skill_scores: scoreStmt.all(n.lesson_id),
  }));

  return { learner, enrollments, skills, lessonNotes: notesWithScores };
}

export function listLearnersSummary(user) {
  const db = getDb();
  if (user.role === 'learner') {
    const own = getLearnerByUserId(user.id);
    return own ? [getLearnerById(own.id)].filter(Boolean) : [];
  }
  if (user.role === 'guardian') {
    const ids = getGuardianLinkedLearnerIds(user.id);
    if (ids.length === 0) return [];
    return db
      .prepare(`SELECT id, full_name, phone, email, status, area FROM learners WHERE id IN (${ids.map(() => '?').join(',')}) ORDER BY full_name`)
      .all(...ids);
  }
  return db
    .prepare('SELECT id, full_name, phone, email, status, area FROM learners WHERE status IN (\'active\', \'prospect\', \'completed\') ORDER BY full_name')
    .all();
}

export function getInstructorHandover(instructorId) {
  const db = getDb();
  const instructor = db
    .prepare(
      `SELECT i.id, i.employee_code, i.gender, u.full_name, u.phone
       FROM instructors i
       JOIN users u ON u.id = i.user_id
       WHERE i.id = ?`
    )
    .get(instructorId);
  if (!instructor) return null;

  const activeTimeOff = db
    .prepare(
      `SELECT * FROM instructor_time_off
       WHERE instructor_id = ? AND status = 'approved' AND end_at >= datetime('now')
       ORDER BY start_at ASC`
    )
    .all(instructorId);

  const learners = db
    .prepare(
      `SELECT DISTINCT lr.id, lr.full_name, lr.phone, lr.prefers_female_instructor
       FROM lessons l
       JOIN learners lr ON lr.id = l.learner_id
       WHERE l.instructor_id = ? AND l.status IN ('scheduled', 'confirmed', 'completed')
       ORDER BY lr.full_name`
    )
    .all(instructorId);

  const items = learners.map((lr) => {
    const enrollments = db.prepare('SELECT * FROM v_enrollment_progress WHERE learner_id = ? AND status = \'active\'').all(lr.id);
    const skills = db.prepare('SELECT * FROM v_learner_skill_latest WHERE learner_id = ? ORDER BY assessed_at DESC').all(lr.id);
    const lastNote = db
      .prepare(
        `SELECT l.id AS lesson_id, l.start_at, ln.summary, ln.overall_rating, ln.homework, ln.private_note
         FROM lesson_notes ln
         JOIN lessons l ON l.id = ln.lesson_id
         WHERE l.learner_id = ? AND l.instructor_id = ?
         ORDER BY l.start_at DESC LIMIT 1`
      )
      .get(lr.id, instructorId);
    const nextLesson = db
      .prepare(
        `SELECT l.id, l.start_at, l.end_at, v.fleet_no
         FROM lessons l
         LEFT JOIN vehicles v ON v.id = l.vehicle_id
         WHERE l.learner_id = ? AND l.instructor_id = ? AND l.status IN ('scheduled', 'confirmed')
         ORDER BY l.start_at ASC LIMIT 1`
      )
      .get(lr.id, instructorId);
    return {
      learner: lr,
      enrollments,
      skills,
      lastNote: lastNote || null,
      nextLesson: nextLesson || null,
    };
  });

  return { instructor, activeTimeOff, learners: items };
}

export function getLessonsPendingNote(instructorId = null) {
  const db = getDb();
  const clauses = ["l.status IN ('completed', 'in_progress', 'scheduled', 'confirmed')", 'NOT EXISTS (SELECT 1 FROM lesson_notes ln WHERE ln.lesson_id = l.id)'];
  const params = [];
  if (instructorId) {
    clauses.push('l.instructor_id = ?');
    params.push(instructorId);
  }
  return db
    .prepare(
      `SELECT l.id, l.learner_id, l.instructor_id, l.kind, l.status, l.start_at, l.end_at,
              lr.full_name AS learner_name, iu.full_name AS instructor_name,
              v.fleet_no, v.vehicle_type
       FROM lessons l
       JOIN learners lr ON lr.id = l.learner_id
       LEFT JOIN instructors i ON i.id = l.instructor_id
       LEFT JOIN users iu ON iu.id = i.user_id
       LEFT JOIN vehicles v ON v.id = l.vehicle_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY l.start_at DESC
       LIMIT 30`
    )
    .all(...params);
}

