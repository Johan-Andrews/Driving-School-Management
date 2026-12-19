import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/requireRole.js';
import { validate } from '../../middleware/validate.js';
import { created, ok } from '../../shared/respond.js';
import { calculatePayoutSchema, upsertPayRateSchema } from './schema.js';
import * as repo from './repo.js';

export const router = Router();

router.get('/rates', requireAuth, requireRole('owner', 'office_staff'), (req, res) => {
  return ok(res, repo.listPayRates(req.query.instructorId ? Number(req.query.instructorId) : undefined));
});

router.post('/rates', requireAuth, requireRole('owner'), validate(upsertPayRateSchema), (req, res) => {
  return created(res, repo.upsertPayRate(req.body));
});

router.post('/calculate', requireAuth, requireRole('owner', 'office_staff'), validate(calculatePayoutSchema), (req, res) => {
  return created(res, repo.calculatePayout(req.body));
});

router.patch('/:id/status', requireAuth, requireRole('owner'), validate(z.object({ status: z.enum(['approved', 'paid']) })), (req, res) => {
  return ok(res, repo.setPayoutStatus(Number(req.params.id), req.body.status));
});
