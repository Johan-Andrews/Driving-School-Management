-- Development sample data for FirstGear (Pune Driving School)
-- Password for all demo users: "FirstGear@123"
INSERT INTO users (id, role, full_name, email, phone, password_hash, is_active) VALUES
 (1, 'owner',        'Rajesh Kulkarni',  'owner@firstgear.in',       '9822000001', '$2b$10$wX5yX7V6oQzJ9X5yX7V6oO5z5Q5yX7V6oQzJ9X5yX7V6oQzJ9X5yX', 1),
 (2, 'office_staff', 'Sneha Joshi',      'office@firstgear.in',      '9822000002', '$2b$10$wX5yX7V6oQzJ9X5yX7V6oO5z5Q5yX7V6oQzJ9X5yX7V6oQzJ9X5yX', 1),
 (3, 'instructor',   'Anjali Deshmukh',  'anjali@firstgear.in',      '9822000003', '$2b$10$wX5yX7V6oQzJ9X5yX7V6oO5z5Q5yX7V6oQzJ9X5yX7V6oQzJ9X5yX', 1),
 (4, 'instructor',   'Vikram Patil',     'vikram@firstgear.in',      '9822000004', '$2b$10$wX5yX7V6oQzJ9X5yX7V6oO5z5Q5yX7V6oQzJ9X5yX7V6oQzJ9X5yX', 1),
 (5, 'learner',      'Aarav Sharma',     'aarav@example.com',        '9822000005', '$2b$10$wX5yX7V6oQzJ9X5yX7V6oO5z5Q5yX7V6oQzJ9X5yX7V6oQzJ9X5yX', 1),
 (6, 'learner',      'Priya Nair',       'priya@example.com',        '9822000006', '$2b$10$wX5yX7V6oQzJ9X5yX7V6oO5z5Q5yX7V6oQzJ9X5yX7V6oQzJ9X5yX', 1),
 (7, 'guardian',     'Suresh Sharma',    'suresh.parent@example.com','9822000007', '$2b$10$wX5yX7V6oQzJ9X5yX7V6oO5z5Q5yX7V6oQzJ9X5yX7V6oQzJ9X5yX', 1);

INSERT INTO instructors (id, user_id, employee_code, gender, licence_number, licence_expires_on, is_active) VALUES
 (1, 3, 'INST-01', 'female', 'MH12-2018-0045123', '2029-05-15', 1),
 (2, 4, 'INST-02', 'male',   'MH12-2016-0098765', '2028-11-20', 1);

INSERT INTO instructor_vehicle_types (instructor_id, vehicle_type) VALUES
 (1, 'car'), (1, 'scooter'), (2, 'car');

-- Weekday 1..7 shifts (IST 06:00-19:00)
INSERT INTO instructor_shifts (instructor_id, weekday, start_time, end_time) VALUES
 (1, 1, '06:00:00', '14:00:00'), (1, 2, '06:00:00', '14:00:00'), (1, 3, '06:00:00', '14:00:00'),
 (1, 4, '06:00:00', '14:00:00'), (1, 5, '06:00:00', '14:00:00'), (1, 6, '06:00:00', '14:00:00'), (1, 7, '06:00:00', '14:00:00'),
 (2, 1, '06:00:00', '19:00:00'), (2, 2, '06:00:00', '19:00:00'), (2, 3, '06:00:00', '19:00:00'),
 (2, 4, '06:00:00', '19:00:00'), (2, 5, '06:00:00', '19:00:00'), (2, 6, '06:00:00', '19:00:00'), (2, 7, '06:00:00', '19:00:00');

INSERT INTO vehicles (id, fleet_no, registration_no, vehicle_type, make, model, transmission, is_dual_control, status) VALUES
 (1, 'Car 1',     'MH12AB1001', 'car',     'Maruti',  'Swift',     'manual',    1, 'available'),
 (2, 'Car 7',     'MH12AB1007', 'car',     'Hyundai', 'i20',       'manual',    1, 'available'),
 (3, 'Scooter 1', 'MH12SC2001', 'scooter', 'Honda',   'Activa 6G', 'automatic', 0, 'available');

INSERT INTO vehicle_documents (vehicle_id, doc_type, doc_number, issued_on, expires_on, cost_paise) VALUES
 (1, 'insurance', 'INS-CAR1-2026', '2026-01-15', '2027-01-14', 1450000),
 (2, 'insurance', 'INS-CAR7-2026', '2026-01-01', '2026-12-30', 1520000),
 (3, 'insurance', 'INS-SC1-2026',  '2026-02-01', '2027-01-31', 420000);

