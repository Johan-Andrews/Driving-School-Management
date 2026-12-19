import { getDb } from '../../config/db.js';
import { conflict, forbidden, notFound } from '../../shared/errors.js';

export function getEnrollment(id) {
  return getDb().prepare(`
    SELECT e.*, c.name AS course_name, c.sac_code
    FROM enrollments e JOIN courses c ON c.id = e.course_id
    WHERE e.id = ?
  `).get(id);
}

export function getLearner(id) {
  return getDb().prepare('SELECT * FROM learners WHERE id = ?').get(id);
}

export function listInvoices() {
  return getDb().prepare(`
    SELECT i.*, l.full_name AS learner_name, l.phone AS learner_phone,
           COALESCE(b.paid_paise, 0) AS paid_paise,
           COALESCE(b.balance_paise, i.total_paise) AS balance_paise
    FROM invoices i
    JOIN learners l ON l.id = i.learner_id
    LEFT JOIN v_invoice_balance b ON b.invoice_id = i.id
    ORDER BY i.created_at DESC, i.id DESC
  `).all();
}

export function getInvoice(id) {
  return getDb().prepare('SELECT * FROM invoices WHERE id = ?').get(id);
}

export function fiscalYear(date = new Date()) {
  const iso = date.toISOString();
  const year = Number(iso.slice(0, 4));
  const month = Number(iso.slice(5, 7));
  return month >= 4 ? `${year}-${String(year + 1).slice(-2)}` : `${year - 1}-${String(year).slice(-2)}`;
}

function nextCounter(db, name, fiscalYear) {
  if (name === 'invoice') {
    const highest = db.prepare(
      `SELECT MAX(CAST(substr(invoice_no, -5) AS INTEGER)) AS last_value
       FROM invoices
       WHERE invoice_no LIKE ?`
    ).get(`FG/${fiscalYear}/%`)?.last_value || 0;

    db.prepare(`
      INSERT INTO document_counters (name, fiscal_year, last_value)
      VALUES (?, ?, ?)
      ON CONFLICT(name, fiscal_year) DO UPDATE SET last_value = MAX(last_value, excluded.last_value)
    `).run(name, fiscalYear, highest);
  }

  db.prepare(`
    INSERT INTO document_counters (name, fiscal_year, last_value)
    VALUES (?, ?, 1)
    ON CONFLICT(name, fiscal_year) DO UPDATE SET last_value = last_value + 1
  `).run(name, fiscalYear);

  return db.prepare('SELECT last_value FROM document_counters WHERE name = ? AND fiscal_year = ?')
    .get(name, fiscalYear).last_value;
}

function ensureEnrollmentInvoice(db, enrollmentId, actorId) {
  const existing = db.prepare('SELECT * FROM invoices WHERE enrollment_id = ? ORDER BY id LIMIT 1')
    .get(enrollmentId);
  if (existing) return existing;

  const enrollment = getEnrollment(enrollmentId);
  if (!enrollment) return null;
  const learner = getLearner(enrollment.learner_id);
  const year = fiscalYear();
  const next = nextCounter(db, 'invoice', year);
  const invoiceNo = `FG/${year}/${String(next).padStart(5, '0')}`;
  const total = enrollment.fee_agreed_paise - enrollment.discount_paise;
  const taxable = Math.round((total * 100) / 118);
  const gst = total - taxable;
  const cgst = Math.round(gst / 2);
  const sgst = gst - cgst;

  const invoice = db.prepare(`
    INSERT INTO invoices (
      invoice_no, learner_id, enrollment_id, issued_on, status,
      bill_to_name, place_of_supply, taxable_total_paise, gst_total_paise,
      government_fees_total_paise, total_paise, created_by
    ) VALUES (?, ?, ?, date('now'), 'issued', ?, 'Maharashtra', ?, ?, 0, ?, ?)
  `).run(invoiceNo, learner.id, enrollment.id, learner.full_name,
    taxable, gst, total, actorId || null);

  db.prepare(`
    INSERT INTO invoice_items (
      invoice_id, item_type, description, course_id, quantity, unit_price_paise,
      discount_paise, is_government_fee, sac_code, gst_rate_pct,
      taxable_paise, cgst_paise, sgst_paise, igst_paise, line_total_paise
    ) VALUES (?, 'course_fee', ?, ?, 1, ?, ?, 0, ?, 18, ?, ?, ?, 0, ?)
  `).run(invoice.lastInsertRowid, `${enrollment.course_name} - course fee`, enrollment.course_id,
    enrollment.fee_agreed_paise, enrollment.discount_paise, enrollment.sac_code || '999293',
    taxable, cgst, sgst, total);

  return getInvoice(invoice.lastInsertRowid);
}

