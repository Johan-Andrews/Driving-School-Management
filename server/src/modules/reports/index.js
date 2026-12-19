import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { getDb } from '../../config/db.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/requireRole.js';
import { validate } from '../../middleware/validate.js';
import { created, ok } from '../../shared/respond.js';
import { addSecondsSql, utcNowSql } from '../../shared/time.js';
import { notFound } from '../../shared/errors.js';

export const basePath = '/reports';
export const router = Router();

function buildSummary(db, { from, to }) {
  const hasRange = Boolean(from && to);
  const params = hasRange ? [from, to] : [];
  const monthParams = hasRange ? [from.slice(0, 7), to.slice(0, 7)] : [];

  const billedSql = hasRange
    ? "SELECT COALESCE(SUM(total_paise), 0) AS total_billed_paise, COUNT(*) AS invoice_count FROM invoices WHERE issued_on BETWEEN ? AND ? AND status NOT IN ('draft','void')"
    : "SELECT COALESCE(SUM(total_paise), 0) AS total_billed_paise, COUNT(*) AS invoice_count FROM invoices WHERE status NOT IN ('draft','void')";
  const billedRow = db.prepare(billedSql).get(...params);

  const cashRow = db
    .prepare(
      hasRange
        ? 'SELECT COALESCE(SUM(collected_paise), 0) AS total_collected_paise FROM v_collections_daily WHERE day BETWEEN ? AND ?'
        : 'SELECT COALESCE(SUM(collected_paise), 0) AS total_collected_paise FROM v_collections_daily'
    )
    .get(...params);

  const outstanding = db.prepare('SELECT * FROM v_learner_outstanding ORDER BY outstanding_paise DESC').all();
  const totalOutstandingPaise = outstanding.reduce((s, r) => s + (r.outstanding_paise || 0), 0);

  const monthWhere = hasRange ? 'WHERE month BETWEEN ? AND ?' : '';
  const incomeByCourse = db
    .prepare(`SELECT * FROM v_income_by_course_month ${monthWhere} ORDER BY month DESC, income_ex_gst_paise DESC`)
    .all(...monthParams);
  const collectionsDaily = db
    .prepare(
      hasRange
        ? 'SELECT * FROM v_collections_daily WHERE day BETWEEN ? AND ? ORDER BY day DESC LIMIT 30'
        : 'SELECT * FROM v_collections_daily ORDER BY day DESC LIMIT 30'
    )
    .all(...params);
  const vehicleCosts = db
    .prepare(
      `SELECT vc.*, v.fleet_no, v.registration_no
       FROM v_vehicle_running_cost vc
       JOIN vehicles v ON v.id = vc.vehicle_id
       ${hasRange ? 'WHERE vc.month BETWEEN ? AND ?' : ''}
       ORDER BY vc.month DESC`
    )
    .all(...monthParams);
  const vehicleReliability = db.prepare('SELECT * FROM v_vehicle_reliability ORDER BY breakdowns_total DESC').all();
  const passRate = db
    .prepare(`SELECT * FROM v_first_attempt_pass_rate ${monthWhere} ORDER BY month DESC`)
    .all(...monthParams);
  const enquiryFunnel = db
    .prepare(`SELECT * FROM v_enquiry_funnel ${monthWhere} ORDER BY month DESC`)
    .all(...monthParams);
  const instructorHours = db
    .prepare(
      `SELECT ih.*, u.full_name AS instructor_name
       FROM v_instructor_hours ih
       JOIN instructors i ON i.id = ih.instructor_id
       JOIN users u ON u.id = i.user_id
       ${hasRange ? 'WHERE ih.month BETWEEN ? AND ?' : ''}
       ORDER BY ih.month DESC, ih.hours DESC`
    )
    .all(...monthParams);

  return {
    kpis: {
      totalBilledPaise: billedRow.total_billed_paise,
      invoiceCount: billedRow.invoice_count,
      totalCollectedPaise: cashRow.total_collected_paise,
      totalOutstandingPaise,
    },
    incomeByCourse,
    collectionsDaily,
    outstanding,
    vehicleCosts,
    vehicleReliability,
    passRate,
    enquiryFunnel,
    instructorHours,
  };
}

router.get('/summary', requireAuth, requireRole('owner', 'office_staff'), (req, res) => {
  const { from, to } = req.query;
  return ok(res, buildSummary(getDb(), { from, to }));
});

router.get('/export/:reportCode', requireAuth, requireRole('owner', 'office_staff'), (req, res, next) => {
  const db = getDb();
  const map = {
    outstanding: 'SELECT * FROM v_learner_outstanding',
    income_by_course: 'SELECT * FROM v_income_by_course_month',
    collections_daily: 'SELECT * FROM v_collections_daily',
    vehicle_costs: 'SELECT vc.*, v.fleet_no FROM v_vehicle_running_cost vc JOIN vehicles v ON v.id = vc.vehicle_id',
    pass_rate: 'SELECT * FROM v_first_attempt_pass_rate',
    enquiry_funnel: 'SELECT * FROM v_enquiry_funnel',
    instructor_hours: 'SELECT * FROM v_instructor_hours',
  };
  const sql = map[req.params.reportCode];
  if (!sql) return next(notFound('Unknown report code'));

  const rows = db.prepare(sql).all();
  if (rows.length === 0) {
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${req.params.reportCode}.csv"`);
    return res.send('');
  }
  const headers = Object.keys(rows[0]);
  const csv = [
    headers.join(','),
    ...rows.map((r) => headers.map((h) => JSON.stringify(r[h] ?? '')).join(',')),
  ].join('\n');

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="${req.params.reportCode}.csv"`);
  return res.send(csv);
});

const createShareSchema = z.object({
  reportCode: z.string().min(2).default('owner_summary'),
  expiresInHours: z.coerce.number().int().min(1).max(720).default(72),
  params: z.record(z.any()).optional().default({}),
});

router.get('/shares', requireAuth, requireRole('owner'), (_req, res) => {
  const rows = getDb()
    .prepare('SELECT id, token, report_code, expires_at, created_at FROM report_shares ORDER BY created_at DESC LIMIT 25')
    .all();
  return ok(res, rows);
});

router.post('/shares', requireAuth, requireRole('owner'), validate(createShareSchema), (req, res) => {
  const db = getDb();
  const token = crypto.randomBytes(18).toString('hex');
  const expiresAt = addSecondsSql(req.body.expiresInHours * 3600);
  const info = db
    .prepare('INSERT INTO report_shares (token, report_code, params, expires_at, created_by) VALUES (?, ?, ?, ?, ?)')
    .run(token, req.body.reportCode, JSON.stringify(req.body.params || {}), expiresAt, req.user.id);
  const row = db.prepare('SELECT * FROM report_shares WHERE id = ?').get(info.lastInsertRowid);
  return created(res, row);
});

// Public read-only shared report
router.get('/shared/:token', (req, res, next) => {
  const db = getDb();
  const share = db
    .prepare('SELECT * FROM report_shares WHERE token = ? AND expires_at > ?')
    .get(req.params.token, utcNowSql());
  if (!share) return next(notFound('Share link is invalid or expired'));
  const params = JSON.parse(share.params || '{}');
  return ok(res, { share: { reportCode: share.report_code, expiresAt: share.expires_at }, summary: buildSummary(db, params) });
});