INSERT INTO learners (id, user_id, full_name, phone, email, status, prefers_female_instructor, area, address_line) VALUES
 (1, 5, 'Aarav Sharma', '9822000005', 'aarav@example.com', 'active', 0, 'Kothrud', 'Kothrud, Pune'),
 (2, 6, 'Priya Nair',   '9822000006', 'priya@example.com', 'active', 1, 'Baner',   'Baner, Pune');

INSERT INTO guardians (id, user_id, full_name, phone, email) VALUES
 (1, 7, 'Suresh Sharma', '9822000007', 'suresh.parent@example.com');

INSERT INTO learner_guardians (learner_id, guardian_id, relationship, is_payer) VALUES
 (1, 1, 'Father', 1);

INSERT INTO enquiries (id, learner_id, source, status, interested_course, next_follow_up_at) VALUES
 (1, 1, 'whatsapp', 'converted', 3, datetime('now', '+2 days')),
 (2, 2, 'website',  'converted', 2, datetime('now', '+1 days'));

INSERT INTO enrollments (id, learner_id, course_id, status, fee_agreed_paise, extra_lesson_price_paise, lessons_included, enrolled_on, pickup_required, pickup_address) VALUES
 (1, 1, 3, 'active', 1050000, 45000, 20, date('now', '-20 days'), 1, 'Kothrud, Pune'),
 (2, 2, 2, 'active',  750000, 45000, 20, date('now', '-10 days'), 1, 'Baner, Pune');

INSERT INTO licence_applications (id, learner_id, enrollment_id, stage, rto_office, ll_number, ll_issued_on) VALUES
 (1, 1, 1, 'll_issued', 'Pune RTO', 'MH12LL2026001122', date('now', '-35 days')),
 (2, 2, 2, 'll_applied','Pune RTO', NULL, NULL);

-- Lessons on valid 15-minute UTC grid (03:30 UTC = 09:00 IST, 04:30 UTC = 10:00 IST)
INSERT INTO lessons (id, enrollment_id, learner_id, instructor_id, vehicle_id, kind, status, start_at, end_at, pickup_address) VALUES
 (1, 1, 1, 2, 1, 'driving', 'completed', datetime('now', '-5 days', 'start of day', '+3 hours', '+30 minutes'), datetime('now', '-5 days', 'start of day', '+4 hours', '+15 minutes'), 'Kothrud, Pune'),
 (2, 1, 1, 2, 1, 'driving', 'completed', datetime('now', '-3 days', 'start of day', '+3 hours', '+30 minutes'), datetime('now', '-3 days', 'start of day', '+4 hours', '+15 minutes'), 'Kothrud, Pune'),
 (3, 1, 1, 2, 1, 'driving', 'scheduled', datetime('now', '+1 days', 'start of day', '+3 hours', '+30 minutes'), datetime('now', '+1 days', 'start of day', '+4 hours', '+15 minutes'), 'Kothrud, Pune'),
 (4, 2, 2, 1, 2, 'driving', 'completed', datetime('now', '-2 days', 'start of day', '+4 hours', '+30 minutes'), datetime('now', '-2 days', 'start of day', '+5 hours', '+15 minutes'), 'Baner, Pune');

INSERT INTO lesson_notes (lesson_id, instructor_id, summary, overall_rating, homework, private_note) VALUES
 (1, 2, 'Good clutch control and smooth gear shifts in light traffic.', 4, 'Practice mirror checks before lane changes.', 'Ready for hill start next week.'),
 (4, 1, 'Confident steering and smooth braking.', 4, 'Practice parallel parking cones.', 'Needs more confidence at roundabouts.');

INSERT INTO lesson_skill_scores (lesson_id, skill_id, rating, comment) VALUES
 (1, 1, 4, 'Smooth clutch release'),
 (1, 2, 4, 'Steady steering'),
 (1, 3, 3, 'Slight hesitation on 3rd gear'),
 (4, 2, 4, 'Good lane positioning');

INSERT INTO invoices (id, invoice_no, learner_id, enrollment_id, issued_on, due_on, status, bill_to_name, taxable_total_paise, gst_total_paise, total_paise) VALUES
 (1, 'FG/2026-27/00001', 1, 1, date('now', '-20 days'), date('now', '+5 days'), 'partially_paid', 'Aarav Sharma', 889831, 160169, 1050000),
 (2, 'FG/2026-27/00002', 2, 2, date('now', '-10 days'), date('now', '+10 days'), 'paid', 'Priya Nair', 635593, 114407, 750000);

INSERT INTO invoice_items (invoice_id, item_type, description, course_id, quantity, unit_price_paise, is_government_fee, sac_code, gst_rate_pct, taxable_paise, cgst_paise, sgst_paise, line_total_paise) VALUES
 (1, 'course_fee', 'Car + Licence Package', 3, 1, 889831, 0, '999293', 18, 889831, 80085, 80084, 1050000),
 (2, 'course_fee', 'Car Learner Package',   2, 1, 635593, 0, '999293', 18, 635593, 57204, 57203,  750000);

