import { Router } from 'express';
import { getDb } from '../../config/db.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/requireRole.js';
import { ok } from '../../shared/respond.js';
import { getReadiness } from '../theory/public.js';
import { getLearnerProgress } from '../scheduling/public.js';
import { getLearnerBalance } from '../billing/public.js';

export const basePath = '/portal';
export const router = Router();

function buildLearnerSnapshot(db, learnerId) {
  const learner = db.prepare('SELECT id, learner_code, full_name, phone, email, status, area, address_line FROM learners WHERE id = ?').get(learnerId);
  if (!learner) return null;

  const progress = getLearnerProgress(learnerId);
  const readiness = getReadiness(learnerId);
  const balance = getLearnerBalance(learnerId);

  // Never select lesson_notes.private_note for learner/guardian!
  const lessons = db
    .prepare(
      `SELECT l.id, l.kind, l.status, l.start_at, l.end_at, l.is_extra,
              u.full_name AS instructor_name, v.fleet_no,
              ln.summary AS note_summary, ln.overall_rating, ln.homework
       FROM lessons l
       LEFT JOIN instructors i ON i.id = l.instructor_id
       LEFT JOIN users u ON u.id = i.user_id
       LEFT JOIN vehicles v ON v.id = l.vehicle_id
       LEFT JOIN lesson_notes ln ON ln.lesson_id = l.id
       WHERE l.learner_id = ?
       ORDER BY l.start_at DESC LIMIT 25`
    )
    .all(learnerId);

  const invoices = db
    .prepare(
      `SELECT i.id, i.invoice_no, i.issued_on, i.due_on, i.status, i.total_paise,
              COALESCE(b.paid_paise, 0) AS paid_paise,
              COALESCE(b.balance_paise, i.total_paise) AS balance_paise
       FROM invoices i
       LEFT JOIN v_invoice_balance b ON b.invoice_id = i.id
       WHERE i.learner_id = ? AND i.status <> 'void'
       ORDER BY i.issued_on DESC`
    )
    .all(learnerId);

  const licence = db
    .prepare('SELECT * FROM licence_applications WHERE learner_id = ? ORDER BY created_at DESC LIMIT 1')
    .get(learnerId);

  const pendingReviews = db
    .prepare(
      `SELECT r.*, c.name AS offered_course_name
       FROM reviews r
       LEFT JOIN courses c ON c.id = r.offered_course_id
       WHERE r.learner_id = ? AND r.submitted_at IS NULL
       ORDER BY r.requested_at DESC`
    )
    .all(learnerId);

  return {
    learner,
    enrollments: progress.enrollments,
    skills: progress.skills,
    readiness,
    balance,
    lessons,
    invoices,
    licence,
    pendingReviews,
  };
}

router.get('/overview', requireAuth, requireRole('learner', 'guardian'), (req, res) => {
  const db = getDb();
  if (req.user.role === 'learner') {
    const learner = db.prepare('SELECT id FROM learners WHERE user_id = ?').get(req.user.id);
    if (!learner) return ok(res, { learners: [] });
    return ok(res, { learners: [buildLearnerSnapshot(db, learner.id)].filter(Boolean) });
  }

  // Guardian: return all linked learners
  const linked = db
    .prepare(
      `SELECT lg.learner_id
       FROM learner_guardians lg
       JOIN guardians g ON g.id = lg.guardian_id
       WHERE g.user_id = ?`
    )
    .all(req.user.id);

  const snapshots = linked.map((row) => buildLearnerSnapshot(db, row.learner_id)).filter(Boolean);
  return ok(res, { learners: snapshots });
});
