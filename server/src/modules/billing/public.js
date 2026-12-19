import {
  createEnrollmentInvoice,
  createExtraLessonCharge as createCharge,
  getLearnerBalance as getBalance,
} from './repo.js';

export function createInvoiceForEnrollment(enrollmentId, options = {}) {
  return createEnrollmentInvoice(enrollmentId, options.actorId);
}

export function createExtraLessonCharge(lessonId) {
  return createCharge(lessonId, null);
}

export function getLearnerBalance(learnerId) {
  return getBalance(learnerId);
}