export function createEnrollmentInvoice(enrollmentId, actorId) {
  const db = getDb();
  return db.transaction(() => {
    const enrollment = getEnrollment(enrollmentId);
    if (!enrollment) return null;

    const existing = db.prepare('SELECT * FROM invoices WHERE enrollment_id = ? ORDER BY id LIMIT 1')
      .get(enrollmentId);
    if (existing) return existing;
    const learner = getLearner(enrollment.learner_id);
    const year = fiscalYear();
    const next = nextCounter(db, 'invoice', year);
    const invoiceNo = `FG/${year}/${String(next).padStart(5, '0')}`;

    const total = enrollment.fee_agreed_paise - enrollment.discount_paise;
    const taxable = Math.round((total * 100) / 118);
    const gst = total - taxable;
    const cgst = Math.round(gst / 2);
    const sgst = gst - cgst;

    const invoice = db.prepare(`
      INSERT INTO invoices (
        invoice_no, learner_id, enrollment_id, issued_on, status,
        bill_to_name, place_of_supply, taxable_total_paise, gst_total_paise,
        government_fees_total_paise, total_paise, created_by
      ) VALUES (?, ?, ?, date('now'), 'issued', 'Maharashtra', 'Maharashtra', ?, ?, 0, ?, ?)
    `).run(invoiceNo, learner.id, enrollment.id, taxable, gst, total, actorId || null);

    db.prepare(`
      INSERT INTO invoice_items (
        invoice_id, item_type, description, course_id, quantity, unit_price_paise,
        discount_paise, is_government_fee, sac_code, gst_rate_pct,
        taxable_paise, cgst_paise, sgst_paise, igst_paise, line_total_paise
      ) VALUES (?, 'course_fee', ?, ?, 1, ?, ?, 0, ?, 18, ?, ?, ?, 0, ?)
    `).run(
      invoice.lastInsertRowid,
      `${enrollment.course_name} - course fee`,
      enrollment.course_id,
      enrollment.fee_agreed_paise,
      enrollment.discount_paise,
      enrollment.sac_code || '999293',
      taxable,
      cgst,
      sgst,
      total,
    );

    return getInvoice(invoice.lastInsertRowid);
  })();
}

export function canUserPayInvoice(user, invoiceId) {
  const db = getDb();
  const invoice = getInvoice(invoiceId);
  if (!invoice) throw notFound('Invoice not found');

  if (user.role === 'learner') {
    const learner = db.prepare('SELECT id FROM learners WHERE user_id = ?').get(user.id);
    if (!learner || learner.id !== invoice.learner_id) throw forbidden('You cannot pay this invoice');
    return true;
  }

  if (user.role === 'guardian') {
    const linked = db.prepare(`
      SELECT 1
      FROM learner_guardians lg
      JOIN guardians g ON g.id = lg.guardian_id
      WHERE g.user_id = ? AND lg.learner_id = ?
    `).get(user.id, invoice.learner_id);
    if (!linked) throw forbidden('You cannot pay this invoice');
    return true;
  }

  throw forbidden('You cannot pay this invoice');
}

export function recordPayment(invoiceId, input, actorId) {
  const db = getDb();
  return db.transaction(() => {
    const invoice = getInvoice(invoiceId);
    if (!invoice) return null;

    const year = fiscalYear();
    const next = nextCounter(db, 'receipt', year);
    const receiptNo = `REC/${year}/${String(next).padStart(5, '0')}`;

    db.prepare(`
      INSERT INTO payments (
        receipt_no, invoice_id, learner_id, amount_paise, method,
        status, reference_no, received_by, notes
      ) VALUES (?, ?, ?, ?, ?, 'completed', ?, ?, ?)
    `).run(receiptNo, invoice.id, invoice.learner_id, input.amountPaise, input.method, input.referenceNo || null, actorId || null, input.notes || null);

    const balance = db.prepare('SELECT * FROM v_invoice_balance WHERE invoice_id = ?').get(invoice.id);
    const status = balance.balance_paise <= 0 ? 'paid' : 'partially_paid';
    db.prepare("UPDATE invoices SET status = ?, updated_at = datetime('now') WHERE id = ?").run(status, invoice.id);

    return db.prepare('SELECT * FROM payments WHERE invoice_id = ? ORDER BY id DESC LIMIT 1').get(invoice.id);
  })();
}

export function createPaymentSchedule(invoiceId, input) {
  const db = getDb();
  const result = db.prepare(`
    INSERT INTO payment_schedule (invoice_id, label, amount_paise, due_on, due_milestone)
    VALUES (?, ?, ?, ?, ?)
  `).run(invoiceId, input.label, input.amountPaise, input.dueOn || null, input.dueMilestone || null);
  return db.prepare('SELECT * FROM payment_schedule WHERE id = ?').get(result.lastInsertRowid);
}

