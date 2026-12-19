-- =====================================================================
-- FirstGear Driving School Management System : SQLite schema (v2)
-- Schema only. No data. Requires SQLite 3.35+ (bundled with better-sqlite3).
--
-- CONVENTIONS (every module must follow these)
--   * Every connection MUST run:  PRAGMA foreign_keys = ON;  (db.js does this)
--   * Date-times: TEXT in UTC, canonical form 'YYYY-MM-DD HH:MM:SS'.
--     (CHECKs reject any other form, so string comparison == time comparison.)
--     Dates: TEXT 'YYYY-MM-DD'. Times of day: TEXT 'HH:MM:SS'.
--     India Standard Time = UTC + 330 minutes (no daylight saving).
--   * Money: INTEGER paise (Rs 450 = 45000). Never REAL. Columns end in _paise.
--   * Booleans: INTEGER 0/1. Enums: TEXT with CHECK ... IN (...).
--   * updated_at is set by the application on UPDATE.
--   * Gap-free numbers (invoice, receipt) are made in the app inside a transaction:
--       INSERT INTO document_counters(name, fiscal_year, last_value) VALUES (?, ?, 1)
--       ON CONFLICT(name, fiscal_year) DO UPDATE SET last_value = last_value + 1
--       RETURNING last_value;
--     Fiscal year runs April-March, e.g. '2026-27'. Format: FG/2026-27/00001.
--   * Business-rule settings live in school_settings. When a key is missing the
--     triggers/views fall back to the defaults written in them (30 days, 6 months,
--     30-day alert window, 80% readiness), so an empty database still works.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. SETTINGS AND COUNTERS
-- ---------------------------------------------------------------------
CREATE TABLE school_settings (
  key         TEXT PRIMARY KEY,
  value       TEXT NOT NULL,
  description TEXT
);

CREATE TABLE document_counters (
  name        TEXT NOT NULL,
  fiscal_year TEXT NOT NULL,
  last_value  INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (name, fiscal_year)
);

-- ---------------------------------------------------------------------
-- 2. USERS AND PEOPLE
-- ---------------------------------------------------------------------
CREATE TABLE users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  role          TEXT NOT NULL CHECK (role IN ('owner','office_staff','instructor','learner','guardian')),
  full_name     TEXT NOT NULL,
  email         TEXT COLLATE NOCASE UNIQUE,
  phone         TEXT UNIQUE,
  password_hash TEXT,
  is_active     INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  last_login_at TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (email IS NOT NULL OR phone IS NOT NULL)
);

