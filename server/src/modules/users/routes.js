import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/requireRole.js';
import { validate } from '../../middleware/validate.js';
import {
  createInstructorSchema,
  createUserSchema,
  listInstructorsSchema,
  listUsersSchema,
  updateUserSchema,
} from './schema.js';
import * as ctrl from './controller.js';

export const router = Router();

router.use(requireAuth);

// Instructor management & details: accessible to BOTH owner and office_staff
router.get('/instructors', requireRole('owner', 'office_staff'), validate(listInstructorsSchema, 'query'), ctrl.listInstructors);
router.post('/instructors', requireRole('owner', 'office_staff'), validate(createInstructorSchema), ctrl.createInstructor);
router.get('/instructors/:id', requireRole('owner', 'office_staff'), ctrl.getInstructorDetail);
router.delete('/instructors/:id', requireRole('owner'), ctrl.deleteInstructor);

// General user management (including creating office_staff / owner): OWNER ONLY
router.use(requireRole('owner'));
router.get('/', validate(listUsersSchema, 'query'), ctrl.listUsers);
router.get('/:id', ctrl.getUser);
router.post('/', validate(createUserSchema), ctrl.createUser);
router.patch('/:id', validate(updateUserSchema), ctrl.updateUser);
router.delete('/:id', ctrl.deleteUser);
router.post('/:id/restore', ctrl.restoreUser);
