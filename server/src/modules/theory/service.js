import * as repo from './repo.js';
import { badRequest, forbidden, notFound } from '../../shared/errors.js';

export function listQuestions(query, user) {
  const isStaff = user && ['owner', 'office_staff', 'instructor'].includes(user.role);
  return repo.listQuestions({
    language: query.language,
    category: query.category,
    includeInactive: isStaff && query.includeInactive === 'true',
  });
}

export function createQuestion(data) {
  return repo.createQuestion(data);
}

export function toggleQuestion(id, isActive) {
  const updated = repo.toggleQuestionActive(id, isActive);
  if (!updated) throw notFound('Question not found');
  return updated;
}

export function startPracticeTest(user, { language, questionCount, vehicleType }) {
  const learnerId = repo.getLearnerIdByUserId(user.id);
  if (!learnerId) throw badRequest('Only learners can start a practice test');
  const questions = repo.sampleQuestionsForTest({ language, questionCount, vehicleType });
  if (questions.length === 0) throw badRequest(`No active questions found for language '${language}'`);
  const timeLimitSeconds = questions.length * 60;
  const attempt = repo.createAttempt({
    learnerId,
    totalQuestions: questions.length,
    language,
    timeLimitSeconds,
  });
  return { attempt, questions };
}

export function submitPracticeTest(user, attemptId, answers) {
  const attempt = repo.getAttemptById(attemptId);
  if (!attempt) throw notFound('Attempt not found');
  const learnerId = repo.getLearnerIdByUserId(user.id);
  if (user.role === 'learner' && attempt.learner_id !== learnerId) {
    throw forbidden('Cannot submit another learner’s test');
  }
  if (attempt.submitted_at) throw badRequest('This test attempt was already submitted');
  return repo.gradeAndSaveAttempt({ attemptId, answers });
}

export function getMyAttempts(user) {
  const learnerId = repo.getLearnerIdByUserId(user.id);
  if (!learnerId) return { attempts: [], readiness: { attempts_considered: 0, avg_score_pct: 0, is_ready: 0 } };
  return {
    attempts: repo.listAttemptsForLearner(learnerId),
    readiness: repo.getReadinessForLearner(learnerId),
  };
}

export function getReadinessRoster() {
  return repo.listReadinessRoster();
}
