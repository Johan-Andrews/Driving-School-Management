import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/requireRole.js';
import { validate } from '../../middleware/validate.js';
import { createCourseSchema, updateCourseSchema, updateSettingSchema } from './schema.js';
import * as ctrl from './controller.js';

export const router = Router();

router.use(requireAuth, requireRole('owner'));

router.get('/', ctrl.listSettings);
router.put('/:key', validate(updateSettingSchema), ctrl.updateSetting);

router.get('/courses', ctrl.listCourses);
router.post('/courses', validate(createCourseSchema), ctrl.createCourse);
router.patch('/courses/:id', validate(updateCourseSchema), ctrl.updateCourse);
