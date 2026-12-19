import { apiFetch } from '../../app/api/http.js';

export function listInvoices() {
  return apiFetch('/billing/invoices');
}

export function createEnrollmentInvoice(enrollmentId) {
  return apiFetch(`/billing/invoices/enrollment/${enrollmentId}`, { method: 'POST' });
}

export function payInvoiceNow(invoiceId, body) {
  return apiFetch(`/billing/invoices/${invoiceId}/pay-now`, { method: 'POST', body });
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

export function getInvoice(invoiceId) {
  return apiFetch(`/billing/invoices/${invoiceId}`);
}

export function listOverdueInvoices() {
  return apiFetch('/billing/invoices-overdue');
}

export function addInvoiceFee(invoiceId, body) {
  return apiFetch(`/billing/invoices/${invoiceId}/fees`, { method: 'POST', body });
}

export function createRefresherCharge(lessonId) {
  return apiFetch(`/billing/refresher-lessons/${lessonId}`, { method: 'POST' });
}

export function createExtraLessonCharge(lessonId) {
  return apiFetch(`/billing/extra-lessons/${lessonId}`, { method: 'POST' });
}
