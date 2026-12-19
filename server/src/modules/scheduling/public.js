import { getDb } from '../../config/db.js';

export function getLearnerProgress(learnerId) {
  const db = getDb();
  const enrollments = db.prepare('SELECT * FROM v_enrollment_progress WHERE learner_id = ?').all(learnerId);
  const skills = db.prepare('SELECT * FROM v_learner_skill_latest WHERE learner_id = ?').all(learnerId);
  return { enrollments, skills };
}
