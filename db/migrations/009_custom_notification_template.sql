-- Add custom_message templates for manual Owner / Office Staff notifications across all channels
INSERT OR IGNORE INTO notification_templates (code, channel, language, subject, body) VALUES
 ('custom_message', 'in_app',   'en', '{{title}}', '{{message}}'),
 ('custom_message', 'email',    'en', '{{title}}', '{{message}}'),
 ('custom_message', 'whatsapp', 'en', NULL, '*{{title}}*\n{{message}}'),
 ('custom_message', 'sms',      'en', NULL, '{{title}}: {{message}}'),
 ('custom_message', 'push',     'en', '{{title}}', '{{message}}');
