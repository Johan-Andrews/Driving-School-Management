import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/requireRole.js';
import { validate } from '../../middleware/validate.js';
import {
  addNoteSchema,
  convertEnquirySchema,
  listEnquiriesSchema,
  publicEnquirySchema,
  updateEnquirySchema,
} from './schema.js';
import * as ctrl from './controller.js';

export const router = Router();

// Public endpoints (used by Member D's public-site)
router.get('/courses', ctrl.listCourses);
router.post('/public', validate(publicEnquirySchema), ctrl.submitPublicEnquiry);

// Staff endpoints
router.use(requireAuth, requireRole('owner', 'office_staff'));
router.get('/stats', ctrl.getStats);
router.get('/', validate(listEnquiriesSchema, 'query'), ctrl.listEnquiries);
router.post('/', validate(publicEnquirySchema), ctrl.createStaffEnquiry);
router.get('/:id', ctrl.getEnquiry);
router.patch('/:id', validate(updateEnquirySchema), ctrl.updateEnquiry);
router.post('/:id/notes', validate(addNoteSchema), ctrl.addNote);
router.post('/:id/convert', validate(convertEnquirySchema), ctrl.convertEnquiry);
