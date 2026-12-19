import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/requireRole.js';
import { validate } from '../../middleware/validate.js';
import {
  createInstructorSchema,
  updateInstructorSchema,
  createShiftSchema,
  replaceShiftsSchema,
  createTimeOffSchema,
  updateTimeOffStatusSchema,
} from './schema.js';
import * as ctrl from './controller.js';

export const router = Router();

router.get('/', requireAuth, requireRole('owner', 'office_staff', 'instructor', 'learner', 'guardian'), ctrl.listInstructors);
router.get('/unlinked-users', requireAuth, requireRole('owner', 'office_staff'), ctrl.getUnlinkedUsers);
router.get('/time-off', requireAuth, requireRole('owner', 'office_staff', 'instructor'), ctrl.listTimeOff);
router.patch('/time-off/:timeOffId', requireAuth, requireRole('owner', 'office_staff'), validate(updateTimeOffStatusSchema), ctrl.updateTimeOffStatus);

router.get('/:id', requireAuth, requireRole('owner', 'office_staff', 'instructor'), ctrl.getInstructor);
router.post('/', requireAuth, requireRole('owner', 'office_staff'), validate(createInstructorSchema), ctrl.createInstructor);
router.patch('/:id', requireAuth, requireRole('owner', 'office_staff'), validate(updateInstructorSchema), ctrl.updateInstructor);

router.get('/:id/shifts', requireAuth, requireRole('owner', 'office_staff', 'instructor'), ctrl.listShifts);
router.post('/:id/shifts', requireAuth, requireRole('owner', 'office_staff'), validate(createShiftSchema), ctrl.addShift);
router.put('/:id/shifts', requireAuth, requireRole('owner', 'office_staff'), validate(replaceShiftsSchema), ctrl.replaceShifts);
router.delete('/:id/shifts/:shiftId', requireAuth, requireRole('owner', 'office_staff'), ctrl.deleteShift);

router.post('/:id/time-off', requireAuth, requireRole('owner', 'office_staff', 'instructor'), validate(createTimeOffSchema), ctrl.createTimeOff);

