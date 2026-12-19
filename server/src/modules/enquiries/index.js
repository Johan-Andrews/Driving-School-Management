import { Router } from 'express';
import { z } from 'zod';
import { getDb } from '../../config/db.js';
import { validate } from '../../middleware/validate.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/requireRole.js';
import { created, ok } from '../../shared/respond.js';

export const basePath = '/enquiries';
export const router = Router();

const publicEnquirySchema = z.object({
  fullName: z.string().min(2).max(120),
  phone: z.string().min(8).max(20),
  email: z.string().email().optional().or(z.literal('')),
  interestedCourseId: z.coerce.number().int().positive().optional(),
  vehicleType: z.enum(['scooter', 'car']).optional(),
  hasLl: z.boolean().optional().default(false),
  pickupArea: z.string().max(120).optional(),
  notes: z.string().max(500).optional(),
  source: z.enum(['call', 'walk_in', 'whatsapp', 'website', 'referral', 'other']).optional().default('website'),
});

// Public endpoint: list active courses for the landing page
router.get('/courses', (_req, res) => {
  const db = getDb();
  const courses = db
    .prepare(
      `SELECT id, code, name, vehicle_type, pricing, price_paise, lessons_included, lesson_minutes,
              extra_lesson_price_paise, includes_pickup, includes_theory, simulator_sessions,
              includes_licence_help, includes_rto_booking, includes_test_day_car
       FROM courses WHERE is_active = 1 ORDER BY price_paise ASC`
    )
    .all();
  return ok(res, courses);
});

// Public endpoint: submit enquiry from website (dedupes learner by unique phone)
router.post('/public', validate(publicEnquirySchema), (req, res, next) => {
  try {
    const db = getDb();
    const { fullName, phone, email, interestedCourseId, vehicleType, hasLl, pickupArea, notes, source } = req.body;

    const tx = db.transaction(() => {
      let learner = db.prepare('SELECT id, full_name, phone FROM learners WHERE phone = ?').get(phone);
      if (!learner) {
        const info = db
          .prepare(
            `INSERT INTO learners (full_name, phone, email, status, area, address_line)
             VALUES (?, ?, ?, 'prospect', ?, ?)`
          )
          .run(fullName, phone, email || null, pickupArea || null, pickupArea || null);
        learner = db.prepare('SELECT id, full_name, phone, learner_code FROM learners WHERE id = ?').get(info.lastInsertRowid);
      }

      const enqInfo = db
        .prepare(
          `INSERT INTO enquiries (learner_id, source, status, interested_course)
           VALUES (?, ?, 'new', ?)`
        )
        .run(learner.id, source, interestedCourseId || null);

      const noteParts = [];
      if (vehicleType) noteParts.push(`Vehicle: ${vehicleType}`);
      if (hasLl) noteParts.push('Has LL: Yes');
      if (pickupArea) noteParts.push(`Area: ${pickupArea}`);
      if (notes) noteParts.push(notes);
      if (noteParts.length) {
        db.prepare('INSERT INTO enquiry_notes (enquiry_id, note) VALUES (?, ?)').run(enqInfo.lastInsertRowid, noteParts.join(' | '));
      }

      return { enquiryId: enqInfo.lastInsertRowid, learner };
    });

    return created(res, tx());
  } catch (err) {
    next(err);
  }
});

// Staff endpoint: list recent enquiries
router.get('/', requireAuth, requireRole('owner', 'office_staff'), (_req, res) => {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT e.id, e.source, e.status, e.created_at,
              l.id AS learner_id, l.learner_code, l.full_name, l.phone, l.email, l.area,
              c.name AS course_name
       FROM enquiries e
       JOIN learners l ON l.id = e.learner_id
       LEFT JOIN courses c ON c.id = e.interested_course
       ORDER BY e.created_at DESC LIMIT 100`
    )
    .all();
  return ok(res, rows);
});
