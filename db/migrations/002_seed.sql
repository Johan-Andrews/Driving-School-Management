-- Reference data for FirstGear (SQLite v2: booleans 0/1, money in paise)

INSERT INTO school_settings (key, value, description) VALUES
 ('cancel_window_hours',       '3',    'Cancelling less than this many hours before a lesson still counts it'),
 ('ll_min_wait_days',          '30',   'Days to wait after learner licence before driving test'),
 ('ll_validity_months',        '6',    'Learner licence validity'),
 ('day_start',                 '06:00','First lesson may start'),
 ('day_end',                   '20:00','Last lesson must end'),
 ('car_lesson_minutes',        '45',   'Default car lesson duration in minutes'),
 ('scooter_lesson_minutes',    '30',   'Default scooter lesson duration in minutes'),
 ('reminder_hours_before',     '24',   'Lesson reminder lead time'),
 ('ready_threshold_pct',       '80',   'Avg practice-test score to be marked test-ready'),
 ('alert_days_before_expiry',  '30',   'Licence / vehicle paper alert window'),
 ('school_state',              'Maharashtra', 'For CGST+SGST vs IGST'),
 ('school_gstin',              'TO_BE_FILLED', '');

INSERT INTO courses
 (code, name, vehicle_type, pricing, price_paise, lessons_included, lesson_minutes, extra_lesson_price_paise,
  includes_pickup, includes_theory, simulator_sessions, includes_licence_help, includes_rto_booking, includes_test_day_car) VALUES
 ('2W',      'Two-Wheeler',  'scooter','package',    350000, 10, 30,  25000, 0, 1, 0, 0, 0, 0),
 ('CAR',     'Car Learner',  'car',    'package',    750000, 20, 45,  45000, 1, 1, 4, 0, 0, 0),
 ('CAR_LIC', 'Car + Licence','car',    'package',   1050000, 20, 45,  45000, 1, 1, 4, 1, 1, 1),
 ('REFRESH', 'Refresher',    'car',    'per_lesson',  70000, NULL, 60, NULL, 0, 0, 0, 0, 0, 0);

INSERT INTO skills (code, name, category, vehicle_type, sort_order) VALUES
 ('CAR_CLUTCH',   'Clutch control',          'basics',   'car', 10),
 ('CAR_STEER',    'Steering',                'basics',   'car', 20),
 ('CAR_GEARS',    'Gear changing',           'basics',   'car', 30),
 ('CAR_MIRRORS',  'Mirrors & observation',   'safety',   'car', 40),
 ('CAR_JUNCTION', 'Junctions & roundabouts', 'traffic',  'car', 50),
 ('CAR_LANE',     'Lane discipline',         'traffic',  'car', 60),
 ('CAR_REVERSE',  'Reverse parking',         'manoeuvre','car', 70),
 ('CAR_PARALLEL', 'Parallel parking',        'manoeuvre','car', 80),
 ('CAR_HILL',     'Hill start',              'manoeuvre','car', 90),
 ('CAR_BRAKE',    'Emergency braking',       'safety',   'car', 100),
 ('CAR_NIGHT',    'Night driving',           'advanced', 'car', 110),
 ('SC_BALANCE',   'Balance & slow riding',   'basics',   'scooter', 10),
 ('SC_BRAKE',     'Braking',                 'safety',   'scooter', 20),
 ('SC_TURN',      'Turning & U-turn',        'manoeuvre','scooter', 30),
 ('SC_EIGHT',     'Figure-of-8',             'manoeuvre','scooter', 40),
 ('SC_TRAFFIC',   'Traffic sense',           'traffic',  'scooter', 50);

INSERT INTO notification_templates (code, channel, language, subject, body) VALUES
 ('lesson_reminder',     'whatsapp', 'en', NULL, 'Hi {{name}}, reminder: your {{course}} lesson is tomorrow at {{time}} with {{instructor}}.'),
 ('lesson_moved',        'whatsapp', 'en', NULL, 'Hi {{name}}, your lesson on {{old_time}} has moved to {{new_time}} ({{reason}}). Reply to change.'),
 ('ll_expiry_warning',   'whatsapp', 'en', NULL, 'Hi {{name}}, your learner licence expires on {{date}}. Please book your driving test soon.'),
 ('test_eligible',       'whatsapp', 'en', NULL, 'Hi {{name}}, you can now book your RTO driving test (from {{date}}).'),
 ('payment_due',         'whatsapp', 'en', NULL, 'Hi {{name}}, balance of Rs {{amount}} is due on {{date}}.'),
 ('review_request',      'whatsapp', 'en', NULL, 'Congratulations {{name}} on passing! Would you leave us a review? {{link}}'),
 ('vehicle_doc_expiry',  'email',    'en', 'Vehicle Document Expiry Alert', '{{fleet_no}}: {{item}} expires on {{date}}.'),
 ('vehicle_breakdown',   'whatsapp', 'en', NULL, 'ALERT: {{fleet_no}} reported {{kind}}. {{count}} lessons need reassigning.');
