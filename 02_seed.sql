-- Reference data for FirstGear (safe defaults; edit in admin UI later)

INSERT INTO school_settings (key, value, description) VALUES
 ('cancel_window_hours',       '3',   'Cancelling less than this many hours before a lesson still counts it'),
 ('ll_min_wait_days',          '30',  'Days to wait after learner licence before driving test'),
 ('ll_validity_months',        '6',   'Learner licence validity'),
 ('day_start',                 '06:00','First lesson may start'),
 ('day_end',                   '20:00','Last lesson must end'),
 ('car_lesson_minutes',        '45',  ''),
 ('scooter_lesson_minutes',    '30',  ''),
 ('reminder_hours_before',     '24',  'Lesson reminder lead time'),
 ('ready_threshold_pct',       '80',  'Avg practice-test score to be marked test-ready'),
 ('alert_days_before_expiry',  '30',  'Licence / vehicle paper alert window'),
 ('school_state',              'Maharashtra', 'For CGST+SGST vs IGST'),
 ('school_gstin',              'TO_BE_FILLED', '');

INSERT INTO courses
 (code, name, vehicle_type, pricing, price, lessons_included, lesson_minutes, extra_lesson_price,
  includes_pickup, includes_theory, simulator_sessions, includes_licence_help, includes_rto_booking, includes_test_day_car) VALUES
 ('2W',      'Two-Wheeler',  'scooter','package',    3500, 10, 30,  250, false, true,  0, false, false, false),
 ('CAR',     'Car Learner',  'car',    'package',    7500, 20, 45,  450, true,  true,  4, false, false, false),
 ('CAR_LIC', 'Car + Licence','car',    'package',   10500, 20, 45,  450, true,  true,  4, true,  true,  true),
 ('REFRESH', 'Refresher',    'car',    'per_lesson',  700, NULL, 60, NULL, false, false, 0, false, false, false);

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

INSERT INTO notification_templates (code, channel, body) VALUES
 ('lesson_reminder',     'whatsapp', 'Hi {{name}}, reminder: your {{course}} lesson is tomorrow at {{time}} with {{instructor}}.'),
 ('lesson_moved',        'whatsapp', 'Hi {{name}}, your lesson on {{old_time}} has moved to {{new_time}} ({{reason}}). Reply to change.'),
 ('ll_expiry_warning',   'whatsapp', 'Hi {{name}}, your learner licence expires on {{date}}. Please book your driving test soon.'),
 ('test_eligible',       'whatsapp', 'Hi {{name}}, you can now book your RTO driving test (from {{date}}).'),
 ('payment_due',         'whatsapp', 'Hi {{name}}, balance of Rs {{amount}} is due on {{date}}.'),
 ('review_request',      'whatsapp', 'Congratulations {{name}} on passing! Would you leave us a review? {{link}}'),
 ('vehicle_doc_expiry',  'email',    '{{fleet_no}}: {{item}} expires on {{date}}.'),
 ('vehicle_breakdown',   'whatsapp', 'ALERT: {{fleet_no}} reported {{kind}}. {{count}} lessons need reassigning.');
