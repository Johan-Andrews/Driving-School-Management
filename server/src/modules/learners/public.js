import * as repo from './repo.js';

/**
 * Cross-module contracts (AGENTS.md section 7)
 * Preserves existing exports used by Member D modules.
 */
export function getLearner(id) {
  return repo.getLearnerById(id);
}

export function searchLearners(q) {
  return repo.searchLearners(q);
}

export function getEnrollment(id) {
  return repo.getEnrollmentById(id);
}

export function getActiveEnrollments(learnerId) {
  return repo.getActiveEnrollments(learnerId);
}

export function getLicenceApplicationForLearner(learnerId) {
  return repo.getLicenceApplicationsForLearner(learnerId)[0] || null;
}

export function getDlTestBookings(range = {}) {
  return repo.getDlTestBookingsInRange(range.from, range.to);
}
