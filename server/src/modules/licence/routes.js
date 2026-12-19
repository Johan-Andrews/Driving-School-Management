import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/requireRole.js';
import { validate } from '../../middleware/validate.js';
import {
  appointmentResultSchema,
  createApplicationSchema,
  createAppointmentSchema,
  listApplicationsSchema,
  updateApplicationSchema,
} from './schema.js';
import * as ctrl from './controller.js';

export const router = Router();

router.use(requireAuth, requireRole('owner', 'office_staff', 'instructor'));

router.get('/alerts', ctrl.listAlerts);
router.get('/', validate(listApplicationsSchema, 'query'), ctrl.listApplications);
router.post('/', requireRole('owner', 'office_staff'), validate(createApplicationSchema), ctrl.createApplication);
router.get('/:id', ctrl.getApplication);
router.patch('/:id', requireRole('owner', 'office_staff'), validate(updateApplicationSchema), ctrl.updateApplication);
router.post('/:id/appointments', requireRole('owner', 'office_staff'), validate(createAppointmentSchema), ctrl.bookAppointment);
router.patch('/:id/appointments/:apptId/result', requireRole('owner', 'office_staff'), validate(appointmentResultSchema), ctrl.recordResult);
