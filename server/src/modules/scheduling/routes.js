import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/requireRole.js';
import { validate } from '../../middleware/validate.js';
import {
  slotSearchSchema,
  createLessonSchema,
  rescheduleLessonSchema,
  cancelLessonSchema,
  updateLessonStatusSchema,
  instructorSickSchema,
  vehicleReassignSchema,
  createSimulatorSchema,
  toggleSimulatorSchema,
  createClassSessionSchema,
  markAttendanceSchema,
} from './schema.js';
import * as ctrl from './controller.js';

export const router = Router();

router.get('/meta', requireAuth, requireRole('owner', 'office_staff', 'instructor', 'learner', 'guardian'), ctrl.getMeta);
router.get('/slots', requireAuth, requireRole('owner', 'office_staff', 'instructor', 'learner'), validate(slotSearchSchema, 'query'), ctrl.searchSlots);

router.get('/daily-board', requireAuth, requireRole('owner', 'office_staff', 'instructor'), ctrl.getDailyBoard);
router.get('/change-log', requireAuth, requireRole('owner', 'office_staff', 'instructor'), ctrl.getChangeLog);
router.get('/countdown/:learnerId', requireAuth, requireRole('owner', 'office_staff', 'instructor', 'learner', 'guardian'), ctrl.getCountdown);

router.post('/instructors/:id/mark-sick', requireAuth, requireRole('owner', 'office_staff'), validate(instructorSickSchema), ctrl.markInstructorSick);
router.post('/vehicles/:id/reassign', requireAuth, requireRole('owner', 'office_staff'), validate(vehicleReassignSchema), ctrl.reassignVehicle);

router.get('/simulators', requireAuth, requireRole('owner', 'office_staff', 'instructor', 'learner'), ctrl.listSimulators);
router.post('/simulators', requireAuth, requireRole('owner', 'office_staff'), validate(createSimulatorSchema), ctrl.createSimulator);
router.patch('/simulators/:id', requireAuth, requireRole('owner', 'office_staff'), validate(toggleSimulatorSchema), ctrl.toggleSimulator);

router.get('/classes', requireAuth, requireRole('owner', 'office_staff', 'instructor', 'learner'), ctrl.listClassSessions);
router.get('/classes/:id', requireAuth, requireRole('owner', 'office_staff', 'instructor'), ctrl.getClassSession);
router.post('/classes', requireAuth, requireRole('owner', 'office_staff'), validate(createClassSessionSchema), ctrl.createClassSession);
router.post('/classes/:id/attendance', requireAuth, requireRole('owner', 'office_staff', 'instructor'), validate(markAttendanceSchema), ctrl.markClassAttendance);

router.get('/lessons', requireAuth, requireRole('owner', 'office_staff', 'instructor', 'learner', 'guardian'), ctrl.listLessons);
router.get('/lessons/:id', requireAuth, requireRole('owner', 'office_staff', 'instructor', 'learner', 'guardian'), ctrl.getLesson);
router.post('/lessons', requireAuth, requireRole('owner', 'office_staff', 'learner'), validate(createLessonSchema), ctrl.bookLesson);
router.patch('/lessons/:id/reschedule', requireAuth, requireRole('owner', 'office_staff', 'learner'), validate(rescheduleLessonSchema), ctrl.rescheduleLesson);
router.post('/lessons/:id/cancel', requireAuth, requireRole('owner', 'office_staff', 'learner'), validate(cancelLessonSchema), ctrl.cancelLesson);
router.patch('/lessons/:id/status', requireAuth, requireRole('owner', 'office_staff', 'instructor'), validate(updateLessonStatusSchema), ctrl.updateLessonStatus);

