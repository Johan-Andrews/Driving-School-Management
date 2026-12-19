import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/requireRole.js';
import { validate } from '../../middleware/validate.js';
import { createEnrollmentSchema, listEnrollmentsSchema, updateEnrollmentSchema } from './schema.js';
import * as ctrl from './controller.js';

export const router = Router();

router.use(requireAuth);

router.get('/', requireRole('owner', 'office_staff', 'instructor'), validate(listEnrollmentsSchema, 'query'), ctrl.listEnrollments);
router.post('/', requireRole('owner', 'office_staff'), validate(createEnrollmentSchema), ctrl.createEnrollment);
router.get('/:id', ctrl.getEnrollment);
router.patch('/:id', requireRole('owner', 'office_staff'), validate(updateEnrollmentSchema), ctrl.updateEnrollment);
router.get('/:id/signature', ctrl.downloadSignature);
