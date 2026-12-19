import { apiFetch } from '../../app/api/http.js';

export function createEnrollmentInvoice(enrollmentId) {
  return apiFetch(`/billing/invoices/enrollment/${enrollmentId}`, { method: 'POST' });
}

export function recordPayment(invoiceId, body) {
  return apiFetch(`/billing/invoices/${invoiceId}/payments`, { method: 'POST', body });
}

export function createPaymentSchedule(invoiceId, body) {
  return apiFetch(`/billing/invoices/${invoiceId}/schedule`, { method: 'POST', body });
}

export function createRefund(paymentId, body) {
  return apiFetch(`/billing/payments/${paymentId}/refunds`, { method: 'POST', body });
}

export function createExtraLessonCharge(lessonId) {
  return apiFetch(`/billing/extra-lessons/${lessonId}`, { method: 'POST' });
}