export function listPaymentSchedules(invoiceId) {
  return getDb().prepare('SELECT * FROM payment_schedule WHERE invoice_id = ? ORDER BY due_on, id')
    .all(invoiceId);
}

export function getPayment(id) {
  return getDb().prepare('SELECT * FROM payments WHERE id = ?').get(id);
}

export function createRefund(paymentId, input, actorId) {
  const db = getDb();
  return db.transaction(() => {
    const payment = getPayment(paymentId);
    if (!payment) return null;

    const refunded = db.prepare(`
      SELECT COALESCE(SUM(amount_paise), 0) AS amount FROM refunds WHERE payment_id = ?
    `).get(paymentId).amount;
    if (input.amountPaise > payment.amount_paise - refunded) {
      throw conflict('Refund exceeds the refundable payment amount');
    }

    const result = db.prepare(`
      INSERT INTO refunds (payment_id, amount_paise, reason, refunded_by)
      VALUES (?, ?, ?, ?)
    `).run(paymentId, input.amountPaise, input.reason || null, actorId || null);

    const remaining = payment.amount_paise - refunded - input.amountPaise;
    if (remaining === 0) {
      db.prepare("UPDATE payments SET status = 'refunded' WHERE id = ?").run(paymentId);
    }

    return db.prepare('SELECT * FROM refunds WHERE id = ?').get(result.lastInsertRowid);
  })();
}

export function createExtraLessonCharge(lessonId, actorId) {
  const db = getDb();
  return db.transaction(() => {
    const lesson = db.prepare(`
      SELECT l.*, e.course_id, e.extra_lesson_price_paise, e.fee_agreed_paise,
             c.name AS course_name, c.sac_code
      FROM lessons l
      JOIN enrollments e ON e.id = l.enrollment_id
      JOIN courses c ON c.id = e.course_id
      WHERE l.id = ?
    `).get(lessonId);
    if (!lesson) return null;

    let invoice = db.prepare('SELECT * FROM invoices WHERE enrollment_id = ? ORDER BY id LIMIT 1')
      .get(lesson.enrollment_id);
    if (!invoice) {
      invoice = ensureEnrollmentInvoice(db, lesson.enrollment_id, actorId);
    }

    const amount = lesson.extra_lesson_price_paise;
    if (!amount || amount <= 0) throw conflict('Extra lesson price is not configured');

    const taxable = Math.round((amount * 100) / 118);
    const gst = amount - taxable;
    const cgst = Math.round(gst / 2);
    const sgst = gst - cgst;

    db.prepare(`
      INSERT INTO invoice_items (
        invoice_id, item_type, description, course_id, lesson_id, quantity,
        unit_price_paise, discount_paise, is_government_fee, sac_code,
        gst_rate_pct, taxable_paise, cgst_paise, sgst_paise, igst_paise, line_total_paise
      ) VALUES (?, 'extra_lesson', 'Extra lesson', ?, ?, 1, ?, 0, 0, ?, 18, ?, ?, ?, 0, ?)
    `).run(invoice.id, lesson.course_id, lesson.id, amount, lesson.sac_code || '999293',
      taxable, cgst, sgst, amount);

    db.prepare(`
      UPDATE invoices
      SET taxable_total_paise = taxable_total_paise + ?,
          gst_total_paise = gst_total_paise + ?,
          total_paise = total_paise + ?,
          status = CASE WHEN status = 'paid' THEN 'partially_paid' ELSE status END,
          updated_at = datetime('now')
      WHERE id = ?
    `).run(taxable, gst, amount, invoice.id);

    return db.prepare('SELECT * FROM invoices WHERE id = ?').get(invoice.id);
  })();
}