CREATE TABLE learners (
  id                        INTEGER PRIMARY KEY AUTOINCREMENT,
  learner_code              TEXT UNIQUE,                    -- auto-filled by trigger: FG-2026-00001
  user_id                   INTEGER UNIQUE REFERENCES users(id),
  status                    TEXT NOT NULL DEFAULT 'prospect' CHECK (status IN ('prospect','active','alumni','inactive')),
  full_name                 TEXT NOT NULL,
  date_of_birth             TEXT,
  gender                    TEXT CHECK (gender IN ('female','male','other')),
  phone                     TEXT,
  whatsapp_phone            TEXT,
  email                     TEXT COLLATE NOCASE,
  occupation                TEXT,
  address_line              TEXT,
  area                      TEXT,
  city                      TEXT DEFAULT 'Pune',
  pincode                   TEXT,
  pickup_address            TEXT,
  pickup_lat                REAL,
  pickup_lng                REAL,
  wants_vehicle             TEXT CHECK (wants_vehicle IN ('scooter','car')),
  has_learner_licence       INTEGER NOT NULL DEFAULT 0 CHECK (has_learner_licence IN (0,1)),
  prefers_female_instructor INTEGER NOT NULL DEFAULT 0 CHECK (prefers_female_instructor IN (0,1)),
  preferred_slot_note       TEXT,
  emergency_contact_name    TEXT,
  emergency_contact_phone   TEXT,
  notes                     TEXT,
  created_at                TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at                TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX uq_learners_phone ON learners (phone) WHERE phone IS NOT NULL;  -- dedupes walk-in / call / WhatsApp
CREATE INDEX ix_learners_name   ON learners (full_name COLLATE NOCASE);
CREATE INDEX ix_learners_status ON learners (status);

CREATE TRIGGER learners_code_ai AFTER INSERT ON learners WHEN NEW.learner_code IS NULL
BEGIN
  UPDATE learners SET learner_code = 'FG-' || strftime('%Y','now') || '-' || printf('%05d', NEW.id) WHERE id = NEW.id;
END;

CREATE TABLE guardians (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER UNIQUE REFERENCES users(id),
  full_name  TEXT NOT NULL,
  phone      TEXT,
  email      TEXT COLLATE NOCASE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE learner_guardians (
  learner_id        INTEGER NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
  guardian_id       INTEGER NOT NULL REFERENCES guardians(id) ON DELETE CASCADE,
  relationship      TEXT,
  is_payer          INTEGER NOT NULL DEFAULT 1 CHECK (is_payer IN (0,1)),
  can_view_progress INTEGER NOT NULL DEFAULT 1 CHECK (can_view_progress IN (0,1)),
  PRIMARY KEY (learner_id, guardian_id)
);

CREATE TABLE learner_documents (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  learner_id  INTEGER NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
  doc_type    TEXT NOT NULL CHECK (doc_type IN ('id_proof','address_proof','age_proof','photo','signature','medical_form','ll_copy','dl_copy','other')),
  doc_number  TEXT,
  file_url    TEXT NOT NULL,
  verified_by INTEGER REFERENCES users(id),
  verified_at TEXT,
  expires_on  TEXT,
  uploaded_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX ix_learner_docs ON learner_documents (learner_id, doc_type);

-- ---------------------------------------------------------------------
-- 3. COURSES AND ENQUIRIES
-- ---------------------------------------------------------------------
CREATE TABLE courses (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  code                  TEXT NOT NULL UNIQUE,
  name                  TEXT NOT NULL,
  vehicle_type          TEXT NOT NULL CHECK (vehicle_type IN ('scooter','car')),
  pricing               TEXT NOT NULL DEFAULT 'package' CHECK (pricing IN ('package','per_lesson')),
  price_paise           INTEGER NOT NULL CHECK (price_paise >= 0),   -- package price, or per-lesson price
  price_includes_gst    INTEGER NOT NULL DEFAULT 1 CHECK (price_includes_gst IN (0,1)),
  gst_rate_pct          REAL NOT NULL DEFAULT 18.0,
  sac_code              TEXT DEFAULT '999293',
  lessons_included      INTEGER CHECK (lessons_included > 0),        -- NULL for per_lesson
  lesson_minutes        INTEGER NOT NULL CHECK (lesson_minutes > 0),
  extra_lesson_price_paise INTEGER,
  includes_pickup       INTEGER NOT NULL DEFAULT 0 CHECK (includes_pickup IN (0,1)),
  includes_theory       INTEGER NOT NULL DEFAULT 0 CHECK (includes_theory IN (0,1)),
  simulator_sessions    INTEGER NOT NULL DEFAULT 0,
  includes_licence_help INTEGER NOT NULL DEFAULT 0 CHECK (includes_licence_help IN (0,1)),
  includes_rto_booking  INTEGER NOT NULL DEFAULT 0 CHECK (includes_rto_booking IN (0,1)),
  includes_test_day_car INTEGER NOT NULL DEFAULT 0 CHECK (includes_test_day_car IN (0,1)),
  is_active             INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  created_at            TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at            TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE enquiries (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  learner_id        INTEGER NOT NULL REFERENCES learners(id),   -- prospect learner is created with the enquiry
  source            TEXT NOT NULL CHECK (source IN ('call','walk_in','whatsapp','website','referral','other')),
  interested_course INTEGER REFERENCES courses(id),
  status            TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','contacted','trial_booked','trial_done','converted','lost')),
  assigned_to       INTEGER REFERENCES users(id),
  next_follow_up_at TEXT,
  lost_reason       TEXT,
  converted_at      TEXT,
  created_by        INTEGER REFERENCES users(id),
  created_at        TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at        TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX ix_enquiries_open ON enquiries (next_follow_up_at) WHERE status NOT IN ('converted','lost');

CREATE TABLE enquiry_notes (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  enquiry_id INTEGER NOT NULL REFERENCES enquiries(id) ON DELETE CASCADE,
  note       TEXT NOT NULL,
  created_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ---------------------------------------------------------------------
-- 4. INSTRUCTORS
-- ---------------------------------------------------------------------
CREATE TABLE instructors (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id            INTEGER NOT NULL UNIQUE REFERENCES users(id),
  employee_code      TEXT UNIQUE,
  gender             TEXT NOT NULL CHECK (gender IN ('female','male','other')),
  licence_number     TEXT,
  licence_expires_on TEXT,
  hired_on           TEXT,
  is_active          INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  created_at         TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at         TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE instructor_vehicle_types (
  instructor_id INTEGER NOT NULL REFERENCES instructors(id) ON DELETE CASCADE,
  vehicle_type  TEXT NOT NULL CHECK (vehicle_type IN ('scooter','car')),
  PRIMARY KEY (instructor_id, vehicle_type)
);

CREATE TABLE instructor_shifts (               -- weekly pattern; ISO weekday 1=Mon .. 7=Sun; times are IST
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  instructor_id INTEGER NOT NULL REFERENCES instructors(id) ON DELETE CASCADE,
  weekday       INTEGER NOT NULL CHECK (weekday BETWEEN 1 AND 7),
  start_time    TEXT NOT NULL CHECK (time(start_time) IS start_time),
  end_time      TEXT NOT NULL CHECK (time(end_time) IS end_time),
  label         TEXT,
  CHECK (start_time < end_time AND start_time >= '06:00:00' AND end_time <= '20:00:00')
);
CREATE INDEX ix_shifts_lookup ON instructor_shifts (instructor_id, weekday);

CREATE TABLE instructor_time_off (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  instructor_id INTEGER NOT NULL REFERENCES instructors(id) ON DELETE CASCADE,
  kind          TEXT NOT NULL DEFAULT 'leave' CHECK (kind IN ('leave','sick','training','other')),
  start_at      TEXT NOT NULL CHECK (datetime(start_at) IS start_at),
  end_at        TEXT NOT NULL CHECK (datetime(end_at) IS end_at),
  status        TEXT NOT NULL DEFAULT 'approved' CHECK (status IN ('pending','approved','rejected')),
  reason        TEXT,
  created_by    INTEGER REFERENCES users(id),
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (end_at > start_at)
);
CREATE INDEX ix_time_off ON instructor_time_off (instructor_id, start_at, end_at);

CREATE TABLE instructor_pay_rates (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  instructor_id       INTEGER NOT NULL REFERENCES instructors(id) ON DELETE CASCADE,
  rate_per_hour_paise INTEGER NOT NULL CHECK (rate_per_hour_paise >= 0),
  effective_from      TEXT NOT NULL,
  UNIQUE (instructor_id, effective_from)
);

-- ---------------------------------------------------------------------
-- 5. VEHICLES, PAPERS, COSTS, BREAKDOWNS
-- ---------------------------------------------------------------------
CREATE TABLE vehicles (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  fleet_no              TEXT NOT NULL UNIQUE,              -- 'Car 7'
  registration_no       TEXT NOT NULL UNIQUE,
  vehicle_type          TEXT NOT NULL CHECK (vehicle_type IN ('scooter','car')),
  make                  TEXT,
  model                 TEXT,
  manufacture_year      INTEGER,
  transmission          TEXT CHECK (transmission IN ('manual','automatic')),
  fuel_type             TEXT CHECK (fuel_type IN ('petrol','diesel','cng','electric')),
  is_dual_control       INTEGER NOT NULL DEFAULT 0 CHECK (is_dual_control IN (0,1)),
  status                TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available','in_service','broken_down','retired')),
  odometer_km           INTEGER,
  purchased_on          TEXT,
  purchase_cost_paise   INTEGER,
  service_interval_km   INTEGER DEFAULT 5000,
  service_interval_days INTEGER DEFAULT 180,
  created_at            TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at            TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (vehicle_type <> 'car' OR is_dual_control = 1)     -- every school car is dual-control
);

CREATE TABLE vehicle_documents (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  vehicle_id INTEGER NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  doc_type   TEXT NOT NULL CHECK (doc_type IN ('rc','insurance','puc','fitness','permit','other')),
  doc_number TEXT,
  provider   TEXT,
  issued_on  TEXT,
  expires_on TEXT,
  cost_paise INTEGER,
  file_url   TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX ix_vehicle_docs_expiry ON vehicle_documents (expires_on);

CREATE TABLE vehicle_maintenance (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  vehicle_id   INTEGER NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  kind         TEXT NOT NULL CHECK (kind IN ('service','repair','tyres','inspection','other')),
  status       TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','in_progress','done','cancelled')),
  scheduled_on TEXT,
  performed_on TEXT,
  odometer_km  INTEGER,
  vendor       TEXT,
  description  TEXT,
  cost_paise   INTEGER CHECK (cost_paise >= 0),
  next_due_on  TEXT,
  next_due_km  INTEGER,
  created_by   INTEGER REFERENCES users(id),
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX ix_maint_vehicle ON vehicle_maintenance (vehicle_id, status);

CREATE TABLE fuel_logs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  vehicle_id  INTEGER NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  filled_at   TEXT NOT NULL CHECK (datetime(filled_at) IS filled_at),
  litres      REAL NOT NULL CHECK (litres > 0),
  cost_paise  INTEGER NOT NULL CHECK (cost_paise >= 0),
  odometer_km INTEGER,
  filled_by   INTEGER REFERENCES users(id)
);
CREATE INDEX ix_fuel_vehicle ON fuel_logs (vehicle_id, filled_at);

CREATE TABLE vehicle_incidents (                 -- "Car 7 won't start"
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  vehicle_id     INTEGER NOT NULL REFERENCES vehicles(id),
  kind           TEXT NOT NULL DEFAULT 'breakdown' CHECK (kind IN ('breakdown','accident','other')),
  reported_by    INTEGER REFERENCES users(id),
  reported_at    TEXT NOT NULL DEFAULT (datetime('now')),
  description    TEXT,
  resolved_at    TEXT,
  maintenance_id INTEGER REFERENCES vehicle_maintenance(id)
);
CREATE INDEX ix_incidents_vehicle ON vehicle_incidents (vehicle_id, reported_at);

CREATE TABLE vehicle_downtime (                  -- blocks scheduling; open-ended while end_at IS NULL
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  vehicle_id     INTEGER NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  start_at       TEXT NOT NULL CHECK (datetime(start_at) IS start_at),
  end_at         TEXT CHECK (end_at IS NULL OR datetime(end_at) IS end_at),
  reason         TEXT,
  incident_id    INTEGER REFERENCES vehicle_incidents(id),
  maintenance_id INTEGER REFERENCES vehicle_maintenance(id),
  CHECK (end_at IS NULL OR end_at > start_at)
);
CREATE INDEX ix_downtime ON vehicle_downtime (vehicle_id, start_at, end_at);

CREATE TABLE vehicle_usage_log (                 -- non-lesson use (errands, RTO runs)
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  vehicle_id INTEGER NOT NULL REFERENCES vehicles(id),
  driver_id  INTEGER NOT NULL REFERENCES users(id),
  start_at   TEXT NOT NULL CHECK (datetime(start_at) IS start_at),
  end_at     TEXT CHECK (end_at IS NULL OR datetime(end_at) IS end_at),
  purpose    TEXT
);

-- ---------------------------------------------------------------------
-- 6. ENROLLMENTS
-- ---------------------------------------------------------------------
CREATE TABLE enrollments (
  id                       INTEGER PRIMARY KEY AUTOINCREMENT,
  learner_id               INTEGER NOT NULL REFERENCES learners(id),
  course_id                INTEGER NOT NULL REFERENCES courses(id),
  status                   TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','paused','completed','cancelled','expired')),
  enrolled_on              TEXT NOT NULL DEFAULT (date('now')),
  starts_on                TEXT,
  ends_on                  TEXT,
  -- prices are SNAPSHOTS: later price changes never alter old enrollments
  fee_agreed_paise         INTEGER NOT NULL,
  discount_paise           INTEGER NOT NULL DEFAULT 0,
  lessons_included         INTEGER,                         -- snapshot of course; NULL for per-lesson refresher
  extra_lesson_price_paise INTEGER,
  primary_instructor_id    INTEGER REFERENCES instructors(id),
  pickup_required          INTEGER NOT NULL DEFAULT 0 CHECK (pickup_required IN (0,1)),
  pickup_address           TEXT,
  terms_version            TEXT,
  signed_at                TEXT,                            -- e-signature on phone
  signature_file_url       TEXT,
  signed_ip                TEXT,
  enrolled_by              INTEGER REFERENCES users(id),
  notes                    TEXT,
  created_at               TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at               TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX ix_enrollments_learner ON enrollments (learner_id, status);

-- ---------------------------------------------------------------------
-- 7. LESSON SCHEDULING (the heart of the system)
-- ---------------------------------------------------------------------
CREATE TABLE simulator_stations (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  name      TEXT NOT NULL UNIQUE,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1))
);

CREATE TABLE lessons (
  id                   INTEGER PRIMARY KEY AUTOINCREMENT,
  learner_id           INTEGER NOT NULL REFERENCES learners(id),
  enrollment_id        INTEGER REFERENCES enrollments(id),   -- NULL for trial lessons
  kind                 TEXT NOT NULL DEFAULT 'driving' CHECK (kind IN ('trial','driving','refresher','simulator','test_day')),
  instructor_id        INTEGER REFERENCES instructors(id),
  vehicle_id           INTEGER REFERENCES vehicles(id),
  simulator_station_id INTEGER REFERENCES simulator_stations(id),
  start_at             TEXT NOT NULL CHECK (datetime(start_at) IS start_at),   -- UTC
  end_at               TEXT NOT NULL CHECK (datetime(end_at) IS end_at),       -- UTC
  status               TEXT NOT NULL DEFAULT 'scheduled'
                       CHECK (status IN ('scheduled','confirmed','in_progress','completed','cancelled','cancelled_late','no_show','rescheduled')),
  is_extra             INTEGER NOT NULL DEFAULT 0 CHECK (is_extra IN (0,1)),   -- beyond course quota -> billed
  pickup_required      INTEGER NOT NULL DEFAULT 0 CHECK (pickup_required IN (0,1)),
  pickup_address       TEXT,
  pickup_lat           REAL,
  pickup_lng           REAL,
  booked_by            INTEGER REFERENCES users(id),
  rescheduled_from_id  INTEGER REFERENCES lessons(id),
  cancelled_at         TEXT,
  cancelled_by         INTEGER REFERENCES users(id),
  cancel_reason        TEXT,
  reminder_sent_at     TEXT,
  created_at           TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at           TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (end_at > start_at),
  -- on the 15-minute grid, length 15..120 minutes in whole 15-minute steps
  CHECK (CAST(strftime('%M', start_at) AS INTEGER) % 15 = 0 AND CAST(strftime('%S', start_at) AS INTEGER) = 0),
  CHECK ((CAST(strftime('%s', end_at) AS INTEGER) - CAST(strftime('%s', start_at) AS INTEGER)) % 900 = 0),
  CHECK ((CAST(strftime('%s', end_at) AS INTEGER) - CAST(strftime('%s', start_at) AS INTEGER)) BETWEEN 900 AND 7200),
  -- inside 06:00-20:00 IST on a single IST day
  CHECK (date(start_at, '+330 minutes') = date(end_at, '+330 minutes')),
  CHECK (time(start_at, '+330 minutes') >= '06:00:00' AND time(end_at, '+330 minutes') <= '20:00:00'),
  CHECK (kind = 'simulator' OR instructor_id IS NOT NULL OR status IN ('cancelled','cancelled_late')),
  CHECK (status NOT IN ('cancelled','cancelled_late') OR cancelled_at IS NOT NULL)
);
CREATE INDEX ix_lessons_day        ON lessons (start_at);
CREATE INDEX ix_lessons_learner    ON lessons (learner_id, start_at);
CREATE INDEX ix_lessons_instructor ON lessons (instructor_id, start_at);
CREATE INDEX ix_lessons_vehicle    ON lessons (vehicle_id, start_at);
CREATE INDEX ix_lessons_enrollment ON lessons (enrollment_id);

-- NO DOUBLE-BOOKING: every live lesson occupies one row per 15-minute cell for each resource it uses
-- (instructor, vehicle, simulator, learner). The UNIQUE key makes a second booking of the same resource
-- in the same cell impossible. Triggers below keep this table in sync; the application never writes it.
-- A conflict surfaces as the error "UNIQUE constraint failed: lesson_slots.resource_type, ..." -> HTTP 409 SLOT_TAKEN.
-- Cancelled / late-cancelled / rescheduled lessons release their cells (but late cancels still count toward the course).
CREATE TABLE lesson_slots (
  lesson_id     INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  resource_type TEXT NOT NULL CHECK (resource_type IN ('instructor','vehicle','simulator','learner')),
  resource_id   INTEGER NOT NULL,
  slot_start    TEXT NOT NULL,
  UNIQUE (resource_type, resource_id, slot_start)
);
CREATE INDEX ix_lesson_slots_lesson ON lesson_slots (lesson_id);

CREATE VIEW v_slot_index AS     -- helper: cell numbers 0..7 (max lesson length 2 hours)
SELECT 0 AS n UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3
UNION ALL SELECT 4 UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7;

CREATE TRIGGER lessons_slots_ai AFTER INSERT ON lessons
BEGIN
  INSERT INTO lesson_slots (lesson_id, resource_type, resource_id, slot_start)
  SELECT NEW.id, 'instructor', NEW.instructor_id, datetime(NEW.start_at, '+' || (n * 15) || ' minutes')
  FROM v_slot_index WHERE NEW.instructor_id IS NOT NULL AND NEW.status IN ('scheduled','confirmed','in_progress','completed','no_show') AND n < (CAST(strftime('%s', NEW.end_at) AS INTEGER) - CAST(strftime('%s', NEW.start_at) AS INTEGER)) / 900;
  INSERT INTO lesson_slots (lesson_id, resource_type, resource_id, slot_start)
  SELECT NEW.id, 'vehicle', NEW.vehicle_id, datetime(NEW.start_at, '+' || (n * 15) || ' minutes')
  FROM v_slot_index WHERE NEW.vehicle_id IS NOT NULL AND NEW.status IN ('scheduled','confirmed','in_progress','completed','no_show') AND n < (CAST(strftime('%s', NEW.end_at) AS INTEGER) - CAST(strftime('%s', NEW.start_at) AS INTEGER)) / 900;
  INSERT INTO lesson_slots (lesson_id, resource_type, resource_id, slot_start)
  SELECT NEW.id, 'simulator', NEW.simulator_station_id, datetime(NEW.start_at, '+' || (n * 15) || ' minutes')
  FROM v_slot_index WHERE NEW.simulator_station_id IS NOT NULL AND NEW.status IN ('scheduled','confirmed','in_progress','completed','no_show') AND n < (CAST(strftime('%s', NEW.end_at) AS INTEGER) - CAST(strftime('%s', NEW.start_at) AS INTEGER)) / 900;
  INSERT INTO lesson_slots (lesson_id, resource_type, resource_id, slot_start)
  SELECT NEW.id, 'learner', NEW.learner_id, datetime(NEW.start_at, '+' || (n * 15) || ' minutes')
  FROM v_slot_index WHERE NEW.learner_id IS NOT NULL AND NEW.status IN ('scheduled','confirmed','in_progress','completed','no_show') AND n < (CAST(strftime('%s', NEW.end_at) AS INTEGER) - CAST(strftime('%s', NEW.start_at) AS INTEGER)) / 900;
END;

CREATE TRIGGER lessons_slots_au AFTER UPDATE OF learner_id, instructor_id, vehicle_id, simulator_station_id, start_at, end_at, status ON lessons
BEGIN
  DELETE FROM lesson_slots WHERE lesson_id = NEW.id;
  INSERT INTO lesson_slots (lesson_id, resource_type, resource_id, slot_start)
  SELECT NEW.id, 'instructor', NEW.instructor_id, datetime(NEW.start_at, '+' || (n * 15) || ' minutes')
  FROM v_slot_index WHERE NEW.instructor_id IS NOT NULL AND NEW.status IN ('scheduled','confirmed','in_progress','completed','no_show') AND n < (CAST(strftime('%s', NEW.end_at) AS INTEGER) - CAST(strftime('%s', NEW.start_at) AS INTEGER)) / 900;
  INSERT INTO lesson_slots (lesson_id, resource_type, resource_id, slot_start)
  SELECT NEW.id, 'vehicle', NEW.vehicle_id, datetime(NEW.start_at, '+' || (n * 15) || ' minutes')
  FROM v_slot_index WHERE NEW.vehicle_id IS NOT NULL AND NEW.status IN ('scheduled','confirmed','in_progress','completed','no_show') AND n < (CAST(strftime('%s', NEW.end_at) AS INTEGER) - CAST(strftime('%s', NEW.start_at) AS INTEGER)) / 900;
  INSERT INTO lesson_slots (lesson_id, resource_type, resource_id, slot_start)
  SELECT NEW.id, 'simulator', NEW.simulator_station_id, datetime(NEW.start_at, '+' || (n * 15) || ' minutes')
  FROM v_slot_index WHERE NEW.simulator_station_id IS NOT NULL AND NEW.status IN ('scheduled','confirmed','in_progress','completed','no_show') AND n < (CAST(strftime('%s', NEW.end_at) AS INTEGER) - CAST(strftime('%s', NEW.start_at) AS INTEGER)) / 900;
  INSERT INTO lesson_slots (lesson_id, resource_type, resource_id, slot_start)
  SELECT NEW.id, 'learner', NEW.learner_id, datetime(NEW.start_at, '+' || (n * 15) || ' minutes')
  FROM v_slot_index WHERE NEW.learner_id IS NOT NULL AND NEW.status IN ('scheduled','confirmed','in_progress','completed','no_show') AND n < (CAST(strftime('%s', NEW.end_at) AS INTEGER) - CAST(strftime('%s', NEW.start_at) AS INTEGER)) / 900;
END;

-- Rules a UNIQUE key cannot express. The error text is a code the API maps to HTTP 422.
CREATE TRIGGER lessons_validate_bi BEFORE INSERT ON lessons
WHEN NEW.status IN ('scheduled','confirmed')
BEGIN
  SELECT RAISE(ABORT, 'INSTRUCTOR_ON_LEAVE') WHERE NEW.instructor_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM instructor_time_off t WHERE t.instructor_id = NEW.instructor_id AND t.status = 'approved'
      AND t.start_at < NEW.end_at AND t.end_at > NEW.start_at);
  SELECT RAISE(ABORT, 'INSTRUCTOR_NOT_ON_SHIFT') WHERE NEW.instructor_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM instructor_shifts s WHERE s.instructor_id = NEW.instructor_id
      AND s.weekday = ((CAST(strftime('%w', datetime(NEW.start_at, '+330 minutes')) AS INTEGER) + 6) % 7) + 1
      AND s.start_time <= time(NEW.start_at, '+330 minutes') AND s.end_time >= time(NEW.end_at, '+330 minutes'));
  SELECT RAISE(ABORT, 'VEHICLE_RETIRED') WHERE NEW.vehicle_id IS NOT NULL
    AND (SELECT status FROM vehicles WHERE id = NEW.vehicle_id) = 'retired';
  SELECT RAISE(ABORT, 'VEHICLE_UNAVAILABLE') WHERE NEW.vehicle_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM vehicle_downtime d WHERE d.vehicle_id = NEW.vehicle_id
      AND d.start_at < NEW.end_at AND COALESCE(d.end_at, '9999-12-31 23:59:59') > NEW.start_at);
  SELECT RAISE(ABORT, 'INSTRUCTOR_NOT_CERTIFIED') WHERE NEW.vehicle_id IS NOT NULL AND NEW.instructor_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM instructor_vehicle_types i JOIN vehicles v ON v.vehicle_type = i.vehicle_type
    WHERE i.instructor_id = NEW.instructor_id AND v.id = NEW.vehicle_id);
  SELECT RAISE(ABORT, 'VEHICLE_INSURANCE_EXPIRED') WHERE NEW.vehicle_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM vehicle_documents vd WHERE vd.vehicle_id = NEW.vehicle_id AND vd.doc_type = 'insurance'
    GROUP BY vd.vehicle_id HAVING MAX(vd.expires_on) < date(NEW.start_at, '+330 minutes'));
END;

CREATE TRIGGER lessons_validate_bu BEFORE UPDATE OF instructor_id, vehicle_id, start_at, end_at, status ON lessons
WHEN NEW.status IN ('scheduled','confirmed')
BEGIN
  SELECT RAISE(ABORT, 'INSTRUCTOR_ON_LEAVE') WHERE NEW.instructor_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM instructor_time_off t WHERE t.instructor_id = NEW.instructor_id AND t.status = 'approved'
      AND t.start_at < NEW.end_at AND t.end_at > NEW.start_at);
  SELECT RAISE(ABORT, 'INSTRUCTOR_NOT_ON_SHIFT') WHERE NEW.instructor_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM instructor_shifts s WHERE s.instructor_id = NEW.instructor_id
      AND s.weekday = ((CAST(strftime('%w', datetime(NEW.start_at, '+330 minutes')) AS INTEGER) + 6) % 7) + 1
      AND s.start_time <= time(NEW.start_at, '+330 minutes') AND s.end_time >= time(NEW.end_at, '+330 minutes'));
  SELECT RAISE(ABORT, 'VEHICLE_RETIRED') WHERE NEW.vehicle_id IS NOT NULL
    AND (SELECT status FROM vehicles WHERE id = NEW.vehicle_id) = 'retired';
  SELECT RAISE(ABORT, 'VEHICLE_UNAVAILABLE') WHERE NEW.vehicle_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM vehicle_downtime d WHERE d.vehicle_id = NEW.vehicle_id
      AND d.start_at < NEW.end_at AND COALESCE(d.end_at, '9999-12-31 23:59:59') > NEW.start_at);
  SELECT RAISE(ABORT, 'INSTRUCTOR_NOT_CERTIFIED') WHERE NEW.vehicle_id IS NOT NULL AND NEW.instructor_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM instructor_vehicle_types i JOIN vehicles v ON v.vehicle_type = i.vehicle_type
    WHERE i.instructor_id = NEW.instructor_id AND v.id = NEW.vehicle_id);
  SELECT RAISE(ABORT, 'VEHICLE_INSURANCE_EXPIRED') WHERE NEW.vehicle_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM vehicle_documents vd WHERE vd.vehicle_id = NEW.vehicle_id AND vd.doc_type = 'insurance'
    GROUP BY vd.vehicle_id HAVING MAX(vd.expires_on) < date(NEW.start_at, '+330 minutes'));