INSERT INTO payments (receipt_no, invoice_id, learner_id, amount_paise, method, status, received_at) VALUES
 ('RCPT/2026-27/00001', 1, 1, 525000, 'upi',  'completed', datetime('now', '-20 days')),
 ('RCPT/2026-27/00002', 2, 2, 750000, 'card', 'completed', datetime('now', '-10 days'));

-- Sample Theory Questions (English, Marathi, Hindi)
INSERT INTO questions (id, category, vehicle_type, language, body, explanation) VALUES
 (1,  'road_signs', NULL, 'en', 'What does a red octagonal sign indicate?', 'A red octagonal sign always means STOP completely before the stop line.'),
 (2,  'road_signs', NULL, 'en', 'What does a triangular sign with a red border indicate?', 'Warning / cautionary sign alerting drivers to hazards ahead.'),
 (3,  'rules',      NULL, 'en', 'What is the minimum age to apply for a gearless two-wheeler (up to 50cc) learner licence?', '16 years with parental consent; 18 years for geared/car.'),
 (4,  'rules',      NULL, 'en', 'How long is a Learner''s Licence valid in India?', 'A Learner''s Licence is valid for 6 months from the date of issue.'),
 (5,  'rules',      NULL, 'en', 'After receiving a Learner''s Licence, how many days must you wait before taking the permanent DL test?', 'Minimum 30 days waiting period is mandatory.'),
 (6,  'safety',     'car','en', 'When overtaking another vehicle, from which side should you overtake?', 'Always overtake from the right side of the vehicle ahead.'),
 (7,  'safety',     NULL, 'en', 'What is the legal blood alcohol limit for driving in India (Section 185 MV Act)?', '30 mg of alcohol per 100 ml of blood (0.03%).'),
 (8,  'road_signs', NULL, 'en', 'A circular sign with a blue background and a white left arrow means:', 'Compulsory turn left.'),
 (9,  'rules',      NULL, 'mr', 'लाल अष्टकोनी (Octagonal) चिन्ह काय दर्शवते?', 'पूर्ण थांबा (STOP).'),
 (10, 'rules',      NULL, 'hi', 'लर्नर लाइसेंस (Learner Licence) कितने समय के लिए वैध होता है?', 'जारी होने की तारीख से 6 महीने तक वैध होता है।');

INSERT INTO question_options (question_id, body, is_correct) VALUES
 (1, 'Stop completely', 1), (1, 'Slow down only', 0), (1, 'No entry', 0), (1, 'One way', 0),
 (2, 'Cautionary / Warning', 1), (2, 'Mandatory', 0), (2, 'Informatory', 0), (2, 'Parking allowed', 0),
 (3, '16 years (with parent consent)', 1), (3, '14 years', 0), (3, '21 years', 0), (3, '15 years', 0),
 (4, '6 months', 1), (4, '1 year', 0), (4, '3 months', 0), (4, '5 years', 0),
 (5, '30 days', 1), (5, '7 days', 0), (5, '15 days', 0), (5, '90 days', 0),
 (6, 'Right side', 1), (6, 'Left side', 0), (6, 'Either side', 0), (6, 'Shoulder lane', 0),
 (7, '30 mg per 100 ml', 1), (7, '80 mg per 100 ml', 0), (7, '100 mg per 100 ml', 0), (7, '50 mg per 100 ml', 0),
 (8, 'Compulsory turn left', 1), (8, 'Left turn prohibited', 0), (8, 'Sharp curve ahead', 0), (8, 'Parking on left', 0),
 (9, 'थांबा (STOP)', 1), (9, 'प्रवेश बंद', 0), (9, 'वेग मर्यादा', 0), (9, 'पुढे शाळा आहे', 0),
 (10,'6 महीने', 1), (10,'1 साल', 0), (10,'3 महीने', 0), (10,'2 साल', 0);

INSERT INTO practice_test_attempts (learner_id, started_at, submitted_at, total_questions, correct_count, score_pct, language) VALUES
 (1, datetime('now', '-12 days'), datetime('now', '-12 days', '+8 minutes'), 5, 4, 80.0, 'en'),
 (1, datetime('now', '-8 days'),  datetime('now', '-8 days', '+7 minutes'),  5, 5, 100.0, 'en'),
 (1, datetime('now', '-4 days'),  datetime('now', '-4 days', '+6 minutes'),  5, 4, 80.0, 'en');

INSERT INTO reviews (learner_id, enrollment_id, requested_at, submitted_at, rating, comment, is_public) VALUES
 (1, 1, datetime('now', '-2 days'), datetime('now', '-1 days'), 5, 'Very patient instructors and clean dual-control cars!', 1);
