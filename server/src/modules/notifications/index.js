import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/requireRole.js';
import { validate } from '../../middleware/validate.js';
import { ok } from '../../shared/respond.js';
import * as repo from './repo.js';
import { runAllReminderJobs } from '../../jobs/index.js';

export const basePath = '/notifications';
export const router = Router();

const templateSchema = z.object({
  code: z.string().min(2),
  channel: z.enum(['whatsapp', 'sms', 'email', 'push']),
  language: z.enum(['en', 'mr', 'hi']).default('en'),
  subject: z.string().nullable().optional(),
  body: z.string().min(3),
});

router.get('/templates', requireAuth, requireRole('owner', 'office_staff'), (_req, res) => {
  return ok(res, repo.listTemplates());
});

router.put('/templates', requireAuth, requireRole('owner'), validate(templateSchema), (req, res) => {
  return ok(res, repo.upsertTemplate(req.body));
});

router.get('/', requireAuth, requireRole('owner', 'office_staff'), (req, res) => {
  return ok(res, repo.listNotifications({ status: req.query.status }));
});

router.post('/dispatch', requireAuth, requireRole('owner', 'office_staff'), (_req, res) => {
  return ok(res, repo.dispatchQueuedNotifications());
});

router.post('/run-jobs', requireAuth, requireRole('owner', 'office_staff'), (_req, res) => {
  const summary = runAllReminderJobs();
  const dispatch = repo.dispatchQueuedNotifications();
  return ok(res, { jobs: summary, dispatch });
});
