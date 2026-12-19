import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/requireRole.js';
import { validate } from '../../middleware/validate.js';
import { createQuestionSchema, startAttemptSchema, submitAttemptSchema } from './schema.js';
import * as ctrl from './controller.js';

export const router = Router();

router.get('/questions', requireAuth, requireRole('owner', 'office_staff', 'instructor'), ctrl.listQuestions);
router.post('/questions', requireAuth, requireRole('owner', 'office_staff'), validate(createQuestionSchema), ctrl.createQuestion);
router.patch('/questions/:id', requireAuth, requireRole('owner', 'office_staff'), ctrl.toggleQuestion);

router.post('/attempts/start', requireAuth, requireRole('learner'), validate(startAttemptSchema), ctrl.startTest);
router.post('/attempts/:id/submit', requireAuth, requireRole('learner'), validate(submitAttemptSchema), ctrl.submitTest);
router.get('/attempts/mine', requireAuth, requireRole('learner'), ctrl.myAttempts);

router.get('/readiness', requireAuth, requireRole('owner', 'office_staff', 'instructor'), ctrl.readinessRoster);
