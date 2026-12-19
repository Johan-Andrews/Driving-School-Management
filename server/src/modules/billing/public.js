import {
  createEnrollmentInvoice,
  createExtraLessonCharge as createCharge,
  createRefresherCharge as createRefresher,
  getLearnerBalance as getBalance,
} from './repo.js';

export function createInvoiceForEnrollment(enrollmentId, options = {}) {
  return createEnrollmentInvoice(enrollmentId, options.actorId);
}

export function createExtraLessonCharge(lessonId) {
  return createCharge(lessonId, null);
}

export function createRefresherCharge(lessonId) {
  return createRefresher(lessonId, null);
}

export function getLearnerBalance(learnerId) {
  return getBalance(learnerId);
}
