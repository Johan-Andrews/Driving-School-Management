import { conflict, notFound } from '../../shared/errors.js';
import * as repo from './repo.js';

export function createInvoiceForEnrollment(enrollmentId, actorId) {
  const invoice = repo.createEnrollmentInvoice(Number(enrollmentId), actorId);
  if (!invoice) throw notFound('Enrollment not found');
  return invoice;
}

export function recordPayment(invoiceId, input, actorId) {
  const invoice = repo.getInvoice(Number(invoiceId));
  if (!invoice) throw notFound('Invoice not found');

  const balance = repo.getInvoiceBalance(Number(invoiceId));
  if (balance && input.amountPaise > balance.balance_paise) {
    throw conflict('Payment exceeds the invoice balance');
  }

  return repo.recordPayment(Number(invoiceId), input, actorId);
}

export function createPaymentSchedule(invoiceId, input) {
  const invoice = repo.getInvoice(Number(invoiceId));
  if (!invoice) throw notFound('Invoice not found');
  return repo.createPaymentSchedule(Number(invoiceId), input);
}

export function listPaymentSchedules(invoiceId) {
  const invoice = repo.getInvoice(Number(invoiceId));
  if (!invoice) throw notFound('Invoice not found');
  return repo.listPaymentSchedules(Number(invoiceId));
}

export function createRefund(paymentId, input, actorId) {
  const refund = repo.createRefund(Number(paymentId), input, actorId);
  if (!refund) throw notFound('Payment not found');
  return refund;
}

export function createExtraLessonCharge(lessonId, actorId) {
  const invoice = repo.createExtraLessonCharge(Number(lessonId), actorId);
  if (!invoice) throw notFound('Lesson not found');
  return invoice;
}

export function getLearnerBalance(learnerId) {
  return repo.getLearnerBalance(Number(learnerId));
}
