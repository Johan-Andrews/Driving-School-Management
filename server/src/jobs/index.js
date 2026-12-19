import cron from 'node-cron';
import { getDb } from '../config/db.js';
import { enqueueNotification } from '../shared/notify.js';
import { dispatchQueuedNotifications } from '../modules/notifications/repo.js';

export function runAllReminderJobs() {
  const db = getDb();
  let queued = 0;

  // 1. Lesson reminders (next 24h)
  const upcomingLessons = db
    .prepare(
      `SELECT l.id, l.learner_id, l.start_at, lr.full_name, c.name AS course_name, u.full_name AS instructor_name
       FROM lessons l
       JOIN learners lr ON lr.id = l.learner_id
       LEFT JOIN enrollments e ON e.id = l.enrollment_id
       LEFT JOIN courses c ON c.id = e.course_id
       LEFT JOIN instructors i ON i.id = l.instructor_id
       LEFT JOIN users u ON u.id = i.user_id
       WHERE l.status IN ('scheduled','confirmed')
         AND l.start_at > datetime('now')
         AND l.start_at <= datetime('now', '+24 hours')`
    )
    .all();

  for (const row of upcomingLessons) {
    const r = enqueueNotification({
      templateCode: 'lesson_reminder',
      channel: 'whatsapp',
      learnerId: row.learner_id,
      entityType: 'lesson',
      entityId: row.id,
      payload: { name: row.full_name, course: row.course_name || 'Driving', time: row.start_at, instructor: row.instructor_name || 'Instructor' },
    });
    if (r.inserted) queued += 1;
  }

  // 2. Licence expiry & test-eligible alerts
  const licenceAlerts = db
    .prepare(
      `SELECT a.*, l.full_name
       FROM v_licence_alerts a
       JOIN learners l ON l.id = a.learner_id`
    )
    .all();

  for (const a of licenceAlerts) {
    const templateCode = a.alert === 'eligible_book_test' ? 'test_eligible' : 'll_expiry_warning';
    const r = enqueueNotification({
      templateCode,
      channel: 'whatsapp',
      learnerId: a.learner_id,
      entityType: 'licence_application',
      entityId: a.application_id,
      payload: { name: a.full_name, date: a.alert === 'eligible_book_test' ? a.earliest_test_on : a.ll_expires_on },
    });
    if (r.inserted) queued += 1;
  }

  // 3. Vehicle document & service alerts (to owner)
  const owner = db.prepare("SELECT id FROM users WHERE role = 'owner' ORDER BY id LIMIT 1").get();
  if (owner) {
    const vehicleAlerts = db.prepare('SELECT * FROM v_vehicle_alerts').all();
    for (const v of vehicleAlerts) {
      const r = enqueueNotification({
        templateCode: 'vehicle_doc_expiry',
        channel: 'email',
        userId: owner.id,
        entityType: 'vehicle',
        entityId: v.vehicle_id,
        payload: { fleet_no: v.fleet_no, item: v.item, date: v.due_on },
      });
      if (r.inserted) queued += 1;
    }
  }

  // 4. Payment due reminders
  const outstanding = db.prepare('SELECT * FROM v_learner_outstanding WHERE outstanding_paise > 0').all();
  for (const o of outstanding) {
    const r = enqueueNotification({
      templateCode: 'payment_due',
      channel: 'whatsapp',
      learnerId: o.learner_id,
      entityType: 'learner_outstanding',
      entityId: o.learner_id,
      payload: { name: o.full_name, amount: (o.outstanding_paise / 100).toFixed(2), date: o.oldest_due_on || 'soon' },
    });
    if (r.inserted) queued += 1;
  }

  // 5. Enquiry follow-up reminders (for open enquiries due within 24h)
  const staff = db.prepare("SELECT id FROM users WHERE role IN ('office_staff','owner') ORDER BY id LIMIT 1").get();
  if (staff) {
    const followUps = db
      .prepare(
        `SELECT e.id, e.assigned_to, e.next_follow_up_at, l.full_name, l.phone
         FROM enquiries e
         JOIN learners l ON l.id = e.learner_id
         WHERE e.status NOT IN ('converted','lost')
           AND e.next_follow_up_at IS NOT NULL
           AND e.next_follow_up_at <= datetime('now', '+24 hours')`
      )
      .all();

    for (const f of followUps) {
      const r = enqueueNotification({
        templateCode: 'enquiry_followup',
        channel: 'email',
        userId: f.assigned_to || staff.id,
        entityType: 'enquiry',
        entityId: f.id,
        payload: { name: f.full_name, phone: f.phone, due: f.next_follow_up_at },
      });
      if (r.inserted) queued += 1;
    }
  }

  return { queued, checkedAt: new Date().toISOString() };
}

export function startScheduledJobs() {
  // Run every 15 minutes
  cron.schedule('*/15 * * * *', async () => {
    try {
      runAllReminderJobs();
      await dispatchQueuedNotifications();
    } catch (err) {
      console.error('[jobs] cron error:', err);
    }
  });
}
