import { getDb } from '../../config/db.js';

export function getLearnerBalance(learnerId) {
  return getDb()
    .prepare('SELECT * FROM v_learner_outstanding WHERE learner_id = ?')
    .get(learnerId) || { learner_id: learnerId, outstanding_paise: 0 };
}
