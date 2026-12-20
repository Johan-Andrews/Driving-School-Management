-- Add missing enquiry_followup email template used by server/src/jobs/index.js
INSERT OR IGNORE INTO notification_templates (code, channel, language, subject, body) VALUES
 ('enquiry_followup', 'email', 'en', 'Enquiry Follow-up Reminder', 'Follow-up due for enquiry from {{name}} ({{phone}}) at {{due}}. Please contact the prospect.');
