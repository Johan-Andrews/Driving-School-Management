import cron from 'node-cron';
import { getDb } from '../config/db.js';
import { enqueueInAppAndExternal, enqueueNotification } from '../shared/notify.js';
import { formatIST } from '../shared/time.js';
import { dispatchQueuedNotifications } from '../modules/notifications/repo.js';

function getSettingInt(db, key, fallback) {
  const row = db.prepare('SELECT value FROM school_settings WHERE key = ?').get(key);
  const num = Number.parseInt(row?.value, 10);
  return Number.isFinite(num) && num > 0 ? num : fallback;
}

function formatAmountInr(paise) {
  return (Number(paise || 0) / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function tallyResults(results, bucket, skippedRef) {
  for (const r of results) {
    if (r.inserted) bucket.count += 1;
    else if (r.skippedDuplicate) skippedRef.count += 1;
  }
}

export function runAllReminderJobs() {
  const db = getDb();
  const reminderHours = getSettingInt(db, 'reminder_hours_before', 24);
  const byJob = {
    lessons: 0,
    licenceExpiry: 0,
    testEligible: 0,
    vehicleDocs: 0,
    vehicleService: 0,
    payments: 0,
    enquiries: 0,
  };
  const skippedRef = { count: 0 };

  const activeOwners = db
    .prepare("SELECT id FROM users WHERE role = 'owner' AND is_active = 1 ORDER BY id")
    .all();
  const activeOfficeStaff = db
    .prepare("SELECT id FROM users WHERE role = 'office_staff' AND is_active = 1 ORDER BY id")
    .all();

  const record = (key, results) => {
    const arr = Array.isArray(results) ? results : [results];
    const bucket = { count: 0 };
    tallyResults(arr, bucket, skippedRef);
    byJob[key] += bucket.count;
  };

  // 1. Lesson reminders (respects school_settings.reminder_hours_before; time displayed in IST)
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
         AND l.start_at <= datetime('now', '+' || ? || ' hours')`
    )
    .all(reminderHours);

  for (const row of upcomingLessons) {
    record(
      'lessons',
      enqueueInAppAndExternal({
        templateCode: 'lesson_reminder',
        externalChannel: 'whatsapp',
        learnerId: row.learner_id,
        entityType: 'lesson',
        entityId: row.id,
        actionUrl: '/scheduling/book',
        payload: {
          name: row.full_name,
          course: row.course_name || 'Driving',
          time: formatIST(row.start_at),
          instructor: row.instructor_name || 'Instructor',
        },
      })
    );
  }

  // 2 & 3. Licence expiry warnings (learner) and RTO test eligibility (learner + office staff)
  const licenceAlerts = db
    .prepare(
      `SELECT a.*, l.full_name
       FROM v_licence_alerts a
       JOIN learners l ON l.id = a.learner_id`
    )
    .all();

  for (const a of licenceAlerts) {
    if (a.alert === 'eligible_book_test') {
      const payload = { name: a.full_name, status: a.alert, date: a.earliest_test_on };
      record(
        'testEligible',
        enqueueInAppAndExternal({
          templateCode: 'test_eligible',
          externalChannel: 'whatsapp',
          learnerId: a.learner_id,
          entityType: 'licence_application',
          entityId: a.application_id,
          actionUrl: '/portal',
          payload,
        })
      );
      for (const staff of activeOfficeStaff) {
        record(
          'testEligible',
          enqueueNotification({
            templateCode: 'test_eligible',
            channel: 'in_app',
            userId: staff.id,
            entityType: 'licence_application:staff',
            entityId: a.application_id,
            actionUrl: '/licence',
            payload,
          })
        );
      }
    } else {
      const payload = { name: a.full_name, status: a.alert, date: a.ll_expires_on };
      record(
        'licenceExpiry',
        enqueueInAppAndExternal({
          templateCode: 'll_expiry_warning',
          externalChannel: 'whatsapp',
          learnerId: a.learner_id,
          entityType: 'licence_application',
          entityId: a.application_id,
          actionUrl: '/portal',
          payload,
        })
      );
    }
  }

  // 4 & 5. Vehicle document expiry AND vehicle service reminders (owner: in_app + email)
  if (activeOwners.length > 0) {
    const primaryOwner = activeOwners[0];
    const vehicleAlerts = db.prepare('SELECT * FROM v_vehicle_alerts').all();
    for (const v of vehicleAlerts) {
      const isService = v.item === 'service';
      const templateCode = isService ? 'vehicle_service_due' : 'vehicle_doc_expiry';
      const key = isService ? 'vehicleService' : 'vehicleDocs';
      record(
        key,
        enqueueInAppAndExternal({
          templateCode,
          externalChannel: 'email',
          userId: primaryOwner.id,
          entityType: `vehicle:${v.item}`,
          entityId: v.vehicle_id,
          actionUrl: '/fleet',
          payload: { fleet_no: v.fleet_no, item: v.item, date: v.due_on },
        })
      );
    }
  }

  // 6. Payment due reminders (learner: in_app + whatsapp; office staff: in_app)
  const outstanding = db.prepare('SELECT * FROM v_learner_outstanding WHERE outstanding_paise > 0').all();
  for (const o of outstanding) {
    const payload = {
      name: o.full_name,
      amount: formatAmountInr(o.outstanding_paise),
      date: o.oldest_due_on || 'soon',
    };
    record(
      'payments',
      enqueueInAppAndExternal({
        templateCode: 'payment_due',
        externalChannel: 'whatsapp',
        learnerId: o.learner_id,
        entityType: 'learner_outstanding',
        entityId: o.learner_id,
        actionUrl: '/portal',
        payload,
      })
    );
    for (const staff of activeOfficeStaff) {
      record(
        'payments',
        enqueueNotification({
          templateCode: 'payment_due',
          channel: 'in_app',
          userId: staff.id,
          entityType: 'learner_outstanding:staff',
          entityId: o.learner_id,
          actionUrl: '/billing',
          payload,
        })
      );
    }
  }

  // 7. Enquiry follow-up reminders (assigned staff or active office staff / owner fallback)
  const fallbackStaff = activeOfficeStaff[0] || activeOwners[0];
  if (fallbackStaff) {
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
      record(
        'enquiries',
        enqueueInAppAndExternal({
          templateCode: 'enquiry_followup',
          externalChannel: 'email',
          userId: f.assigned_to || fallbackStaff.id,
          entityType: 'enquiry',
          entityId: f.id,
          actionUrl: '/enquiries',
          payload: {
            name: f.full_name,
            phone: f.phone || 'N/A',
            due: formatIST(f.next_follow_up_at),
          },
        })
      );
    }
  }

  const queued = Object.values(byJob).reduce((sum, n) => sum + n, 0);
  return {
    queued,
    skippedDuplicates: skippedRef.count,
    byJob,
    reminderHours,
    checkedAt: new Date().toISOString(),
  };
}

let jobRunning = false;

export function startScheduledJobs() {
  // Run every 15 minutes; guard prevents overlapping runs
  cron.schedule('*/15 * * * *', async () => {
    if (jobRunning) return;
    jobRunning = true;
    try {
      runAllReminderJobs();
      await dispatchQueuedNotifications();
    } catch (err) {
      console.error('[jobs] cron error:', err);
    } finally {
      jobRunning = false;
    }
  });
}
