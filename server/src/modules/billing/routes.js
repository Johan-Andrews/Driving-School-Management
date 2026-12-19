import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/requireRole.js';
import { validate } from '../../middleware/validate.js';
import { created, ok } from '../../shared/respond.js';
import {
  createPaymentSchema,
  createPaymentScheduleSchema,
  createRefundSchema,
  createInvoiceFeeSchema,
  createSelfPaymentSchema,
} from './schema.js';
import * as service from './service.js';

export const router = Router();

router.get('/invoices', requireAuth, requireRole('owner', 'office_staff'), (_req, res) => {
  return ok(res, service.listInvoices());
});

router.post('/invoices/enrollment/:enrollmentId', requireAuth, requireRole('owner', 'office_staff'), (req, res) => {
  return created(res, service.createInvoiceForEnrollment(Number(req.params.enrollmentId), req.user.id));
});

router.post('/invoices/:invoiceId/pay-now', requireAuth, requireRole('learner', 'guardian'), validate(createSelfPaymentSchema), (req, res) => {
  return created(res, service.recordSelfPayment(Number(req.params.invoiceId), req.body, req.user));
});

router.post('/invoices/:invoiceId/payments', requireAuth, requireRole('owner', 'office_staff'), validate(createPaymentSchema), (req, res) => {
  return created(res, service.recordPayment(Number(req.params.invoiceId), req.body, req.user.id));
});

router.post('/invoices/:invoiceId/schedule', requireAuth, requireRole('owner', 'office_staff'), validate(createPaymentScheduleSchema), (req, res) => {
  return created(res, service.createPaymentSchedule(Number(req.params.invoiceId), req.body));
});

router.get('/invoices/:invoiceId/schedule', requireAuth, requireRole('owner', 'office_staff'), (req, res) => {
  return ok(res, service.listPaymentSchedules(Number(req.params.invoiceId)));
});

router.post('/payments/:paymentId/refunds', requireAuth, requireRole('owner', 'office_staff'), validate(createRefundSchema), (req, res) => {
  return created(res, service.createRefund(Number(req.params.paymentId), req.body, req.user.id));
});

router.post('/refresher-lessons/:lessonId', requireAuth, requireRole('owner', 'office_staff'), (req, res) => {
  return created(res, service.createRefresherCharge(Number(req.params.lessonId), req.user.id));
});

router.post('/extra-lessons/:lessonId', requireAuth, requireRole('owner', 'office_staff'), (req, res) => {
  return created(res, service.createExtraLessonCharge(Number(req.params.lessonId), req.user.id));
});

router.post('/invoices/:invoiceId/fees', requireAuth, requireRole('owner', 'office_staff'), validate(createInvoiceFeeSchema), (req, res) => {
  return created(res, service.addInvoiceFee(Number(req.params.invoiceId), req.body));
});

router.get('/invoices/:invoiceId', requireAuth, requireRole('owner', 'office_staff'), (req, res) => {
  return ok(res, service.getInvoiceDetail(Number(req.params.invoiceId)));
});

router.get('/invoices-overdue', requireAuth, requireRole('owner', 'office_staff'), (_req, res) => {
  return ok(res, service.listOverdueInvoices());
});

router.get('/learners/:learnerId/balance', requireAuth, requireRole('owner', 'office_staff'), (req, res) => {
  return ok(res, service.getLearnerBalance(Number(req.params.learnerId)));
});
