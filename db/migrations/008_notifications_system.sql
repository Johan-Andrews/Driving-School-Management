-- Complete notification system enhancements (Member D owned tables only)
-- Rebuilds notifications table to allow 'in_app' channel and adds delivery/read/retry tracking.
-- Preserves all existing rows and indexes.

PRAGMA foreign_keys = OFF;

CREATE TABLE notifications_new (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id             INTEGER REFERENCES users(id),
  learner_id          INTEGER REFERENCES learners(id),
  channel             TEXT NOT NULL CHECK (channel IN ('in_app','whatsapp','sms','email','push')),
  template_code       TEXT NOT NULL,
  payload             TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(payload)),
  entity_type         TEXT,
  entity_id           INTEGER,
  action_url          TEXT,
  scheduled_for       TEXT NOT NULL DEFAULT (datetime('now')),
  sent_at             TEXT,
  delivered_at        TEXT,
  read_at             TEXT,
  provider_message_id TEXT,
  attempts            INTEGER NOT NULL DEFAULT 0,
  max_attempts        INTEGER NOT NULL DEFAULT 3,
  next_retry_at       TEXT,
  status              TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','sent','delivered','failed','cancelled')),
  error               TEXT,
  created_at          TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT INTO notifications_new
  (id, user_id, learner_id, channel, template_code, payload, entity_type, entity_id,
   scheduled_for, sent_at, status, error, created_at)
SELECT
  id, user_id, learner_id, channel, template_code, payload, entity_type, entity_id,
  scheduled_for, sent_at, status, error, created_at
FROM notifications;

DROP TABLE notifications;
ALTER TABLE notifications_new RENAME TO notifications;

CREATE INDEX ix_notifications_queue
  ON notifications (scheduled_for, next_retry_at)
  WHERE status = 'queued';

CREATE INDEX ix_notifications_inbox
  ON notifications (user_id, read_at, created_at)
  WHERE channel = 'in_app';

CREATE UNIQUE INDEX ix_notifications_provider_msg
  ON notifications (provider_message_id)
  WHERE provider_message_id IS NOT NULL;

CREATE UNIQUE INDEX uq_notification_once
  ON notifications (template_code, channel, entity_type, entity_id, COALESCE(user_id, 0), COALESCE(learner_id, 0))
  WHERE entity_id IS NOT NULL AND status <> 'cancelled';

PRAGMA foreign_keys = ON;

-- Seed complete event templates (keeps all existing templates untouched)
INSERT OR IGNORE INTO notification_templates (code, channel, language, subject, body) VALUES
 ('lesson_booked',       'in_app',   'en', 'Lesson Booked', 'Hi {{name}}, your {{course}} lesson is confirmed for {{time}} with {{instructor}}.'),
 ('lesson_booked',       'whatsapp', 'en', NULL, 'Hi {{name}}, your {{course}} lesson is confirmed for {{time}} with {{instructor}}.'),
 ('lesson_cancelled',    'in_app',   'en', 'Lesson Cancelled', 'Hi {{name}}, your lesson on {{time}} has been cancelled ({{reason}}).'),
 ('lesson_cancelled',    'whatsapp', 'en', NULL, 'Hi {{name}}, your lesson on {{time}} has been cancelled ({{reason}}).'),
 ('lesson_reminder',     'in_app',   'en', 'Lesson Reminder', 'Hi {{name}}, reminder: your {{course}} lesson is scheduled for {{time}} with {{instructor}}.'),
 ('lesson_moved',        'in_app',   'en', 'Lesson Rescheduled', 'Hi {{name}}, your lesson on {{old_time}} moved to {{new_time}} ({{reason}}).'),
 ('ll_expiry_warning',   'in_app',   'en', 'Learner Licence Expiry', 'Hi {{name}}, your learner licence expires on {{date}}. Please book your driving test soon.'),
 ('test_eligible',       'in_app',   'en', 'RTO Test Eligible', 'Hi {{name}}, eligible to book the RTO driving test from {{date}}.'),
 ('payment_due',         'in_app',   'en', 'Payment Due Reminder', 'Hi {{name}}, balance of Rs {{amount}} is due on {{date}}.'),
 ('payment_confirmed',   'in_app',   'en', 'Payment Received', 'Hi {{name}}, we received your payment of Rs {{amount}}. Receipt: {{receipt}}.'),
 ('payment_confirmed',   'whatsapp', 'en', NULL, 'Hi {{name}}, thank you! We received Rs {{amount}}. Receipt: {{receipt}}.'),
 ('review_request',      'in_app',   'en', 'Share Your Review', 'Congratulations {{name}} on passing! Please leave us a quick review.'),
 ('vehicle_doc_expiry',  'in_app',   'en', 'Vehicle Document Alert', '{{fleet_no}}: {{item}} expires on {{date}}.'),
 ('vehicle_service_due', 'in_app',   'en', 'Vehicle Service Due', '{{fleet_no}}: scheduled service is due on {{date}}.'),
 ('vehicle_service_due', 'email',    'en', 'Vehicle Service Due Alert', '{{fleet_no}}: scheduled service is due on {{date}}.'),
 ('vehicle_breakdown',   'in_app',   'en', 'Vehicle Breakdown Alert', 'ALERT: {{fleet_no}} reported {{kind}}. {{count}} lesson(s) affected.'),
 ('instructor_absence',  'in_app',   'en', 'Instructor Absence', '{{instructor}} is marked unavailable on {{date}} ({{reason}}). {{count}} lesson(s) affected.'),
 ('enquiry_followup',    'in_app',   'en', 'Enquiry Follow-up Due', 'Follow-up due for {{name}} ({{phone}}) at {{due}}.');