END;

CREATE TABLE lesson_change_log (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  lesson_id   INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  change_type TEXT NOT NULL,                  -- rescheduled | instructor_changed | vehicle_changed | cancelled
  old_values  TEXT CHECK (old_values IS NULL OR json_valid(old_values)),
  new_values  TEXT CHECK (new_values IS NULL OR json_valid(new_values)),
  reason      TEXT,
  incident_id INTEGER REFERENCES vehicle_incidents(id),
  changed_by  INTEGER REFERENCES users(id),
  changed_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE class_sessions (                  -- group theory classes
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  title         TEXT NOT NULL,
  vehicle_type  TEXT CHECK (vehicle_type IN ('scooter','car')),
  instructor_id INTEGER REFERENCES instructors(id),
  start_at      TEXT NOT NULL CHECK (datetime(start_at) IS start_at),
  end_at        TEXT NOT NULL CHECK (datetime(end_at) IS end_at),
  room          TEXT,
  capacity      INTEGER NOT NULL DEFAULT 20,
  CHECK (end_at > start_at)
);
CREATE TABLE class_attendance (
  class_session_id INTEGER NOT NULL REFERENCES class_sessions(id) ON DELETE CASCADE,
  learner_id       INTEGER NOT NULL REFERENCES learners(id),
  enrollment_id    INTEGER REFERENCES enrollments(id),
  attended         INTEGER CHECK (attended IN (0,1)),
  PRIMARY KEY (class_session_id, learner_id)
);

-- ---------------------------------------------------------------------
-- 8. PROGRESS TRACKING
-- ---------------------------------------------------------------------
CREATE TABLE skills (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  code         TEXT NOT NULL UNIQUE,
  name         TEXT NOT NULL,
  category     TEXT,
  vehicle_type TEXT CHECK (vehicle_type IN ('scooter','car')),   -- NULL = both
  sort_order   INTEGER NOT NULL DEFAULT 0,
  is_active    INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1))
);

