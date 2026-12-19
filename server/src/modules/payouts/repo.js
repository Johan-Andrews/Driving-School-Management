import { getDb } from '../../config/db.js';
import { conflict, notFound } from '../../shared/errors.js';

export function upsertPayRate(input) {
  const db = getDb();
  db.prepare(`
    INSERT INTO instructor_pay_rates (instructor_id, rate_per_hour_paise, effective_from)
    VALUES (?, ?, ?)
    ON CONFLICT(instructor_id, effective_from)
    DO UPDATE SET rate_per_hour_paise = excluded.rate_per_hour_paise
  `).run(input.instructorId, input.ratePerHourPaise, input.effectiveFrom);
  return db.prepare(`
    SELECT * FROM instructor_pay_rates
    WHERE instructor_id = ? AND effective_from = ?
  `).get(input.instructorId, input.effectiveFrom);
}

export function listPayRates(instructorId) {
  const db = getDb();
  const sql = instructorId
    ? 'SELECT * FROM instructor_pay_rates WHERE instructor_id = ? ORDER BY effective_from DESC'
    : 'SELECT * FROM instructor_pay_rates ORDER BY instructor_id, effective_from DESC';
  return instructorId ? db.prepare(sql).all(instructorId) : db.prepare(sql).all();
}

export function calculatePayout(input) {
  const db = getDb();
  return db.transaction(() => {
    let payout = db.prepare(`
      SELECT * FROM instructor_payouts
      WHERE instructor_id = ? AND period_start = ? AND period_end = ?
    `).get(input.instructorId, input.periodStart, input.periodEnd);

    if (!payout) {
      const created = db.prepare(`
        INSERT INTO instructor_payouts (
          instructor_id, period_start, period_end, total_minutes, gross_paise,
          deductions_paise, net_paise, status
        ) VALUES (?, ?, ?, 0, 0, 0, 0, 'draft')
      `).run(input.instructorId, input.periodStart, input.periodEnd);
      payout = db.prepare('SELECT * FROM instructor_payouts WHERE id = ?').get(created.lastInsertRowid);
    }

    if (payout.status !== 'draft') {
      return { ...payout, lines: [] };
    }

    const lessons = db.prepare(`
      SELECT l.id, l.start_at, l.end_at,
             CAST((strftime('%s', l.end_at) - strftime('%s', l.start_at)) / 60 AS INTEGER) AS minutes
      FROM lessons l
      WHERE l.instructor_id = ?
        AND l.status = 'completed'
        AND date(l.start_at) >= ?
        AND date(l.start_at) <= ?
        AND NOT EXISTS (
          SELECT 1 FROM instructor_payout_lines line WHERE line.lesson_id = l.id
        )
      ORDER BY l.start_at
    `).all(input.instructorId, input.periodStart, input.periodEnd);

    let totalMinutes = payout.total_minutes;
    let gross = payout.gross_paise;
    const lines = [];

    for (const lesson of lessons) {
      const rate = db.prepare(`
        SELECT rate_per_hour_paise
        FROM instructor_pay_rates
        WHERE instructor_id = ? AND effective_from <= date(?)
        ORDER BY effective_from DESC
        LIMIT 1
      `).get(input.instructorId, lesson.start_at);

      if (!rate) continue;

      const amount = Math.round((lesson.minutes * rate.rate_per_hour_paise) / 60);
      db.prepare(`
        INSERT INTO instructor_payout_lines (payout_id, lesson_id, minutes, amount_paise)
        VALUES (?, ?, ?, ?)
      `).run(payout.id, lesson.id, lesson.minutes, amount);

      totalMinutes += lesson.minutes;
      gross += amount;
      lines.push({ lessonId: lesson.id, minutes: lesson.minutes, amountPaise: amount });
    }

    db.prepare(`
      UPDATE instructor_payouts
      SET total_minutes = ?, gross_paise = ?, net_paise = gross_paise - deductions_paise
      WHERE id = ?
    `).run(totalMinutes, gross, payout.id);

    return {
      ...db.prepare('SELECT * FROM instructor_payouts WHERE id = ?').get(payout.id),
      lines,
    };
  })();
}

export function setPayoutStatus(payoutId, status) {
  const db = getDb();
  const payout = db.prepare('SELECT * FROM instructor_payouts WHERE id = ?').get(payoutId);
  if (!payout) throw notFound('Payout not found');
  if (payout.status === 'paid') throw conflict('Paid payout cannot be changed');
  const paidOn = status === 'paid' ? new Date().toISOString().slice(0, 10) : null;
  db.prepare('UPDATE instructor_payouts SET status = ?, paid_on = ? WHERE id = ?')
    .run(status, paidOn, payoutId);
  return db.prepare('SELECT * FROM instructor_payouts WHERE id = ?').get(payoutId);
}