export function addInvoiceFee(invoiceId, input) {
  const db = getDb();
  return db.transaction(() => {
    const invoice = getInvoice(invoiceId);
    if (!invoice) return null;

    const isGovernmentFee = input.itemType === 'government_fee' ? 1 : 0;
    let taxablePaise = input.amountPaise;
    let gstPaise = 0;
    let cgstPaise = 0;
    let sgstPaise = 0;

    if (!isGovernmentFee) {
      taxablePaise = Math.round((input.amountPaise * 100) / 118);
      gstPaise = input.amountPaise - taxablePaise;
      cgstPaise = Math.round(gstPaise / 2);
      sgstPaise = gstPaise - cgstPaise;
    }

    const result = db.prepare(`
      INSERT INTO invoice_items (
        invoice_id, item_type, description, quantity, unit_price_paise,
        discount_paise, is_government_fee, sac_code, gst_rate_pct,
        taxable_paise, cgst_paise, sgst_paise, igst_paise, line_total_paise
      ) VALUES (?, ?, ?, 1, ?, 0, ?, ?, ?, ?, ?, ?, 0, ?)
    `).run(
      invoiceId,
      input.itemType,
      input.description,
      input.amountPaise,
      isGovernmentFee,
      isGovernmentFee ? null : '999293',
      isGovernmentFee ? 0 : 18,
      taxablePaise,
      cgstPaise,
      sgstPaise,
      input.amountPaise,
    );

    db.prepare(`
      UPDATE invoices
      SET taxable_total_paise = taxable_total_paise + ?,
          gst_total_paise = gst_total_paise + ?,
          government_fees_total_paise = government_fees_total_paise + ?,
          total_paise = total_paise + ?,
          status = CASE WHEN status = 'paid' THEN 'partially_paid' ELSE status END,
          updated_at = datetime('now')
      WHERE id = ?
    `).run(
      taxablePaise,
      gstPaise,
      isGovernmentFee ? input.amountPaise : 0,
      input.amountPaise,
      invoiceId,
    );

    return db.prepare('SELECT * FROM invoice_items WHERE id = ?').get(result.lastInsertRowid);
  })();
}

export function getInvoiceDetail(invoiceId) {
  const db = getDb();
  const invoice = getInvoice(invoiceId);
  if (!invoice) return null;
  const items = db.prepare('SELECT * FROM invoice_items WHERE invoice_id = ? ORDER BY id').all(invoiceId);
  const balance = getInvoiceBalance(invoiceId);
  const payments = db.prepare('SELECT * FROM payments WHERE invoice_id = ? ORDER BY received_at DESC').all(invoiceId);
  const schedule = listPaymentSchedules(invoiceId);
  return { ...invoice, items, balance, payments, schedule };
}

export function listOverdueInvoices() {
  return getDb().prepare(`
    SELECT b.*
    FROM v_invoice_balance b
    WHERE b.balance_paise > 0
      AND b.due_on IS NOT NULL
      AND b.due_on < date('now')
    ORDER BY b.due_on
  `).all();
}

export function createRefresherCharge(lessonId, actorId) {
  const db = getDb();
  return db.transaction(() => {
    const lesson = db.prepare(`
      SELECT l.*, e.course_id, e.fee_agreed_paise,
             c.name AS course_name, c.sac_code
      FROM lessons l
      JOIN enrollments e ON e.id = l.enrollment_id
      JOIN courses c ON c.id = e.course_id
      WHERE l.id = ? AND l.kind = 'refresher'
    `).get(lessonId);
    if (!lesson) return null;

    let invoice = db.prepare('SELECT * FROM invoices WHERE enrollment_id = ? ORDER BY id LIMIT 1')
      .get(lesson.enrollment_id);
    if (!invoice) invoice = ensureEnrollmentInvoice(db, lesson.enrollment_id, actorId);

    const amount = lesson.fee_agreed_paise;
    if (!amount || amount <= 0) throw conflict('Refresher price is not configured');

    const taxable = Math.round((amount * 100) / 118);
    const gst = amount - taxable;
    const cgst = Math.round(gst / 2);
    const sgst = gst - cgst;

    db.prepare(`
      INSERT INTO invoice_items (
        invoice_id, item_type, description, course_id, lesson_id, quantity,
        unit_price_paise, discount_paise, is_government_fee, sac_code,
        gst_rate_pct, taxable_paise, cgst_paise, sgst_paise, igst_paise, line_total_paise
      ) VALUES (?, 'refresher_lesson', 'Refresher lesson', ?, ?, 1, ?, 0, 0, ?, 18, ?, ?, ?, 0, ?)
    `).run(invoice.id, lesson.course_id, lesson.id, amount, lesson.sac_code || '999293',
      taxable, cgst, sgst, amount);

    db.prepare(`
      UPDATE invoices
      SET taxable_total_paise = taxable_total_paise + ?,
          gst_total_paise = gst_total_paise + ?,
          total_paise = total_paise + ?,
          updated_at = datetime('now')
      WHERE id = ?
    `).run(taxable, gst, amount, invoice.id);

    return db.prepare('SELECT * FROM invoices WHERE id = ?').get(invoice.id);
  })();
}

export function getInvoiceBalance(invoiceId) {
  return getDb().prepare('SELECT * FROM v_invoice_balance WHERE invoice_id = ?').get(invoiceId);
}

export function getLearnerBalance(learnerId) {
  return getDb().prepare('SELECT * FROM v_learner_outstanding WHERE learner_id = ?').get(learnerId)
    || { learner_id: learnerId, outstanding_paise: 0 };
}