CREATE TABLE lesson_notes (
  lesson_id      INTEGER PRIMARY KEY REFERENCES lessons(id) ON DELETE CASCADE,
  instructor_id  INTEGER NOT NULL REFERENCES instructors(id),
  summary        TEXT,
  overall_rating INTEGER CHECK (overall_rating BETWEEN 1 AND 5),
  homework       TEXT,
  private_note   TEXT,                          -- staff only; never shown to learner / parent
  created_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE lesson_skill_scores (
  lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  skill_id  INTEGER NOT NULL REFERENCES skills(id),
  rating    INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),   -- 1 needs work .. 5 test-ready
  comment   TEXT,
  PRIMARY KEY (lesson_id, skill_id)
);

-- ---------------------------------------------------------------------
-- 9. THEORY / LEARNER'S LICENCE PRACTICE TESTS
-- ---------------------------------------------------------------------
CREATE TABLE questions (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  category     TEXT NOT NULL,                   -- road_signs | rules | safety
  vehicle_type TEXT CHECK (vehicle_type IN ('scooter','car')),
  language     TEXT NOT NULL DEFAULT 'en',
  body         TEXT NOT NULL,
  image_url    TEXT,
  explanation  TEXT,
  is_active    INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1))
);
CREATE TABLE question_options (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  body        TEXT NOT NULL,
  is_correct  INTEGER NOT NULL DEFAULT 0 CHECK (is_correct IN (0,1))
);
CREATE UNIQUE INDEX uq_one_correct_option ON question_options (question_id) WHERE is_correct = 1;

