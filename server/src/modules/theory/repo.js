import { getDb } from '../../config/db.js';
import { utcNowSql } from '../../shared/time.js';

export function listQuestions({ language, category, includeInactive = false }) {
  const db = getDb();
  const clauses = [];
  const params = [];
  if (!includeInactive) clauses.push('q.is_active = 1');
  if (language) {
    clauses.push('q.language = ?');
    params.push(language);
  }
  if (category) {
    clauses.push('q.category = ?');
    params.push(category);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const questions = db.prepare(`SELECT * FROM questions q ${where} ORDER BY q.id DESC`).all(...params);
  const optStmt = db.prepare('SELECT id, question_id, body, is_correct FROM question_options WHERE question_id = ? ORDER BY id');
  return questions.map((q) => ({ ...q, options: optStmt.all(q.id) }));
}

export function createQuestion({ category, vehicleType, language, body, imageUrl, explanation, options }) {
  const db = getDb();
  return db.transaction(() => {
    const qInfo = db
      .prepare(
        `INSERT INTO questions (category, vehicle_type, language, body, image_url, explanation, is_active)
         VALUES (?, ?, ?, ?, ?, ?, 1)`
      )
      .run(category, vehicleType || null, language, body, imageUrl || null, explanation || null);
    const qId = qInfo.lastInsertRowid;
    const optStmt = db.prepare('INSERT INTO question_options (question_id, body, is_correct) VALUES (?, ?, ?)');
    for (const opt of options) {
      optStmt.run(qId, opt.body, opt.isCorrect ? 1 : 0);
    }
    return db.prepare('SELECT * FROM questions WHERE id = ?').get(qId);
  })();
}

export function toggleQuestionActive(id, isActive) {
  const db = getDb();
  db.prepare('UPDATE questions SET is_active = ? WHERE id = ?').run(isActive ? 1 : 0, id);
  return db.prepare('SELECT * FROM questions WHERE id = ?').get(id);
}

export function getLearnerIdByUserId(userId) {
  const row = getDb().prepare('SELECT id FROM learners WHERE user_id = ?').get(userId);
  return row?.id || null;
}

export function sampleQuestionsForTest({ language, questionCount, vehicleType }) {
  const db = getDb();
  const params = [language];
  let vtClause = '';
  if (vehicleType) {
    vtClause = 'AND (vehicle_type IS NULL OR vehicle_type = ?)';
    params.push(vehicleType);
  }
  params.push(questionCount);
  const rows = db
    .prepare(
      `SELECT id, category, vehicle_type, language, body, image_url
       FROM questions
       WHERE is_active = 1 AND language = ? ${vtClause}
       ORDER BY RANDOM() LIMIT ?`
    )
    .all(...params);

  const optStmt = db.prepare('SELECT id, body FROM question_options WHERE question_id = ? ORDER BY RANDOM()');
  return rows.map((q) => ({ ...q, options: optStmt.all(q.id) }));
}

export function createAttempt({ learnerId, totalQuestions, language, timeLimitSeconds = 900 }) {
  const db = getDb();
  const info = db
    .prepare(
      `INSERT INTO practice_test_attempts (learner_id, started_at, total_questions, language, time_limit_seconds)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(learnerId, utcNowSql(), totalQuestions, language, timeLimitSeconds);
  return db.prepare('SELECT * FROM practice_test_attempts WHERE id = ?').get(info.lastInsertRowid);
}

export function getAttemptById(id) {
  return getDb().prepare('SELECT * FROM practice_test_attempts WHERE id = ?').get(id);
}

export function gradeAndSaveAttempt({ attemptId, answers }) {
  const db = getDb();
  return db.transaction(() => {
    const attempt = db.prepare('SELECT * FROM practice_test_attempts WHERE id = ?').get(attemptId);
    if (!attempt) return null;

    const delStmt = db.prepare('DELETE FROM practice_attempt_answers WHERE attempt_id = ?');
    delStmt.run(attemptId);

    const optCheck = db.prepare('SELECT id, is_correct FROM question_options WHERE id = ? AND question_id = ?');
    const insAns = db.prepare(
      'INSERT INTO practice_attempt_answers (attempt_id, question_id, selected_option_id, is_correct) VALUES (?, ?, ?, ?)'
    );

    let correctCount = 0;
    for (const ans of answers) {
      let isCorrect = 0;
      if (ans.selectedOptionId) {
        const opt = optCheck.get(ans.selectedOptionId, ans.questionId);
        if (opt && opt.is_correct === 1) {
          isCorrect = 1;
          correctCount += 1;
        }
      }
      insAns.run(attemptId, ans.questionId, ans.selectedOptionId || null, isCorrect);
    }

    const total = attempt.total_questions || answers.length || 1;
    const scorePct = Math.round((correctCount / total) * 1000) / 10;

    db.prepare(
      `UPDATE practice_test_attempts
       SET submitted_at = ?, correct_count = ?, score_pct = ?
       WHERE id = ?`
    ).run(utcNowSql(), correctCount, scorePct, attemptId);

    const updated = db.prepare('SELECT * FROM practice_test_attempts WHERE id = ?').get(attemptId);
    const review = db
      .prepare(
        `SELECT paa.question_id, paa.selected_option_id, paa.is_correct,
                q.body AS question_body, q.explanation, q.category,
                so.body AS selected_body,
                co.id AS correct_option_id, co.body AS correct_body
         FROM practice_attempt_answers paa
         JOIN questions q ON q.id = paa.question_id
         LEFT JOIN question_options so ON so.id = paa.selected_option_id
         LEFT JOIN question_options co ON co.question_id = q.id AND co.is_correct = 1
         WHERE paa.attempt_id = ?`
      )
      .all(attemptId);

    return { attempt: updated, review };
  })();
}

export function listAttemptsForLearner(learnerId) {
  return getDb()
    .prepare('SELECT * FROM practice_test_attempts WHERE learner_id = ? ORDER BY started_at DESC LIMIT 30')
    .all(learnerId);
}

export function getReadinessForLearner(learnerId) {
  return (
    getDb().prepare('SELECT * FROM v_ll_test_readiness WHERE learner_id = ?').get(learnerId) || {
      learner_id: learnerId,
      attempts_considered: 0,
      avg_score_pct: 0,
      is_ready: 0,
    }
  );
}

export function listReadinessRoster() {
  return getDb()
    .prepare(
      `SELECT l.id AS learner_id, l.learner_code, l.full_name, l.phone,
              COALESCE(r.attempts_considered, 0) AS attempts_considered,
              COALESCE(r.avg_score_pct, 0) AS avg_score_pct,
              COALESCE(r.is_ready, 0) AS is_ready,
              la.stage AS licence_stage, la.earliest_test_on, la.ll_expires_on
       FROM learners l
       LEFT JOIN v_ll_test_readiness r ON r.learner_id = l.id
       LEFT JOIN licence_applications la ON la.learner_id = l.id
       WHERE l.status IN ('prospect','active')
       ORDER BY is_ready DESC, avg_score_pct DESC`
    )
    .all();
}
