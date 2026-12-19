import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/requireRole.js';
import { validate } from '../../middleware/validate.js';
import { listAuditSchema } from './schema.js';
import * as ctrl from './controller.js';

export const router = Router();

router.get('/', requireAuth, requireRole('owner'), validate(listAuditSchema, 'query'), ctrl.listAuditLogs);
