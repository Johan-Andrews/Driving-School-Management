import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/requireRole.js';
import { validate } from '../../middleware/validate.js';
import { createUserSchema, listUsersSchema, updateUserSchema } from './schema.js';
import * as ctrl from './controller.js';

export const router = Router();

router.use(requireAuth, requireRole('owner'));

router.get('/', validate(listUsersSchema, 'query'), ctrl.listUsers);
router.get('/:id', ctrl.getUser);
router.post('/', validate(createUserSchema), ctrl.createUser);
router.patch('/:id', validate(updateUserSchema), ctrl.updateUser);
