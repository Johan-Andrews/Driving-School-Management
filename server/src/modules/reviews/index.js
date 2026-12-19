import { Router } from 'express';
import { z } from 'zod';
import { getDb } from '../../config/db.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/requireRole.js';
import { validate } from '../../middleware/validate.js';
import { created, ok } from '../../shared/respond.js';
import { enqueueNotification } from '../../shared/notify.js';
import { utcNowSql } from '../../shared/time.js';
import { badRequest, notFound } from '../../shared/errors.js';

export const basePath = '/reviews';
export const router = Router();

const requestReviewSchema = z.object({
  learnerId: z.coerce.number().int().positive(),
  enrollmentId: z.coerce.number().int().positive().optional(),
  offeredCourseId: z.coerce.number().int().positive().optional(),
});

const submitReviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().max(1000).optional(),
  isPublic: z.boolean().optional().default(true),
  offerAccepted: z.boolean().optional().default(false),
});

// Public testimonials for landing page
router.get('/public', (_req, res) => {
  const rows = getDb()
    .prepare(
      `SELECT r.id, r.rating, r.comment, r.submitted_at, l.full_name AS learner_name, c.name AS course_name
       FROM reviews r
       JOIN learners l ON l.id = r.learner_id
       LEFT JOIN enrollments e ON e.id = r.enrollment_id
       LEFT JOIN courses c ON c.id = e.course_id
       WHERE r.is_public = 1 AND r.submitted_at IS NOT NULL
       ORDER BY r.submitted_at DESC LIMIT 20`
    )
    .all();
  return ok(res, rows);
});

// Staff: list all reviews
router.get('/', requireAuth, requireRole('owner', 'office_staff'), (_req, res) => {
  const rows = getDb()
    .prepare(
      `SELECT r.*, l.full_name AS learner_name, l.phone, oc.name AS offered_course_name
       FROM reviews r
       JOIN learners l ON l.id = r.learner_id
       LEFT JOIN courses oc ON oc.id = r.offered_course_id
       ORDER BY r.requested_at DESC`
    )
    .all();
  return ok(res, rows);
});

// Staff: request a review (e.g. after passing test) & optionally offer next course
router.post('/request', requireAuth, requireRole('owner', 'office_staff'), validate(requestReviewSchema), (req, res, next) => {
  try {
    const db = getDb();
    const { learnerId, enrollmentId, offeredCourseId } = req.body;
    const learner = db.prepare('SELECT id, full_name FROM learners WHERE id = ?').get(learnerId);
    if (!learner) return next(notFound('Learner not found'));

    const info = db
      .prepare(
        `INSERT INTO reviews (learner_id, enrollment_id, offered_course_id, requested_at)
         VALUES (?, ?, ?, ?)`
      )
      .run(learnerId, enrollmentId || null, offeredCourseId || null, utcNowSql());

    enqueueNotification({
      templateCode: 'review_request',
      channel: 'whatsapp',
      learnerId,
      entityType: 'review',
      entityId: Number(info.lastInsertRowid),
      payload: { name: learner.full_name, link: '/portal' },
    });

    const row = db.prepare('SELECT * FROM reviews WHERE id = ?').get(info.lastInsertRowid);
    return created(res, row);
  } catch (err) {
    next(err);
  }
});

// Learner: submit rating & next-course interest
router.post('/:id/submit', requireAuth, requireRole('learner'), validate(submitReviewSchema), (req, res, next) => {
  try {
    const db = getDb();
    const learner = db.prepare('SELECT id FROM learners WHERE user_id = ?').get(req.user.id);
    const review = db.prepare('SELECT * FROM reviews WHERE id = ?').get(Number(req.params.id));
    if (!review) return next(notFound('Review request not found'));
    if (!learner || review.learner_id !== learner.id) return next(badRequest('Not your review request'));

    const { rating, comment, isPublic, offerAccepted } = req.body;
    db.prepare(
      `UPDATE reviews
       SET rating = ?, comment = ?, is_public = ?, offer_accepted = ?, submitted_at = ?
       WHERE id = ?`
    ).run(rating, comment || null, isPublic ? 1 : 0, offerAccepted ? 1 : 0, utcNowSql(), review.id);

    return ok(res, db.prepare('SELECT * FROM reviews WHERE id = ?').get(review.id));
  } catch (err) {
    next(err);
  }
});
