import { getDb } from '../../config/db.js';

export function getLearner(id) {
  return getDb().prepare('SELECT * FROM learners WHERE id = ?').get(id);
}

export function getActiveEnrollments(learnerId) {
  return getDb()
    .prepare("SELECT * FROM enrollments WHERE learner_id = ? AND status = 'active'")
    .all(learnerId);
}

export function getLicenceApplicationForLearner(learnerId) {
  return getDb()
    .prepare('SELECT * FROM licence_applications WHERE learner_id = ? ORDER BY created_at DESC LIMIT 1')
    .get(learnerId);
}
