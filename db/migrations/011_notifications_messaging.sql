-- Add sender_id and parent_id columns to notifications for two-way messaging & learner replies.
-- Also ensure notification_templates allows 'in_app' channel on fresh databases (idempotent rebuild),
-- and ensure custom_message and notification_reply templates exist.

PRAGMA foreign_keys = OFF;

CREATE TABLE IF NOT EXISTS notification_templates_new (
  code     TEXT NOT NULL,
  channel  TEXT NOT NULL CHECK (channel IN ('in_app','whatsapp','sms','email','push')),
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en','mr','hi')),
  subject  TEXT,
  body     TEXT NOT NULL,
  PRIMARY KEY (code, channel, language)
);

INSERT OR IGNORE INTO notification_templates_new (code, channel, language, subject, body)
SELECT code, channel, language, subject, body FROM notification_templates;

DROP TABLE notification_templates;
ALTER TABLE notification_templates_new RENAME TO notification_templates;

PRAGMA foreign_keys = ON;

ALTER TABLE notifications ADD COLUMN sender_id INTEGER REFERENCES users(id);
ALTER TABLE notifications ADD COLUMN parent_id INTEGER REFERENCES notifications(id);

CREATE INDEX IF NOT EXISTS ix_notifications_parent
  ON notifications (parent_id)
  WHERE parent_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS ix_notifications_sender
  ON notifications (sender_id)
  WHERE sender_id IS NOT NULL;

INSERT OR IGNORE INTO notification_templates (code, channel, language, subject, body) VALUES
 ('custom_message',     'in_app',   'en', '{{title}}', '{{message}}'),
 ('custom_message',     'email',    'en', '{{title}}', '{{message}}'),
 ('custom_message',     'whatsapp', 'en', NULL, '*{{title}}*\n{{message}}'),
 ('custom_message',     'sms',      'en', NULL, '{{title}}: {{message}}'),
 ('custom_message',     'push',     'en', '{{title}}', '{{message}}'),
 ('notification_reply', 'in_app',   'en', 'Reply: {{title}}', '{{message}}');
