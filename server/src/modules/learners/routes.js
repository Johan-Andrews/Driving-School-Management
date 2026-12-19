import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/requireRole.js';
import { validate } from '../../middleware/validate.js';
import {
  createLearnerSchema,
  linkGuardianSchema,
  listLearnersSchema,
  updateLearnerSchema,
  uploadDocumentSchema,
} from './schema.js';
import * as ctrl from './controller.js';

export const router = Router();

router.use(requireAuth);

router.get('/dashboard', ctrl.getDashboard);

router.get('/', requireRole('owner', 'office_staff', 'instructor'), validate(listLearnersSchema, 'query'), ctrl.listLearners);
router.post('/', requireRole('owner', 'office_staff'), validate(createLearnerSchema), ctrl.createLearner);

router.get('/:id', ctrl.getLearner);
router.patch('/:id', requireRole('owner', 'office_staff'), validate(updateLearnerSchema), ctrl.updateLearner);
router.delete('/:id', requireRole('owner', 'office_staff'), ctrl.deleteLearner);
router.get('/:id/history', ctrl.getLearnerHistory);

router.post('/:id/documents', requireRole('owner', 'office_staff'), validate(uploadDocumentSchema), ctrl.uploadDocument);
router.get('/:id/documents/:docId/file', ctrl.downloadDocument);
router.patch('/:id/documents/:docId/verify', requireRole('owner', 'office_staff'), ctrl.verifyDocument);
router.delete('/:id/documents/:docId', requireRole('owner', 'office_staff'), ctrl.deleteDocument);

router.post('/:id/guardians', requireRole('owner', 'office_staff'), validate(linkGuardianSchema), ctrl.linkGuardian);
router.delete('/:id/guardians/:guardianId', requireRole('owner', 'office_staff'), ctrl.unlinkGuardian);