CREATE TABLE practice_test_attempts (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  learner_id      INTEGER NOT NULL REFERENCES learners(id),
  started_at      TEXT NOT NULL DEFAULT (datetime('now')),
  submitted_at    TEXT,
  total_questions INTEGER NOT NULL,
  correct_count   INTEGER,
  score_pct       REAL,
  language        TEXT NOT NULL DEFAULT 'en'
);
CREATE INDEX ix_attempts_learner ON practice_test_attempts (learner_id, submitted_at);

CREATE TABLE practice_attempt_answers (
  attempt_id         INTEGER NOT NULL REFERENCES practice_test_attempts(id) ON DELETE CASCADE,
  question_id        INTEGER NOT NULL REFERENCES questions(id),
  selected_option_id INTEGER REFERENCES question_options(id),
  is_correct         INTEGER CHECK (is_correct IN (0,1)),
  PRIMARY KEY (attempt_id, question_id)
);

-- ---------------------------------------------------------------------
-- 10. LICENCE AND RTO TRACKING
-- ---------------------------------------------------------------------
CREATE TABLE licence_applications (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  learner_id       INTEGER NOT NULL REFERENCES learners(id),
  enrollment_id    INTEGER REFERENCES enrollments(id),
  stage            TEXT NOT NULL DEFAULT 'documents_pending'
                   CHECK (stage IN ('documents_pending','documents_collected','ll_applied','ll_test_booked','ll_issued',
                                    'dl_test_booked','dl_test_failed','dl_test_passed','dl_issued','ll_expired','closed')),
  rto_office       TEXT DEFAULT 'Pune RTO',
  application_no   TEXT,
  ll_number        TEXT,
  ll_issued_on     TEXT,
  ll_expires_on    TEXT,        -- automatic: issue date + 6 months
  earliest_test_on TEXT,        -- automatic: issue date + 30 days
  dl_number        TEXT,
  dl_issued_on     TEXT,
  notes            TEXT,
  created_at       TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at       TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX ix_licence_expiry ON licence_applications (ll_expires_on);

CREATE TRIGGER licence_dates_ai AFTER INSERT ON licence_applications WHEN NEW.ll_issued_on IS NOT NULL
BEGIN
  UPDATE licence_applications SET
    earliest_test_on = date(NEW.ll_issued_on, '+' || COALESCE((SELECT CAST(value AS INTEGER) FROM school_settings WHERE key = 'll_min_wait_days'), 30) || ' days'),
    ll_expires_on    = date(NEW.ll_issued_on, '+' || COALESCE((SELECT CAST(value AS INTEGER) FROM school_settings WHERE key = 'll_validity_months'), 6) || ' months')
  WHERE id = NEW.id;
END;
CREATE TRIGGER licence_dates_au AFTER UPDATE OF ll_issued_on ON licence_applications WHEN NEW.ll_issued_on IS NOT NULL
BEGIN
  UPDATE licence_applications SET
    earliest_test_on = date(NEW.ll_issued_on, '+' || COALESCE((SELECT CAST(value AS INTEGER) FROM school_settings WHERE key = 'll_min_wait_days'), 30) || ' days'),
    ll_expires_on    = date(NEW.ll_issued_on, '+' || COALESCE((SELECT CAST(value AS INTEGER) FROM school_settings WHERE key = 'll_validity_months'), 6) || ' months')
  WHERE id = NEW.id;
END;

CREATE TABLE licence_stage_history (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id INTEGER NOT NULL REFERENCES licence_applications(id) ON DELETE CASCADE,
  from_stage     TEXT,
  to_stage       TEXT NOT NULL,
  changed_by     INTEGER REFERENCES users(id),
  changed_at     TEXT NOT NULL DEFAULT (datetime('now')),
  note           TEXT
);

CREATE TABLE rto_appointments (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id INTEGER NOT NULL REFERENCES licence_applications(id) ON DELETE CASCADE,
  appt_type      TEXT NOT NULL CHECK (appt_type IN ('ll_test','dl_test')),
  attempt_no     INTEGER NOT NULL DEFAULT 1,
  scheduled_at   TEXT NOT NULL CHECK (datetime(scheduled_at) IS scheduled_at),
  booking_ref    TEXT,
  status         TEXT NOT NULL DEFAULT 'booked' CHECK (status IN ('booked','attended','passed','failed','no_show','rescheduled','cancelled')),
  test_lesson_id INTEGER REFERENCES lessons(id),    -- the 'test_day' lesson that reserves instructor + car
  fee_paise      INTEGER,
  result_at      TEXT,
  fail_reason    TEXT,
  created_at     TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (application_id, appt_type, attempt_no)
);

-- The driving test cannot be before the 30-day wait or after the learner's licence expires.
CREATE TRIGGER rto_validate_bi BEFORE INSERT ON rto_appointments
WHEN NEW.appt_type = 'dl_test' AND NEW.status = 'booked'
BEGIN
  SELECT RAISE(ABORT, 'LL_NOT_ISSUED') WHERE (SELECT ll_issued_on FROM licence_applications WHERE id = NEW.application_id) IS NULL;
  SELECT RAISE(ABORT, 'TEST_BEFORE_EARLIEST_DATE') WHERE date(NEW.scheduled_at, '+330 minutes')
    < (SELECT earliest_test_on FROM licence_applications WHERE id = NEW.application_id);
  SELECT RAISE(ABORT, 'TEST_AFTER_LL_EXPIRY') WHERE date(NEW.scheduled_at, '+330 minutes')
    > (SELECT ll_expires_on FROM licence_applications WHERE id = NEW.application_id);
END;
CREATE TRIGGER rto_validate_bu BEFORE UPDATE OF scheduled_at, status, appt_type ON rto_appointments
WHEN NEW.appt_type = 'dl_test' AND NEW.status = 'booked'
BEGIN
  SELECT RAISE(ABORT, 'LL_NOT_ISSUED') WHERE (SELECT ll_issued_on FROM licence_applications WHERE id = NEW.application_id) IS NULL;
  SELECT RAISE(ABORT, 'TEST_BEFORE_EARLIEST_DATE') WHERE date(NEW.scheduled_at, '+330 minutes')
    < (SELECT earliest_test_on FROM licence_applications WHERE id = NEW.application_id);
  SELECT RAISE(ABORT, 'TEST_AFTER_LL_EXPIRY') WHERE date(NEW.scheduled_at, '+330 minutes')
    > (SELECT ll_expires_on FROM licence_applications WHERE id = NEW.application_id);
END;

-- ---------------------------------------------------------------------
-- 11. BILLING AND PAYMENTS (payments are recorded by hand; online UPI is a later add-on)
-- ---------------------------------------------------------------------
CREATE TABLE invoices (
  id                        INTEGER PRIMARY KEY AUTOINCREMENT,
  invoice_no                TEXT NOT NULL UNIQUE,
  learner_id                INTEGER NOT NULL REFERENCES learners(id),
  guardian_id               INTEGER REFERENCES guardians(id),
  enrollment_id             INTEGER REFERENCES enrollments(id),
  issued_on                 TEXT NOT NULL DEFAULT (date('now')),
  due_on                    TEXT,
  status                    TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','issued','partially_paid','paid','void')),
  bill_to_name              TEXT NOT NULL,
  bill_to_gstin             TEXT,
  place_of_supply           TEXT DEFAULT 'Maharashtra',
  taxable_total_paise       INTEGER NOT NULL DEFAULT 0,
  gst_total_paise           INTEGER NOT NULL DEFAULT 0,
  government_fees_total_paise INTEGER NOT NULL DEFAULT 0,   -- shown separately, no GST
  total_paise               INTEGER NOT NULL DEFAULT 0,
  notes                     TEXT,
  created_by                INTEGER REFERENCES users(id),
  created_at                TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at                TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX ix_invoices_learner ON invoices (learner_id);

CREATE TABLE invoice_items (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  invoice_id        INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  item_type         TEXT NOT NULL CHECK (item_type IN ('course_fee','extra_lesson','refresher_lesson','licence_service_fee','government_fee','other')),
  description       TEXT NOT NULL,
  course_id         INTEGER REFERENCES courses(id),
  lesson_id         INTEGER REFERENCES lessons(id),
  quantity          REAL NOT NULL DEFAULT 1,
  unit_price_paise  INTEGER NOT NULL,            -- before GST
  discount_paise    INTEGER NOT NULL DEFAULT 0,
  is_government_fee INTEGER NOT NULL DEFAULT 0 CHECK (is_government_fee IN (0,1)),
  sac_code          TEXT,
  gst_rate_pct      REAL NOT NULL DEFAULT 0,
  taxable_paise     INTEGER NOT NULL,
  cgst_paise        INTEGER NOT NULL DEFAULT 0,
  sgst_paise        INTEGER NOT NULL DEFAULT 0,
  igst_paise        INTEGER NOT NULL DEFAULT 0,
  line_total_paise  INTEGER NOT NULL,
  CHECK (is_government_fee = 0 OR (gst_rate_pct = 0 AND cgst_paise = 0 AND sgst_paise = 0 AND igst_paise = 0))
);
CREATE INDEX ix_invoice_items_invoice ON invoice_items (invoice_id);

CREATE TABLE payment_schedule (                  -- "half on joining, rest before the test"
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  invoice_id    INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  label         TEXT NOT NULL,
  amount_paise  INTEGER NOT NULL CHECK (amount_paise > 0),
  due_on        TEXT,
  due_milestone TEXT                              -- e.g. 'before_dl_test'
);

CREATE TABLE payments (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  receipt_no   TEXT UNIQUE,
  invoice_id   INTEGER NOT NULL REFERENCES invoices(id),
  learner_id   INTEGER NOT NULL REFERENCES learners(id),
  amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
  method       TEXT NOT NULL CHECK (method IN ('cash','card','upi','bank_transfer','cheque')),
  status       TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('pending','completed','failed','refunded')),
  reference_no TEXT,
  received_at  TEXT NOT NULL DEFAULT (datetime('now')),
  received_by  INTEGER REFERENCES users(id),
  notes        TEXT
);
CREATE INDEX ix_payments_invoice ON payments (invoice_id);
CREATE INDEX ix_payments_date    ON payments (received_at);

CREATE TABLE refunds (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  payment_id   INTEGER NOT NULL REFERENCES payments(id),
  amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
  reason       TEXT,
  refunded_at  TEXT NOT NULL DEFAULT (datetime('now')),
  refunded_by  INTEGER REFERENCES users(id)
);

CREATE TABLE instructor_payouts (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  instructor_id INTEGER NOT NULL REFERENCES instructors(id),
  period_start  TEXT NOT NULL,
  period_end    TEXT NOT NULL,
  total_minutes INTEGER NOT NULL DEFAULT 0,
  gross_paise   INTEGER NOT NULL DEFAULT 0,
  deductions_paise INTEGER NOT NULL DEFAULT 0,
  net_paise     INTEGER NOT NULL DEFAULT 0,
  status        TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','approved','paid')),
  paid_on       TEXT,
  UNIQUE (instructor_id, period_start, period_end)
);
CREATE TABLE instructor_payout_lines (
  payout_id    INTEGER NOT NULL REFERENCES instructor_payouts(id) ON DELETE CASCADE,
  lesson_id    INTEGER NOT NULL UNIQUE REFERENCES lessons(id),   -- a lesson is paid only once
  minutes      INTEGER NOT NULL,
  amount_paise INTEGER NOT NULL,
  PRIMARY KEY (payout_id, lesson_id)
);

CREATE TABLE traffic_fines (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  vehicle_id     INTEGER NOT NULL REFERENCES vehicles(id),
  challan_no     TEXT UNIQUE,
  offence        TEXT,
  location       TEXT,
  offence_at     TEXT NOT NULL CHECK (datetime(offence_at) IS offence_at),
  amount_paise   INTEGER NOT NULL,
  due_on         TEXT,
  status         TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received','attributed','paid','disputed','waived')),
  lesson_id      INTEGER REFERENCES lessons(id),
  driver_user_id INTEGER REFERENCES users(id),
  paid_on        TEXT,
  paid_by        TEXT,
  recovered_from_instructor INTEGER NOT NULL DEFAULT 0 CHECK (recovered_from_instructor IN (0,1)),
  notes          TEXT,
  created_at     TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX ix_fines_vehicle ON traffic_fines (vehicle_id, offence_at);

-- ---------------------------------------------------------------------
-- 12. NOTIFICATIONS, REVIEWS, SHARING, AUDIT
-- ---------------------------------------------------------------------
CREATE TABLE notification_templates (
  code     TEXT NOT NULL,
  channel  TEXT NOT NULL CHECK (channel IN ('whatsapp','sms','email','push')),
  language TEXT NOT NULL DEFAULT 'en',
  subject  TEXT,
  body     TEXT NOT NULL,                  -- "Hi {{name}}, your lesson is tomorrow at {{time}}"
  PRIMARY KEY (code, channel, language)
);

CREATE TABLE notifications (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id       INTEGER REFERENCES users(id),
  learner_id    INTEGER REFERENCES learners(id),
  channel       TEXT NOT NULL CHECK (channel IN ('whatsapp','sms','email','push')),
  template_code TEXT NOT NULL,
  payload       TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(payload)),
  entity_type   TEXT,                      -- 'lesson' | 'vehicle_document' | 'licence_application' ...
  entity_id     INTEGER,
  scheduled_for TEXT NOT NULL DEFAULT (datetime('now')),
  sent_at       TEXT,
  status        TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','sent','delivered','failed','cancelled')),
  error         TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX ix_notifications_queue ON notifications (scheduled_for) WHERE status = 'queued';
-- one reminder per entity/template/recipient: makes reminder jobs safe to re-run
CREATE UNIQUE INDEX uq_notification_once
  ON notifications (template_code, channel, entity_type, entity_id, COALESCE(user_id, 0), COALESCE(learner_id, 0))
  WHERE entity_id IS NOT NULL AND status <> 'cancelled';

CREATE TABLE reviews (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  learner_id            INTEGER NOT NULL REFERENCES learners(id),
  enrollment_id         INTEGER REFERENCES enrollments(id),
  requested_at          TEXT NOT NULL DEFAULT (datetime('now')),
  submitted_at          TEXT,
  rating                INTEGER CHECK (rating BETWEEN 1 AND 5),
  comment               TEXT,
  is_public             INTEGER NOT NULL DEFAULT 0 CHECK (is_public IN (0,1)),
  google_review_clicked INTEGER NOT NULL DEFAULT 0 CHECK (google_review_clicked IN (0,1))
);

CREATE TABLE report_shares (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  token       TEXT NOT NULL UNIQUE,
  report_code TEXT NOT NULL,                -- 'income_summary' | 'fleet_costs' ...
  params      TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(params)),
  expires_at  TEXT NOT NULL,
  created_by  INTEGER NOT NULL REFERENCES users(id),
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE audit_log (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id    INTEGER REFERENCES users(id),
  action      TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id   INTEGER,
  changes     TEXT CHECK (changes IS NULL OR json_valid(changes)),
  at          TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX ix_audit_entity ON audit_log (entity_type, entity_id);

-- ---------------------------------------------------------------------
-- 13. VIEWS (dashboards, reminders, alerts)
-- ---------------------------------------------------------------------

-- Course countdown ("lesson 12 of 20"). Late cancels and no-shows still consume a lesson.
CREATE VIEW v_enrollment_progress AS
SELECT t.*, t.lessons_included - t.lessons_used AS lessons_remaining
FROM (
  SELECT e.id AS enrollment_id, e.learner_id, c.name AS course_name, e.status, e.lessons_included,
         COALESCE(SUM(CASE WHEN l.status IN ('completed','cancelled_late','no_show') AND l.is_extra = 0 AND l.kind IN ('driving','refresher') THEN 1 ELSE 0 END), 0) AS lessons_used,
         COALESCE(SUM(CASE WHEN l.status IN ('scheduled','confirmed') AND l.kind IN ('driving','refresher') THEN 1 ELSE 0 END), 0) AS lessons_booked_ahead,
         COALESCE(SUM(CASE WHEN l.is_extra = 1 AND l.status IN ('completed','cancelled_late','no_show') THEN 1 ELSE 0 END), 0) AS extra_lessons_taken
  FROM enrollments e
  JOIN courses c ON c.id = e.course_id
  LEFT JOIN lessons l ON l.enrollment_id = e.id
  GROUP BY e.id
) t;

-- Latest rating per skill per learner (reverse parking, hill start ...)
CREATE VIEW v_learner_skill_latest AS
SELECT learner_id, skill_id, skill_name, rating, comment, assessed_at, instructor_id
FROM (
  SELECT l.learner_id, s.skill_id, sk.name AS skill_name, s.rating, s.comment, l.start_at AS assessed_at, l.instructor_id,
         ROW_NUMBER() OVER (PARTITION BY l.learner_id, s.skill_id ORDER BY l.start_at DESC) AS rn
  FROM lesson_skill_scores s
  JOIN lessons l ON l.id = s.lesson_id
  JOIN skills sk ON sk.id = s.skill_id
) WHERE rn = 1;

-- Who is ready for the online learner's test: average of the last 3 practice attempts >= threshold
CREATE VIEW v_ll_test_readiness AS
WITH ranked AS (
  SELECT learner_id, score_pct,
         ROW_NUMBER() OVER (PARTITION BY learner_id ORDER BY submitted_at DESC) AS rn
  FROM practice_test_attempts WHERE submitted_at IS NOT NULL
)
SELECT learner_id, COUNT(*) AS attempts_considered, ROUND(AVG(score_pct), 1) AS avg_score_pct,
       (COUNT(*) >= 3 AND AVG(score_pct) >= COALESCE((SELECT CAST(value AS INTEGER) FROM school_settings WHERE key = 'ready_threshold_pct'), 80)) AS is_ready
FROM ranked WHERE rn <= 3 GROUP BY learner_id;

-- Learner's licence deadlines: expiring soon, expired, or test-eligible but no test booked
CREATE VIEW v_licence_alerts AS
SELECT la.id AS application_id, la.learner_id, la.stage, la.ll_expires_on, la.earliest_test_on,
       CAST(julianday(la.ll_expires_on) - julianday(date('now')) AS INTEGER) AS days_to_expiry,
       CASE
         WHEN la.ll_expires_on < date('now') THEN 'expired'
         WHEN la.ll_expires_on <= date('now', '+' || COALESCE((SELECT CAST(value AS INTEGER) FROM school_settings WHERE key = 'alert_days_before_expiry'), 30) || ' days') THEN 'expiring_soon'
         WHEN la.earliest_test_on <= date('now') AND la.stage = 'll_issued' THEN 'eligible_book_test'
       END AS alert
FROM licence_applications la
WHERE la.stage NOT IN ('dl_test_passed','dl_issued','closed')
  AND la.ll_issued_on IS NOT NULL
  AND (la.ll_expires_on <= date('now', '+' || COALESCE((SELECT CAST(value AS INTEGER) FROM school_settings WHERE key = 'alert_days_before_expiry'), 30) || ' days')
       OR (la.earliest_test_on <= date('now') AND la.stage = 'll_issued'));

-- Vehicle papers and services falling due
CREATE VIEW v_vehicle_alerts AS
SELECT v.id AS vehicle_id, v.fleet_no, 'document:' || d.doc_type AS item, d.expires_on AS due_on
FROM vehicles v JOIN vehicle_documents d ON d.vehicle_id = v.id
WHERE v.status <> 'retired'
  AND d.expires_on = (SELECT MAX(d2.expires_on) FROM vehicle_documents d2 WHERE d2.vehicle_id = d.vehicle_id AND d2.doc_type = d.doc_type)
  AND d.expires_on <= date('now', '+' || COALESCE((SELECT CAST(value AS INTEGER) FROM school_settings WHERE key = 'alert_days_before_expiry'), 30) || ' days')
UNION ALL
SELECT vehicle_id, fleet_no, 'service', due_on FROM (
  SELECT v.id AS vehicle_id, v.fleet_no,
         (SELECT m.next_due_on FROM vehicle_maintenance m
           WHERE m.vehicle_id = v.id AND m.status = 'done' AND m.next_due_on IS NOT NULL
           ORDER BY m.performed_on DESC LIMIT 1) AS due_on
  FROM vehicles v WHERE v.status <> 'retired'
) WHERE due_on IS NOT NULL AND due_on <= date('now', '+14 days');

-- Who could have been driving when a fine was issued
CREATE VIEW v_fine_suspects AS
SELECT f.id AS fine_id, f.challan_no, v.fleet_no, f.offence_at,
       l.id AS lesson_id, l.instructor_id, l.learner_id, NULL AS driver_user_id, 'lesson' AS source
FROM traffic_fines f
JOIN vehicles v ON v.id = f.vehicle_id
JOIN lessons l ON l.vehicle_id = f.vehicle_id
 AND l.status IN ('in_progress','completed') AND f.offence_at >= l.start_at AND f.offence_at < l.end_at
UNION ALL
SELECT f.id, f.challan_no, v.fleet_no, f.offence_at, NULL, NULL, NULL, u.driver_id, 'usage_log'
FROM traffic_fines f
JOIN vehicles v ON v.id = f.vehicle_id
JOIN vehicle_usage_log u ON u.vehicle_id = f.vehicle_id
 AND f.offence_at >= u.start_at AND f.offence_at < COALESCE(u.end_at, datetime(u.start_at, '+12 hours'));

-- Unpaid money (derived, never stored)
CREATE VIEW v_invoice_balance AS
SELECT i.id AS invoice_id, i.invoice_no, i.learner_id, i.issued_on, i.due_on, i.total_paise,
       COALESCE(SUM(CASE WHEN p.status = 'completed' THEN p.amount_paise ELSE 0 END), 0) AS paid_paise,
       i.total_paise - COALESCE(SUM(CASE WHEN p.status = 'completed' THEN p.amount_paise ELSE 0 END), 0) AS balance_paise
FROM invoices i LEFT JOIN payments p ON p.invoice_id = i.id
WHERE i.status NOT IN ('draft','void')
GROUP BY i.id;

CREATE VIEW v_learner_outstanding AS
SELECT b.learner_id, l.full_name, l.phone, SUM(b.balance_paise) AS outstanding_paise, MIN(b.due_on) AS oldest_due_on
FROM v_invoice_balance b JOIN learners l ON l.id = b.learner_id
WHERE b.balance_paise > 0 GROUP BY b.learner_id;

-- Income per course / item type / month (school's own income only: government fees excluded)
CREATE VIEW v_income_by_course_month AS
SELECT strftime('%Y-%m', i.issued_on) AS month, c.name AS course_name, ii.item_type,
       SUM(ii.taxable_paise) AS income_ex_gst_paise, SUM(ii.cgst_paise + ii.sgst_paise + ii.igst_paise) AS gst_collected_paise
FROM invoice_items ii
JOIN invoices i ON i.id = ii.invoice_id AND i.status NOT IN ('draft','void')
LEFT JOIN courses c ON c.id = ii.course_id
WHERE ii.is_government_fee = 0
GROUP BY 1, 2, 3;

-- Cash actually received, per IST day and method
CREATE VIEW v_collections_daily AS
SELECT date(received_at, '+330 minutes') AS day, method, SUM(amount_paise) AS collected_paise, COUNT(*) AS payments
FROM payments WHERE status = 'completed' GROUP BY 1, 2;

-- What each vehicle costs to run
CREATE VIEW v_vehicle_running_cost AS
SELECT vehicle_id, strftime('%Y-%m', cost_date) AS month, category, SUM(amount_paise) AS amount_paise
FROM (
  SELECT vehicle_id, performed_on AS cost_date, 'maintenance' AS category, cost_paise AS amount_paise FROM vehicle_maintenance WHERE status = 'done' AND cost_paise IS NOT NULL
  UNION ALL SELECT vehicle_id, date(filled_at, '+330 minutes'), 'fuel', cost_paise FROM fuel_logs
  UNION ALL SELECT vehicle_id, paid_on, 'fines', amount_paise FROM traffic_fines WHERE status = 'paid' AND paid_on IS NOT NULL
  UNION ALL SELECT vehicle_id, issued_on, 'insurance_and_papers', cost_paise FROM vehicle_documents WHERE cost_paise IS NOT NULL AND issued_on IS NOT NULL
) x WHERE cost_date IS NOT NULL GROUP BY 1, 2, 3;

-- Which cars keep breaking down
CREATE VIEW v_vehicle_reliability AS
SELECT v.id AS vehicle_id, v.fleet_no, COUNT(i.id) AS breakdowns_total,
       COALESCE(SUM(CASE WHEN i.reported_at >= datetime('now', '-90 days') THEN 1 ELSE 0 END), 0) AS breakdowns_90d,
       COALESCE(SUM(vm.cost_paise), 0) AS repair_cost_total_paise
FROM vehicles v
LEFT JOIN vehicle_incidents i ON i.vehicle_id = v.id AND i.kind = 'breakdown'
LEFT JOIN vehicle_maintenance vm ON vm.id = i.maintenance_id
GROUP BY v.id;

-- First-attempt pass rate of the driving test
CREATE VIEW v_first_attempt_pass_rate AS
SELECT strftime('%Y-%m', scheduled_at) AS month,
       SUM(CASE WHEN status = 'passed' THEN 1 ELSE 0 END) AS passed,
       SUM(CASE WHEN status IN ('passed','failed') THEN 1 ELSE 0 END) AS attempted,
       ROUND(100.0 * SUM(CASE WHEN status = 'passed' THEN 1 ELSE 0 END)
             / NULLIF(SUM(CASE WHEN status IN ('passed','failed') THEN 1 ELSE 0 END), 0), 1) AS pass_rate_pct
FROM rto_appointments WHERE appt_type = 'dl_test' AND attempt_no = 1 GROUP BY 1;

-- Enquiry -> learner conversion
CREATE VIEW v_enquiry_funnel AS
SELECT strftime('%Y-%m', created_at) AS month, source, COUNT(*) AS enquiries,
       SUM(CASE WHEN status = 'converted' THEN 1 ELSE 0 END) AS converted,
       ROUND(100.0 * SUM(CASE WHEN status = 'converted' THEN 1 ELSE 0 END) / COUNT(*), 1) AS conversion_pct
FROM enquiries GROUP BY 1, 2;

-- Instructor hours taught (basis for payouts)
CREATE VIEW v_instructor_hours AS
SELECT instructor_id, strftime('%Y-%m', start_at, '+330 minutes') AS month, COUNT(*) AS lessons,
       ROUND(SUM(CAST(strftime('%s', end_at) AS INTEGER) - CAST(strftime('%s', start_at) AS INTEGER)) / 3600.0, 2) AS hours
FROM lessons WHERE status = 'completed' AND instructor_id IS NOT NULL GROUP BY 1, 2;
