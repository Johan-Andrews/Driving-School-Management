import { conflict, notFound } from '../../shared/errors.js';
import * as repo from './repo.js';

export function listInvoices() {
  return repo.listInvoices();
}

export function createInvoiceForEnrollment(enrollmentId, actorId) {
  const invoice = repo.createEnrollmentInvoice(Number(enrollmentId), actorId);
  if (!invoice) throw notFound('Enrollment not found');
  return invoice;
}

export function recordSelfPayment(invoiceId, input, user) {
  repo.canUserPayInvoice(user, Number(invoiceId));
  return recordPayment(invoiceId, { ...input, method: 'upi' }, user.id);
}

export function recordPayment(invoiceId, input, actorId) {
  const invoice = repo.getInvoice(Number(invoiceId));
  if (!invoice) throw notFound('Invoice not found');

  const balance = repo.getInvoiceBalance(Number(invoiceId));
  if (!balance || balance.balance_paise <= 0) {
    throw conflict('This invoice is already paid');
  }
  if (input.amountPaise > balance.balance_paise) {
    throw conflict('PAYING AMOUNT IS GREATER THAN BALANCE');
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

export function addInvoiceFee(invoiceId, input) {
  const invoice = repo.getInvoice(Number(invoiceId));
  if (!invoice) throw notFound('Invoice not found');
  return repo.addInvoiceFee(Number(invoiceId), input);
}

export function getInvoiceDetail(invoiceId) {
  const detail = repo.getInvoiceDetail(Number(invoiceId));
  if (!detail) throw notFound('Invoice not found');
  return detail;
}

export function listOverdueInvoices() {
  return repo.listOverdueInvoices();
}

export function createRefresherCharge(lessonId, actorId) {
  const invoice = repo.createRefresherCharge(Number(lessonId), actorId);
  if (!invoice) throw notFound('Refresher lesson not found');
  return invoice;
}

export function getLearnerBalance(learnerId) {
  return repo.getLearnerBalance(Number(learnerId));
}
