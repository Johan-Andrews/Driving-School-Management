import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/requireRole.js';
import { validate } from '../../middleware/validate.js';
import { createSkillSchema, saveLessonNoteSchema } from './schema.js';
import * as ctrl from './controller.js';

export const router = Router();

router.get('/skills', requireAuth, requireRole('owner', 'office_staff', 'instructor', 'learner', 'guardian'), ctrl.listSkills);
router.post('/skills', requireAuth, requireRole('owner', 'office_staff'), validate(createSkillSchema), ctrl.createSkill);

router.get('/learners', requireAuth, requireRole('owner', 'office_staff', 'instructor', 'learner', 'guardian'), ctrl.listLearners);
router.get('/learners/:learnerId', requireAuth, requireRole('owner', 'office_staff', 'instructor', 'learner', 'guardian'), ctrl.getLearnerProgress);

router.get('/pending-notes', requireAuth, requireRole('owner', 'office_staff', 'instructor'), ctrl.listPendingNotes);
router.get('/lessons/:lessonId/note', requireAuth, requireRole('owner', 'office_staff', 'instructor', 'learner', 'guardian'), ctrl.getLessonNote);
router.put('/lessons/:lessonId/note', requireAuth, requireRole('owner', 'office_staff', 'instructor'), validate(saveLessonNoteSchema), ctrl.saveLessonNote);

router.get('/handover/:instructorId', requireAuth, requireRole('owner', 'office_staff', 'instructor'), ctrl.getHandover);

