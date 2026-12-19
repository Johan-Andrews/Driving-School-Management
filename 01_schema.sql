-- =====================================================================
-- FirstGear Driving School Management System : PostgreSQL 14+ schema
-- Money = NUMERIC(12,2) in INR. Timestamps = timestamptz (store UTC,
-- display Asia/Kolkata). Dates (licence/RTO/document expiry) = DATE.
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS btree_gist;  -- exclusion constraints (no double-booking)
CREATE EXTENSION IF NOT EXISTS citext;      -- case-insensitive email
CREATE EXTENSION IF NOT EXISTS pg_trgm;     -- fast fuzzy learner search

-- ---------------------------------------------------------------------
-- 0. ENUMS
-- ---------------------------------------------------------------------
CREATE TYPE user_role          AS ENUM ('owner','office_staff','instructor','learner','guardian');
CREATE TYPE gender_t           AS ENUM ('female','male','other');
CREATE TYPE vehicle_type_t     AS ENUM ('scooter','car');
CREATE TYPE lead_source        AS ENUM ('call','walk_in','whatsapp','website','referral','other');
CREATE TYPE enquiry_status     AS ENUM ('new','contacted','trial_booked','trial_done','converted','lost');
CREATE TYPE learner_status     AS ENUM ('prospect','active','alumni','inactive');
CREATE TYPE doc_type           AS ENUM ('id_proof','address_proof','age_proof','photo','signature','medical_form','ll_copy','dl_copy','other');
CREATE TYPE pricing_model      AS ENUM ('package','per_lesson');
CREATE TYPE enrollment_status  AS ENUM ('pending','active','paused','completed','cancelled','expired');
CREATE TYPE lesson_kind        AS ENUM ('trial','driving','refresher','simulator','test_day');
CREATE TYPE lesson_status      AS ENUM ('scheduled','confirmed','in_progress','completed','cancelled','cancelled_late','no_show','rescheduled');
CREATE TYPE vehicle_status     AS ENUM ('available','in_service','broken_down','retired');
CREATE TYPE vehicle_doc_type   AS ENUM ('rc','insurance','puc','fitness','permit','other');
CREATE TYPE maintenance_kind   AS ENUM ('service','repair','tyres','inspection','other');
CREATE TYPE maintenance_status AS ENUM ('scheduled','in_progress','done','cancelled');
CREATE TYPE incident_kind      AS ENUM ('breakdown','accident','other');
CREATE TYPE fine_status        AS ENUM ('received','attributed','paid','disputed','waived');
CREATE TYPE licence_stage      AS ENUM ('documents_pending','documents_collected','ll_applied','ll_test_booked','ll_issued',
                                        'dl_test_booked','dl_test_failed','dl_test_passed','dl_issued','ll_expired','closed');
CREATE TYPE rto_appt_type      AS ENUM ('ll_test','dl_test');
CREATE TYPE rto_appt_status    AS ENUM ('booked','attended','passed','failed','no_show','rescheduled','cancelled');
CREATE TYPE invoice_status     AS ENUM ('draft','issued','partially_paid','paid','void');
CREATE TYPE invoice_item_type  AS ENUM ('course_fee','extra_lesson','refresher_lesson','licence_service_fee','government_fee','other');
CREATE TYPE payment_method     AS ENUM ('cash','card','upi','bank_transfer','cheque');
CREATE TYPE payment_status     AS ENUM ('pending','completed','failed','refunded');
CREATE TYPE notif_channel      AS ENUM ('whatsapp','sms','email','push');
CREATE TYPE notif_status       AS ENUM ('queued','sent','delivered','failed','cancelled');
CREATE TYPE time_off_type      AS ENUM ('leave','sick','training','other');
CREATE TYPE approval_status    AS ENUM ('pending','approved','rejected');

-- ---------------------------------------------------------------------
-- 1. SETTINGS, COUNTERS, HELPERS
-- ---------------------------------------------------------------------
-- Business rules live here, not in code (3-hour cancellation window, 30-day wait ...)
CREATE TABLE school_settings (
  key         text PRIMARY KEY,
  value       text NOT NULL,
  description text
);

CREATE TABLE document_counters (          -- gap-free invoice / receipt numbers per fiscal year
  name        text NOT NULL,
  fiscal_year text NOT NULL,
  last_value  integer NOT NULL DEFAULT 0,
  PRIMARY KEY (name, fiscal_year)
);

CREATE FUNCTION setting_int(p_key text, p_default int) RETURNS int
LANGUAGE sql STABLE AS $$
  SELECT COALESCE((SELECT value::int FROM school_settings WHERE key = p_key), p_default)
$$;

CREATE FUNCTION next_document_no(p_name text, p_prefix text, p_on date) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE y int := EXTRACT(YEAR FROM p_on)::int; fy text; n int;
BEGIN
  IF EXTRACT(MONTH FROM p_on) >= 4 THEN
    fy := y::text || '-' || lpad(((y + 1) % 100)::text, 2, '0');
  ELSE
    fy := (y - 1)::text || '-' || lpad((y % 100)::text, 2, '0');
  END IF;
  INSERT INTO document_counters (name, fiscal_year, last_value) VALUES (p_name, fy, 1)
  ON CONFLICT (name, fiscal_year) DO UPDATE SET last_value = document_counters.last_value + 1
  RETURNING last_value INTO n;
  RETURN p_prefix || '/' || fy || '/' || lpad(n::text, 5, '0');
END $$;

CREATE FUNCTION set_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at := now(); RETURN NEW; END $$;

-- ---------------------------------------------------------------------
-- 2. USERS & PEOPLE
-- ---------------------------------------------------------------------
CREATE TABLE users (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  role          user_role NOT NULL,
  full_name     text NOT NULL,
  email         citext UNIQUE,
  phone         text UNIQUE,
  password_hash text,                       -- NULL when login is phone-OTP only
  is_active     boolean NOT NULL DEFAULT true,
  last_login_at timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  CHECK (email IS NOT NULL OR phone IS NOT NULL)
);

CREATE SEQUENCE learner_code_seq;
CREATE TABLE learners (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  learner_code        text NOT NULL UNIQUE DEFAULT ('FG-' || to_char(now(),'YYYY') || '-' || lpad(nextval('learner_code_seq')::text, 5, '0')),
  user_id             bigint UNIQUE REFERENCES users(id),     -- created when they get app access
  status              learner_status NOT NULL DEFAULT 'prospect',
  full_name           text NOT NULL,
  date_of_birth       date,
  gender              gender_t,
  phone               text,
  whatsapp_phone      text,
  email               citext,
  occupation          text,                                   -- college student / office worker ...
  address_line        text,
  area                text,
  city                text DEFAULT 'Pune',
  pincode             text,
  pickup_address      text,                                   -- default pick-up point
  pickup_lat          numeric(9,6),
  pickup_lng          numeric(9,6),
  wants_vehicle       vehicle_type_t,                         -- what they want to learn
  has_learner_licence boolean NOT NULL DEFAULT false,
  prefers_female_instructor boolean NOT NULL DEFAULT false,
  preferred_slot_note text,                                   -- "before 8 AM, weekdays"
  emergency_contact_name  text,
  emergency_contact_phone text,
  notes               text,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_learners_phone ON learners (phone) WHERE phone IS NOT NULL;  -- dedupes walk-in vs call vs WhatsApp
CREATE INDEX ix_learners_name_trgm ON learners USING gin (full_name gin_trgm_ops);
CREATE INDEX ix_learners_status ON learners (status);

CREATE TABLE guardians (                                      -- the father paying for his 18-year-old
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    bigint UNIQUE REFERENCES users(id),
  full_name  text NOT NULL,
  phone      text,
  email      citext,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE learner_guardians (
  learner_id         bigint NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
  guardian_id        bigint NOT NULL REFERENCES guardians(id) ON DELETE CASCADE,
  relationship       text,
  is_payer           boolean NOT NULL DEFAULT true,
  can_view_progress  boolean NOT NULL DEFAULT true,
  PRIMARY KEY (learner_id, guardian_id)
);

-- Collected once, reused for every enrollment / licence application
CREATE TABLE learner_documents (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  learner_id  bigint NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
  doc_type    doc_type NOT NULL,
  doc_number  text,
  file_url    text NOT NULL,
  verified_by bigint REFERENCES users(id),
  verified_at timestamptz,
  expires_on  date,
  uploaded_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_learner_docs ON learner_documents (learner_id, doc_type);

-- ---------------------------------------------------------------------
-- 3. ENQUIRIES (lead funnel)
-- ---------------------------------------------------------------------
CREATE TABLE courses (
  id                    bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code                  text NOT NULL UNIQUE,
  name                  text NOT NULL,
  vehicle_type          vehicle_type_t NOT NULL,
  pricing               pricing_model NOT NULL DEFAULT 'package',
  price                 numeric(12,2) NOT NULL CHECK (price >= 0),   -- package price, or per-lesson price
  price_includes_gst    boolean NOT NULL DEFAULT true,
  gst_rate              numeric(5,2) NOT NULL DEFAULT 18.00,
  sac_code              text DEFAULT '999293',                       -- confirm with your CA
  lessons_included      integer CHECK (lessons_included > 0),        -- NULL for per_lesson
  lesson_minutes        integer NOT NULL CHECK (lesson_minutes > 0),
  extra_lesson_price    numeric(12,2),                               -- e.g. 450
  includes_pickup       boolean NOT NULL DEFAULT false,
  includes_theory       boolean NOT NULL DEFAULT false,
  simulator_sessions    integer NOT NULL DEFAULT 0,
  includes_licence_help boolean NOT NULL DEFAULT false,
  includes_rto_booking  boolean NOT NULL DEFAULT false,
  includes_test_day_car boolean NOT NULL DEFAULT false,
  is_active             boolean NOT NULL DEFAULT true,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE enquiries (
  id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  learner_id        bigint NOT NULL REFERENCES learners(id),   -- prospect learner row is created with the enquiry
  source            lead_source NOT NULL,
  interested_course bigint REFERENCES courses(id),
  status            enquiry_status NOT NULL DEFAULT 'new',
  assigned_to       bigint REFERENCES users(id),
  next_follow_up_at timestamptz,
  lost_reason       text,
  converted_at      timestamptz,
  created_by        bigint REFERENCES users(id),
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_enquiries_open ON enquiries (next_follow_up_at) WHERE status NOT IN ('converted','lost');

CREATE TABLE enquiry_notes (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  enquiry_id bigint NOT NULL REFERENCES enquiries(id) ON DELETE CASCADE,
  note       text NOT NULL,
  created_by bigint REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------
-- 4. INSTRUCTORS
-- ---------------------------------------------------------------------
CREATE TABLE instructors (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id         bigint NOT NULL UNIQUE REFERENCES users(id),
  employee_code   text UNIQUE,
  gender          gender_t NOT NULL,
  licence_number  text,
  licence_expires_on date,
  hired_on        date,
  is_active       boolean NOT NULL DEFAULT true,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE instructor_vehicle_types (       -- who can teach what
  instructor_id bigint NOT NULL REFERENCES instructors(id) ON DELETE CASCADE,
  vehicle_type  vehicle_type_t NOT NULL,
  PRIMARY KEY (instructor_id, vehicle_type)
);

CREATE TABLE instructor_shifts (               -- weekly pattern; ISO weekday 1=Mon..7=Sun
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  instructor_id bigint NOT NULL REFERENCES instructors(id) ON DELETE CASCADE,
  weekday       smallint NOT NULL CHECK (weekday BETWEEN 1 AND 7),
  start_time    time NOT NULL,
  end_time      time NOT NULL,
  label         text,                          -- 'morning' / 'evening'
  CHECK (start_time < end_time AND start_time >= '06:00' AND end_time <= '20:00')
);
CREATE INDEX ix_shifts_lookup ON instructor_shifts (instructor_id, weekday);

CREATE TABLE instructor_time_off (             -- sick calls, leave
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  instructor_id bigint NOT NULL REFERENCES instructors(id) ON DELETE CASCADE,
  kind          time_off_type NOT NULL DEFAULT 'leave',
  start_at      timestamptz NOT NULL,
  end_at        timestamptz NOT NULL,
  status        approval_status NOT NULL DEFAULT 'approved',
  reason        text,
  created_by    bigint REFERENCES users(id),
  created_at    timestamptz NOT NULL DEFAULT now(),
  CHECK (end_at > start_at)
);
CREATE INDEX ix_time_off ON instructor_time_off USING gist (instructor_id, tstzrange(start_at, end_at));

CREATE TABLE instructor_pay_rates (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  instructor_id  bigint NOT NULL REFERENCES instructors(id) ON DELETE CASCADE,
  rate_per_hour  numeric(10,2) NOT NULL CHECK (rate_per_hour >= 0),
  effective_from date NOT NULL,
  UNIQUE (instructor_id, effective_from)
);

-- ---------------------------------------------------------------------
-- 5. VEHICLES, PAPERS, COSTS, BREAKDOWNS, FINES
-- ---------------------------------------------------------------------
CREATE TABLE vehicles (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  fleet_no         text NOT NULL UNIQUE,                     -- 'Car 7'
  registration_no  text NOT NULL UNIQUE,
  vehicle_type     vehicle_type_t NOT NULL,
  make             text,
  model            text,
  manufacture_year smallint,
  transmission     text CHECK (transmission IN ('manual','automatic')),
  fuel_type        text CHECK (fuel_type IN ('petrol','diesel','cng','electric')),
  is_dual_control  boolean NOT NULL DEFAULT false,
  status           vehicle_status NOT NULL DEFAULT 'available',
  odometer_km      integer,
  purchased_on     date,
  purchase_cost    numeric(12,2),
  service_interval_km   integer DEFAULT 5000,
  service_interval_days integer DEFAULT 180,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CHECK (vehicle_type <> 'car' OR is_dual_control)           -- every school car must be dual-control
);

CREATE TABLE vehicle_documents (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  vehicle_id  bigint NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  doc_type    vehicle_doc_type NOT NULL,
  doc_number  text,
  provider    text,
  issued_on   date,
  expires_on  date,
  cost        numeric(12,2),                                  -- premium / fee, feeds running cost
  file_url    text,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_vehicle_docs_expiry ON vehicle_documents (expires_on);

CREATE TABLE vehicle_maintenance (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  vehicle_id   bigint NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  kind         maintenance_kind NOT NULL,
  status       maintenance_status NOT NULL DEFAULT 'scheduled',
  scheduled_on date,
  performed_on date,
  odometer_km  integer,
  vendor       text,
  description  text,
  cost         numeric(12,2) CHECK (cost >= 0),
  next_due_on  date,
  next_due_km  integer,
  created_by   bigint REFERENCES users(id),
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_maint_vehicle ON vehicle_maintenance (vehicle_id, status);

CREATE TABLE fuel_logs (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  vehicle_id  bigint NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  filled_at   timestamptz NOT NULL,
  litres      numeric(8,2) NOT NULL CHECK (litres > 0),
  cost        numeric(10,2) NOT NULL CHECK (cost >= 0),
  odometer_km integer,
  filled_by   bigint REFERENCES users(id)
);
CREATE INDEX ix_fuel_vehicle ON fuel_logs (vehicle_id, filled_at);

CREATE TABLE vehicle_incidents (                 -- "Car 7 won't start"
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  vehicle_id    bigint NOT NULL REFERENCES vehicles(id),
  kind          incident_kind NOT NULL DEFAULT 'breakdown',
  reported_by   bigint REFERENCES users(id),
  reported_at   timestamptz NOT NULL DEFAULT now(),
  description   text,
  resolved_at   timestamptz,
  maintenance_id bigint REFERENCES vehicle_maintenance(id)
);
CREATE INDEX ix_incidents_vehicle ON vehicle_incidents (vehicle_id, reported_at);

CREATE TABLE vehicle_downtime (                  -- blocks scheduling; open-ended while end_at is NULL
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  vehicle_id  bigint NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  start_at    timestamptz NOT NULL,
  end_at      timestamptz,
  reason      text,
  incident_id bigint REFERENCES vehicle_incidents(id),
  maintenance_id bigint REFERENCES vehicle_maintenance(id),
  CHECK (end_at IS NULL OR end_at > start_at)
);
CREATE INDEX ix_downtime ON vehicle_downtime USING gist (vehicle_id, tstzrange(start_at, COALESCE(end_at, 'infinity')));

CREATE TABLE vehicle_usage_log (                 -- non-lesson use (errands, RTO runs, service pick-up)
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  vehicle_id  bigint NOT NULL REFERENCES vehicles(id),
  driver_id   bigint NOT NULL REFERENCES users(id),
  start_at    timestamptz NOT NULL,
  end_at      timestamptz,
  purpose     text
);

-- ---------------------------------------------------------------------
-- 6. ENROLLMENTS
-- ---------------------------------------------------------------------
CREATE TABLE enrollments (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  learner_id          bigint NOT NULL REFERENCES learners(id),
  course_id           bigint NOT NULL REFERENCES courses(id),
  status              enrollment_status NOT NULL DEFAULT 'pending',
  enrolled_on         date NOT NULL DEFAULT current_date,
  starts_on           date,
  ends_on             date,
  -- prices are SNAPSHOTS so later price changes never alter old enrollments
  fee_agreed          numeric(12,2) NOT NULL,
  discount            numeric(12,2) NOT NULL DEFAULT 0,
  lessons_included    integer,                                -- snapshot of course; NULL for per-lesson refresher
  extra_lesson_price  numeric(12,2),
  primary_instructor_id bigint REFERENCES instructors(id),    -- default only; any instructor may teach
  pickup_required     boolean NOT NULL DEFAULT false,
  pickup_address      text,
  terms_version       text,
  signed_at           timestamptz,                            -- e-signature on phone
  signature_file_url  text,
  signed_ip           inet,
  enrolled_by         bigint REFERENCES users(id),
  notes               text,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_enrollments_learner ON enrollments (learner_id, status);

-- ---------------------------------------------------------------------
-- 7. LESSON SCHEDULING (the heart of the system)
-- ---------------------------------------------------------------------
CREATE TABLE simulator_stations (
  id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name      text NOT NULL UNIQUE,
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE lessons (
  id                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  learner_id         bigint NOT NULL REFERENCES learners(id),
  enrollment_id      bigint REFERENCES enrollments(id),       -- NULL for trial lessons
  kind               lesson_kind NOT NULL DEFAULT 'driving',
  instructor_id      bigint REFERENCES instructors(id),
  vehicle_id         bigint REFERENCES vehicles(id),
  simulator_station_id bigint REFERENCES simulator_stations(id),
  start_at           timestamptz NOT NULL,
  end_at             timestamptz NOT NULL,
  status             lesson_status NOT NULL DEFAULT 'scheduled',
  is_extra           boolean NOT NULL DEFAULT false,          -- beyond the course quota -> billed at extra price
  pickup_required    boolean NOT NULL DEFAULT false,
  pickup_address     text,
  pickup_lat         numeric(9,6),
  pickup_lng         numeric(9,6),
  booked_by          bigint REFERENCES users(id),
  rescheduled_from_id bigint REFERENCES lessons(id),
  cancelled_at       timestamptz,
  cancelled_by       bigint REFERENCES users(id),
  cancel_reason      text,
  reminder_sent_at   timestamptz,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  CHECK (end_at > start_at),
  -- all lessons inside 6 AM - 8 PM IST on a single day
  CHECK ((start_at AT TIME ZONE 'Asia/Kolkata')::date = (end_at AT TIME ZONE 'Asia/Kolkata')::date),
  CHECK ((start_at AT TIME ZONE 'Asia/Kolkata')::time >= '06:00' AND (end_at AT TIME ZONE 'Asia/Kolkata')::time <= '20:00'),
  CHECK (kind = 'simulator' OR instructor_id IS NOT NULL OR status IN ('cancelled','cancelled_late')),
  CHECK (status NOT IN ('cancelled','cancelled_late') OR cancelled_at IS NOT NULL)
);

-- HARD GUARANTEE: no two live lessons share an instructor, a vehicle, a simulator or a learner at the same time.
-- (A cancelled / late-cancelled / rescheduled lesson frees the slot but still counts toward the course.)
ALTER TABLE lessons ADD CONSTRAINT no_instructor_overlap EXCLUDE USING gist
  (instructor_id WITH =, tstzrange(start_at, end_at, '[)') WITH &&)
  WHERE (status IN ('scheduled','confirmed','in_progress','completed','no_show'));
ALTER TABLE lessons ADD CONSTRAINT no_vehicle_overlap EXCLUDE USING gist
  (vehicle_id WITH =, tstzrange(start_at, end_at, '[)') WITH &&)
  WHERE (status IN ('scheduled','confirmed','in_progress','completed','no_show'));
ALTER TABLE lessons ADD CONSTRAINT no_simulator_overlap EXCLUDE USING gist
  (simulator_station_id WITH =, tstzrange(start_at, end_at, '[)') WITH &&)
  WHERE (status IN ('scheduled','confirmed','in_progress','completed','no_show'));
ALTER TABLE lessons ADD CONSTRAINT no_learner_overlap EXCLUDE USING gist
  (learner_id WITH =, tstzrange(start_at, end_at, '[)') WITH &&)
  WHERE (status IN ('scheduled','confirmed','in_progress','completed','no_show'));

CREATE INDEX ix_lessons_day        ON lessons (start_at);
CREATE INDEX ix_lessons_learner    ON lessons (learner_id, start_at);
CREATE INDEX ix_lessons_instructor ON lessons (instructor_id, start_at);
CREATE INDEX ix_lessons_vehicle    ON lessons (vehicle_id, start_at);
CREATE INDEX ix_lessons_enrollment ON lessons (enrollment_id);

-- Audit trail for every move / reassignment (breakdown, sick instructor, learner reschedule)
CREATE TABLE lesson_change_log (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  lesson_id   bigint NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  change_type text NOT NULL,                  -- rescheduled | instructor_changed | vehicle_changed | cancelled
  old_values  jsonb,
  new_values  jsonb,
  reason      text,
  incident_id bigint REFERENCES vehicle_incidents(id),
  changed_by  bigint REFERENCES users(id),
  changed_at  timestamptz NOT NULL DEFAULT now()
);

-- Business-rule validation that EXCLUDE constraints cannot express
CREATE FUNCTION trg_lesson_validate() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v       vehicles%ROWTYPE;
  l_start timestamp;
  l_end   timestamp;
  rng     tstzrange := tstzrange(NEW.start_at, NEW.end_at, '[)');
BEGIN
  IF NEW.status NOT IN ('scheduled','confirmed') THEN RETURN NEW; END IF;
  l_start := NEW.start_at AT TIME ZONE 'Asia/Kolkata';
  l_end   := NEW.end_at   AT TIME ZONE 'Asia/Kolkata';

  IF NEW.instructor_id IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM instructor_time_off t
               WHERE t.instructor_id = NEW.instructor_id AND t.status = 'approved'
                 AND tstzrange(t.start_at, t.end_at) && rng) THEN
      RAISE EXCEPTION 'Instructor % is on leave at that time', NEW.instructor_id USING ERRCODE = '23P01';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM instructor_shifts s
                   WHERE s.instructor_id = NEW.instructor_id
                     AND s.weekday = EXTRACT(ISODOW FROM l_start)
                     AND s.start_time <= l_start::time AND s.end_time >= l_end::time) THEN
      RAISE EXCEPTION 'Instructor % is not on shift at that time', NEW.instructor_id USING ERRCODE = '23P01';
    END IF;
  END IF;

  IF NEW.vehicle_id IS NOT NULL THEN
    SELECT * INTO v FROM vehicles WHERE id = NEW.vehicle_id;
    IF v.status = 'retired' THEN
      RAISE EXCEPTION 'Vehicle % is retired', v.fleet_no USING ERRCODE = '23P01';
    END IF;
    IF EXISTS (SELECT 1 FROM vehicle_downtime d
               WHERE d.vehicle_id = NEW.vehicle_id
                 AND tstzrange(d.start_at, COALESCE(d.end_at, 'infinity')) && rng) THEN
      RAISE EXCEPTION 'Vehicle % is unavailable (service/breakdown)', v.fleet_no USING ERRCODE = '23P01';
    END IF;
    IF NEW.instructor_id IS NOT NULL AND NOT EXISTS (
         SELECT 1 FROM instructor_vehicle_types i
         WHERE i.instructor_id = NEW.instructor_id AND i.vehicle_type = v.vehicle_type) THEN
      RAISE EXCEPTION 'Instructor % is not certified for %', NEW.instructor_id, v.vehicle_type USING ERRCODE = '23P01';
    END IF;
    IF EXISTS (SELECT 1 FROM vehicle_documents vd
               WHERE vd.vehicle_id = NEW.vehicle_id AND vd.doc_type = 'insurance'
               GROUP BY vd.vehicle_id HAVING max(vd.expires_on) < (l_start::date)) THEN
      RAISE EXCEPTION 'Vehicle % has expired insurance', v.fleet_no USING ERRCODE = '23P01';
    END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER lessons_validate BEFORE INSERT OR UPDATE OF instructor_id, vehicle_id, start_at, end_at, status
  ON lessons FOR EACH ROW EXECUTE FUNCTION trg_lesson_validate();

-- Group theory classes (road-signs class etc.)
CREATE TABLE class_sessions (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title         text NOT NULL,
  vehicle_type  vehicle_type_t,
  instructor_id bigint REFERENCES instructors(id),
  start_at      timestamptz NOT NULL,
  end_at        timestamptz NOT NULL,
  room          text,
  capacity      integer NOT NULL DEFAULT 20,
  CHECK (end_at > start_at)
);
CREATE TABLE class_attendance (
  class_session_id bigint NOT NULL REFERENCES class_sessions(id) ON DELETE CASCADE,
  learner_id       bigint NOT NULL REFERENCES learners(id),
  enrollment_id    bigint REFERENCES enrollments(id),
  attended         boolean,
  PRIMARY KEY (class_session_id, learner_id)
);

-- ---------------------------------------------------------------------
-- 8. PROGRESS TRACKING
-- ---------------------------------------------------------------------
CREATE TABLE skills (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code          text NOT NULL UNIQUE,
  name          text NOT NULL,
  category      text,
  vehicle_type  vehicle_type_t,               -- NULL = applies to both
  sort_order    integer NOT NULL DEFAULT 0,
  is_active     boolean NOT NULL DEFAULT true
);

CREATE TABLE lesson_notes (
  lesson_id      bigint PRIMARY KEY REFERENCES lessons(id) ON DELETE CASCADE,
  instructor_id  bigint NOT NULL REFERENCES instructors(id),
  summary        text,                         -- what was practised
  overall_rating smallint CHECK (overall_rating BETWEEN 1 AND 5),
  homework       text,
  private_note   text,                         -- visible to staff only, not parent/learner
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE lesson_skill_scores (
  lesson_id bigint NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  skill_id  bigint NOT NULL REFERENCES skills(id),
  rating    smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),   -- 1 = needs work, 5 = test-ready
  comment   text,
  PRIMARY KEY (lesson_id, skill_id)
);

-- ---------------------------------------------------------------------
-- 9. THEORY / LEARNER'S LICENCE PRACTICE TESTS
-- ---------------------------------------------------------------------
CREATE TABLE questions (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  category      text NOT NULL,                  -- road_signs | rules | safety
  vehicle_type  vehicle_type_t,
  language      text NOT NULL DEFAULT 'en',     -- en | mr | hi
  body          text NOT NULL,
  image_url     text,
  explanation   text,
  is_active     boolean NOT NULL DEFAULT true
);
CREATE TABLE question_options (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  question_id bigint NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  body        text NOT NULL,
  is_correct  boolean NOT NULL DEFAULT false
);
CREATE UNIQUE INDEX uq_one_correct_option ON question_options (question_id) WHERE is_correct;

CREATE TABLE practice_test_attempts (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  learner_id    bigint NOT NULL REFERENCES learners(id),
  started_at    timestamptz NOT NULL DEFAULT now(),
  submitted_at  timestamptz,
  total_questions integer NOT NULL,
  correct_count integer,
  score_pct     numeric(5,2),
  language      text NOT NULL DEFAULT 'en'
);
CREATE INDEX ix_attempts_learner ON practice_test_attempts (learner_id, submitted_at DESC);

CREATE TABLE practice_attempt_answers (
  attempt_id         bigint NOT NULL REFERENCES practice_test_attempts(id) ON DELETE CASCADE,
  question_id        bigint NOT NULL REFERENCES questions(id),
  selected_option_id bigint REFERENCES question_options(id),
  is_correct         boolean,
  PRIMARY KEY (attempt_id, question_id)
);

-- ---------------------------------------------------------------------
-- 10. LICENCE & RTO TRACKING
-- ---------------------------------------------------------------------
CREATE TABLE licence_applications (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  learner_id       bigint NOT NULL REFERENCES learners(id),
  enrollment_id    bigint REFERENCES enrollments(id),
  stage            licence_stage NOT NULL DEFAULT 'documents_pending',
  rto_office       text DEFAULT 'Pune RTO',
  application_no   text,
  ll_number        text,
  ll_issued_on     date,
  ll_expires_on    date,        -- auto: issue + 6 months
  earliest_test_on date,        -- auto: issue + 30 days
  dl_number        text,
  dl_issued_on     date,
  notes            text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_licence_expiry ON licence_applications (ll_expires_on) WHERE stage NOT IN ('dl_test_passed','dl_issued','closed');

CREATE FUNCTION trg_licence_dates() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.ll_issued_on IS NOT NULL THEN
    NEW.earliest_test_on := NEW.ll_issued_on + setting_int('ll_min_wait_days', 30);
    NEW.ll_expires_on    := (NEW.ll_issued_on + make_interval(months => setting_int('ll_validity_months', 6)))::date;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER licence_dates BEFORE INSERT OR UPDATE OF ll_issued_on ON licence_applications
  FOR EACH ROW EXECUTE FUNCTION trg_licence_dates();

CREATE TABLE licence_stage_history (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  application_id bigint NOT NULL REFERENCES licence_applications(id) ON DELETE CASCADE,
  from_stage     licence_stage,
  to_stage       licence_stage NOT NULL,
  changed_by     bigint REFERENCES users(id),
  changed_at     timestamptz NOT NULL DEFAULT now(),
  note           text
);

CREATE TABLE rto_appointments (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  application_id bigint NOT NULL REFERENCES licence_applications(id) ON DELETE CASCADE,
  appt_type      rto_appt_type NOT NULL,
  attempt_no     smallint NOT NULL DEFAULT 1,
  scheduled_at   timestamptz NOT NULL,
  booking_ref    text,
  status         rto_appt_status NOT NULL DEFAULT 'booked',
  test_lesson_id bigint REFERENCES lessons(id),     -- the 'test_day' lesson that reserves instructor + car
  fee_amount     numeric(10,2),
  result_at      timestamptz,
  fail_reason    text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (application_id, appt_type, attempt_no)
);

-- Driving test cannot be before the 30-day wait or after the learner's licence expires
CREATE FUNCTION trg_rto_validate() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE a licence_applications%ROWTYPE; d date := (NEW.scheduled_at AT TIME ZONE 'Asia/Kolkata')::date;
BEGIN
  IF NEW.appt_type = 'dl_test' AND NEW.status = 'booked' THEN
    SELECT * INTO a FROM licence_applications WHERE id = NEW.application_id;
    IF a.ll_issued_on IS NULL THEN
      RAISE EXCEPTION 'Learner licence not issued yet' USING ERRCODE = '23514';
    END IF;
    IF d < a.earliest_test_on THEN
      RAISE EXCEPTION 'Test date % is before the earliest allowed date %', d, a.earliest_test_on USING ERRCODE = '23514';
    END IF;
    IF d > a.ll_expires_on THEN
      RAISE EXCEPTION 'Test date % is after the learner licence expires on %', d, a.ll_expires_on USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER rto_validate BEFORE INSERT OR UPDATE OF scheduled_at, status ON rto_appointments
  FOR EACH ROW EXECUTE FUNCTION trg_rto_validate();

-- ---------------------------------------------------------------------
-- 11. BILLING & PAYMENTS
-- ---------------------------------------------------------------------
CREATE TABLE invoices (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  invoice_no      text NOT NULL UNIQUE,                 -- from next_document_no('invoice','FG',date)
  learner_id      bigint NOT NULL REFERENCES learners(id),
  guardian_id     bigint REFERENCES guardians(id),      -- bill addressed to the parent, if so
  enrollment_id   bigint REFERENCES enrollments(id),
  issued_on       date NOT NULL DEFAULT current_date,
  due_on          date,
  status          invoice_status NOT NULL DEFAULT 'draft',
  bill_to_name    text NOT NULL,
  bill_to_gstin   text,
  place_of_supply text DEFAULT 'Maharashtra',
  taxable_total   numeric(12,2) NOT NULL DEFAULT 0,
  gst_total       numeric(12,2) NOT NULL DEFAULT 0,
  government_fees_total numeric(12,2) NOT NULL DEFAULT 0,   -- shown separately, no GST
  total_amount    numeric(12,2) NOT NULL DEFAULT 0,
  notes           text,
  created_by      bigint REFERENCES users(id),
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_invoices_learner ON invoices (learner_id);

CREATE TABLE invoice_items (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  invoice_id       bigint NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  item_type        invoice_item_type NOT NULL,
  description      text NOT NULL,
  course_id        bigint REFERENCES courses(id),       -- for income-per-course reports
  lesson_id        bigint REFERENCES lessons(id),       -- extra / refresher lessons
  quantity         numeric(8,2) NOT NULL DEFAULT 1,
  unit_price       numeric(12,2) NOT NULL,              -- before GST
  discount         numeric(12,2) NOT NULL DEFAULT 0,
  is_government_fee boolean NOT NULL DEFAULT false,     -- pass-through, outside GST
  sac_code         text,
  gst_rate         numeric(5,2) NOT NULL DEFAULT 0,
  taxable_amount   numeric(12,2) NOT NULL,
  cgst             numeric(12,2) NOT NULL DEFAULT 0,
  sgst             numeric(12,2) NOT NULL DEFAULT 0,
  igst             numeric(12,2) NOT NULL DEFAULT 0,
  line_total       numeric(12,2) NOT NULL,
  CHECK (NOT is_government_fee OR (gst_rate = 0 AND cgst = 0 AND sgst = 0 AND igst = 0))
);
CREATE INDEX ix_invoice_items_invoice ON invoice_items (invoice_id);

CREATE TABLE payment_schedule (                        -- "half on joining, rest before the test"
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  invoice_id    bigint NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  label         text NOT NULL,
  amount        numeric(12,2) NOT NULL CHECK (amount > 0),
  due_on        date,
  due_milestone text                                    -- e.g. 'before_dl_test' -> due 7 days before RTO appointment
);

CREATE TABLE payments (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  receipt_no    text UNIQUE,
  invoice_id    bigint NOT NULL REFERENCES invoices(id),
  learner_id    bigint NOT NULL REFERENCES learners(id),
  amount        numeric(12,2) NOT NULL CHECK (amount > 0),
  method        payment_method NOT NULL,
  status        payment_status NOT NULL DEFAULT 'completed',
  reference_no  text,                                   -- UPI txn id / card slip no
  received_at   timestamptz NOT NULL DEFAULT now(),
  received_by   bigint REFERENCES users(id),
  notes         text
);
CREATE INDEX ix_payments_invoice ON payments (invoice_id);
CREATE INDEX ix_payments_date    ON payments (received_at);

CREATE TABLE refunds (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  payment_id  bigint NOT NULL REFERENCES payments(id),
  amount      numeric(12,2) NOT NULL CHECK (amount > 0),
  reason      text,
  refunded_at timestamptz NOT NULL DEFAULT now(),
  refunded_by bigint REFERENCES users(id)
);

CREATE TABLE instructor_payouts (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  instructor_id bigint NOT NULL REFERENCES instructors(id),
  period_start  date NOT NULL,
  period_end    date NOT NULL,
  total_minutes integer NOT NULL DEFAULT 0,
  gross_amount  numeric(12,2) NOT NULL DEFAULT 0,
  deductions    numeric(12,2) NOT NULL DEFAULT 0,
  net_amount    numeric(12,2) NOT NULL DEFAULT 0,
  status        text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','approved','paid')),
  paid_on       date,
  UNIQUE (instructor_id, period_start, period_end)
);
CREATE TABLE instructor_payout_lines (
  payout_id bigint NOT NULL REFERENCES instructor_payouts(id) ON DELETE CASCADE,
  lesson_id bigint NOT NULL UNIQUE REFERENCES lessons(id),   -- a lesson is paid only once
  minutes   integer NOT NULL,
  amount    numeric(10,2) NOT NULL,
  PRIMARY KEY (payout_id, lesson_id)
);

-- Traffic fines (needs lessons + usage log, so defined here)
CREATE TABLE traffic_fines (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  vehicle_id    bigint NOT NULL REFERENCES vehicles(id),
  challan_no    text UNIQUE,
  offence       text,
  location      text,
  offence_at    timestamptz NOT NULL,
  amount        numeric(10,2) NOT NULL,
  due_on        date,
  status        fine_status NOT NULL DEFAULT 'received',
  lesson_id     bigint REFERENCES lessons(id),          -- resolved driver (via lesson)...
  driver_user_id bigint REFERENCES users(id),           -- ...or via usage log / manual
  paid_on       date,
  paid_by       text,
  recovered_from_instructor boolean NOT NULL DEFAULT false,
  notes         text,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_fines_vehicle ON traffic_fines (vehicle_id, offence_at);

-- ---------------------------------------------------------------------
-- 12. NOTIFICATIONS, REVIEWS, SHARING, AUDIT
-- ---------------------------------------------------------------------
CREATE TABLE notification_templates (
  code     text NOT NULL,
  channel  notif_channel NOT NULL,
  language text NOT NULL DEFAULT 'en',
  subject  text,
  body     text NOT NULL,                  -- "Hi {{name}}, your lesson is tomorrow at {{time}}"
  PRIMARY KEY (code, channel, language)
);

CREATE TABLE notifications (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id        bigint REFERENCES users(id),
  learner_id     bigint REFERENCES learners(id),
  channel        notif_channel NOT NULL,
  template_code  text NOT NULL,
  payload        jsonb NOT NULL DEFAULT '{}',
  entity_type    text,                      -- 'lesson' | 'vehicle_document' | 'licence_application' ...
  entity_id      bigint,
  scheduled_for  timestamptz NOT NULL DEFAULT now(),
  sent_at        timestamptz,
  status         notif_status NOT NULL DEFAULT 'queued',
  error          text,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_notifications_queue ON notifications (scheduled_for) WHERE status = 'queued';
-- one reminder per entity/template/recipient: makes the reminder job safely re-runnable
CREATE UNIQUE INDEX uq_notification_once ON notifications (template_code, channel, entity_type, entity_id, COALESCE(user_id, 0), COALESCE(learner_id, 0))
  WHERE entity_id IS NOT NULL AND status <> 'cancelled';

CREATE TABLE reviews (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  learner_id    bigint NOT NULL REFERENCES learners(id),
  enrollment_id bigint REFERENCES enrollments(id),
  requested_at  timestamptz NOT NULL DEFAULT now(),
  submitted_at  timestamptz,
  rating        smallint CHECK (rating BETWEEN 1 AND 5),
  comment       text,
  is_public     boolean NOT NULL DEFAULT false,
  google_review_clicked boolean NOT NULL DEFAULT false
);

CREATE TABLE report_shares (                -- owner shares dashboard numbers via link / WhatsApp
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  token       text NOT NULL UNIQUE,
  report_code text NOT NULL,                -- 'income_summary' | 'fleet_costs' ...
  params      jsonb NOT NULL DEFAULT '{}',
  expires_at  timestamptz NOT NULL,
  created_by  bigint NOT NULL REFERENCES users(id),
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE audit_log (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id    bigint REFERENCES users(id),
  action      text NOT NULL,
  entity_type text NOT NULL,
  entity_id   bigint,
  changes     jsonb,
  at          timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_audit_entity ON audit_log (entity_type, entity_id);

-- auto-maintain updated_at
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['users','learners','courses','enquiries','instructors','vehicles','enrollments','lessons','licence_applications','invoices']
  LOOP
    EXECUTE format('CREATE TRIGGER set_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION set_updated_at()', t);
  END LOOP;
END $$;

-- ---------------------------------------------------------------------
-- 13. VIEWS (dashboards, reminders, alerts)
-- ---------------------------------------------------------------------

-- Course countdown: "lesson 12 of 20". Late cancels and no-shows still consume a lesson.
CREATE VIEW v_enrollment_progress AS
SELECT e.id AS enrollment_id, e.learner_id, c.name AS course_name, e.status,
       e.lessons_included,
       COUNT(*) FILTER (WHERE l.status IN ('completed','cancelled_late','no_show') AND NOT l.is_extra AND l.kind IN ('driving','refresher')) AS lessons_used,
       e.lessons_included - COUNT(*) FILTER (WHERE l.status IN ('completed','cancelled_late','no_show') AND NOT l.is_extra AND l.kind IN ('driving','refresher')) AS lessons_remaining,
       COUNT(*) FILTER (WHERE l.status IN ('scheduled','confirmed') AND l.kind IN ('driving','refresher')) AS lessons_booked_ahead,
       COUNT(*) FILTER (WHERE l.is_extra AND l.status IN ('completed','cancelled_late','no_show')) AS extra_lessons_taken
FROM enrollments e
JOIN courses c ON c.id = e.course_id
LEFT JOIN lessons l ON l.enrollment_id = e.id
GROUP BY e.id, c.name;

-- Latest rating per skill per learner (reverse parking, hill start ...) for the progress screen
CREATE VIEW v_learner_skill_latest AS
SELECT DISTINCT ON (l.learner_id, s.skill_id)
       l.learner_id, s.skill_id, sk.name AS skill_name, s.rating, s.comment, l.start_at AS assessed_at, l.instructor_id
FROM lesson_skill_scores s
JOIN lessons l ON l.id = s.lesson_id
JOIN skills sk ON sk.id = s.skill_id
ORDER BY l.learner_id, s.skill_id, l.start_at DESC;

-- Who is ready for the online learner's test: average of last 3 practice attempts >= threshold
CREATE VIEW v_ll_test_readiness AS
WITH ranked AS (
  SELECT learner_id, score_pct,
         ROW_NUMBER() OVER (PARTITION BY learner_id ORDER BY submitted_at DESC) AS rn
  FROM practice_test_attempts WHERE submitted_at IS NOT NULL
)
SELECT learner_id, COUNT(*) AS attempts_considered, ROUND(AVG(score_pct),1) AS avg_score_pct,
       (COUNT(*) >= 3 AND AVG(score_pct) >= setting_int('ready_threshold_pct', 80)) AS is_ready
FROM ranked WHERE rn <= 3 GROUP BY learner_id;

-- Licence deadlines: expiring learner's licences, and learners who can now book a test but haven't
CREATE VIEW v_licence_alerts AS
SELECT la.id AS application_id, la.learner_id, la.stage, la.ll_expires_on, la.earliest_test_on,
       la.ll_expires_on - current_date AS days_to_expiry,
       CASE
         WHEN la.ll_expires_on < current_date THEN 'expired'
         WHEN la.ll_expires_on <= current_date + setting_int('alert_days_before_expiry', 30) THEN 'expiring_soon'
         WHEN la.earliest_test_on <= current_date AND la.stage = 'll_issued' THEN 'eligible_book_test'
       END AS alert
FROM licence_applications la
WHERE la.stage NOT IN ('dl_test_passed','dl_issued','closed')
  AND la.ll_issued_on IS NOT NULL
  AND (la.ll_expires_on <= current_date + setting_int('alert_days_before_expiry', 30)
       OR (la.earliest_test_on <= current_date AND la.stage = 'll_issued'));

-- Vehicle papers and services falling due
CREATE VIEW v_vehicle_alerts AS
SELECT v.id AS vehicle_id, v.fleet_no, 'document:' || d.doc_type AS item, d.expires_on AS due_on
FROM vehicles v JOIN vehicle_documents d ON d.vehicle_id = v.id
WHERE v.status <> 'retired'
  AND d.expires_on = (SELECT MAX(d2.expires_on) FROM vehicle_documents d2 WHERE d2.vehicle_id = d.vehicle_id AND d2.doc_type = d.doc_type)
  AND d.expires_on <= current_date + setting_int('alert_days_before_expiry', 30)
UNION ALL
SELECT v.id, v.fleet_no, 'service', m.next_due_on
FROM vehicles v JOIN LATERAL (
  SELECT next_due_on FROM vehicle_maintenance
  WHERE vehicle_id = v.id AND status = 'done' AND next_due_on IS NOT NULL
  ORDER BY performed_on DESC LIMIT 1) m ON true
WHERE v.status <> 'retired' AND m.next_due_on <= current_date + 14;

-- Who could have been driving when a fine was issued
CREATE VIEW v_fine_suspects AS
SELECT f.id AS fine_id, f.challan_no, v.fleet_no, f.offence_at,
       l.id AS lesson_id, l.instructor_id, l.learner_id, NULL::bigint AS driver_user_id, 'lesson' AS source
FROM traffic_fines f
JOIN vehicles v ON v.id = f.vehicle_id
JOIN lessons l ON l.vehicle_id = f.vehicle_id
 AND l.status IN ('in_progress','completed') AND f.offence_at >= l.start_at AND f.offence_at < l.end_at
UNION ALL
SELECT f.id, f.challan_no, v.fleet_no, f.offence_at, NULL, NULL, NULL, u.driver_id, 'usage_log'
FROM traffic_fines f
JOIN vehicles v ON v.id = f.vehicle_id
JOIN vehicle_usage_log u ON u.vehicle_id = f.vehicle_id
 AND f.offence_at >= u.start_at AND f.offence_at < COALESCE(u.end_at, u.start_at + interval '12 hours');

-- Unpaid money
CREATE VIEW v_invoice_balance AS
SELECT i.id AS invoice_id, i.invoice_no, i.learner_id, i.issued_on, i.due_on, i.total_amount,
       COALESCE(SUM(p.amount) FILTER (WHERE p.status = 'completed'), 0) AS paid_amount,
       i.total_amount - COALESCE(SUM(p.amount) FILTER (WHERE p.status = 'completed'), 0) AS balance
FROM invoices i LEFT JOIN payments p ON p.invoice_id = i.id
WHERE i.status NOT IN ('draft','void')
GROUP BY i.id;

CREATE VIEW v_learner_outstanding AS
SELECT b.learner_id, l.full_name, l.phone, SUM(b.balance) AS outstanding, MIN(b.due_on) AS oldest_due_on
FROM v_invoice_balance b JOIN learners l ON l.id = b.learner_id
WHERE b.balance > 0 GROUP BY b.learner_id, l.full_name, l.phone;

-- Income per course / item type / month (school's own income only: government fees excluded)
CREATE VIEW v_income_by_course_month AS
SELECT date_trunc('month', i.issued_on)::date AS month, c.name AS course_name, ii.item_type,
       SUM(ii.taxable_amount) AS income_ex_gst, SUM(ii.cgst + ii.sgst + ii.igst) AS gst_collected
FROM invoice_items ii
JOIN invoices i ON i.id = ii.invoice_id AND i.status NOT IN ('draft','void')
LEFT JOIN courses c ON c.id = ii.course_id
WHERE NOT ii.is_government_fee
GROUP BY 1, 2, 3;

-- Cash actually received, per day and method
CREATE VIEW v_collections_daily AS
SELECT (received_at AT TIME ZONE 'Asia/Kolkata')::date AS day, method, SUM(amount) AS collected, COUNT(*) AS payments
FROM payments WHERE status = 'completed' GROUP BY 1, 2;

-- What each vehicle costs to run
CREATE VIEW v_vehicle_running_cost AS
SELECT vehicle_id, date_trunc('month', cost_date)::date AS month, category, SUM(amount) AS amount
FROM (
  SELECT vehicle_id, performed_on AS cost_date, 'maintenance' AS category, cost AS amount FROM vehicle_maintenance WHERE status = 'done' AND cost IS NOT NULL
  UNION ALL SELECT vehicle_id, filled_at::date, 'fuel', cost FROM fuel_logs
  UNION ALL SELECT vehicle_id, paid_on, 'fines', amount FROM traffic_fines WHERE status = 'paid' AND paid_on IS NOT NULL
  UNION ALL SELECT vehicle_id, issued_on, 'insurance_and_papers', cost FROM vehicle_documents WHERE cost IS NOT NULL AND issued_on IS NOT NULL
) x GROUP BY 1, 2, 3;

-- Which cars keep breaking down
CREATE VIEW v_vehicle_reliability AS
SELECT v.id AS vehicle_id, v.fleet_no, COUNT(i.id) AS breakdowns_total,
       COUNT(i.id) FILTER (WHERE i.reported_at >= now() - interval '90 days') AS breakdowns_90d,
       COALESCE(SUM(vm.cost),0) AS repair_cost_total
FROM vehicles v
LEFT JOIN vehicle_incidents i ON i.vehicle_id = v.id AND i.kind = 'breakdown'
LEFT JOIN vehicle_maintenance vm ON vm.id = i.maintenance_id
GROUP BY v.id;

-- First-attempt pass rate of the driving test
CREATE VIEW v_first_attempt_pass_rate AS
SELECT date_trunc('month', scheduled_at)::date AS month,
       COUNT(*) FILTER (WHERE status = 'passed') AS passed,
       COUNT(*) FILTER (WHERE status IN ('passed','failed')) AS attempted,
       ROUND(100.0 * COUNT(*) FILTER (WHERE status = 'passed') / NULLIF(COUNT(*) FILTER (WHERE status IN ('passed','failed')), 0), 1) AS pass_rate_pct
FROM rto_appointments WHERE appt_type = 'dl_test' AND attempt_no = 1 GROUP BY 1;

-- Enquiry -> learner conversion
CREATE VIEW v_enquiry_funnel AS
SELECT date_trunc('month', created_at)::date AS month, source,
       COUNT(*) AS enquiries,
       COUNT(*) FILTER (WHERE status = 'converted') AS converted,
       ROUND(100.0 * COUNT(*) FILTER (WHERE status = 'converted') / COUNT(*), 1) AS conversion_pct
FROM enquiries GROUP BY 1, 2;

-- Instructor hours (basis for payouts): completed lessons + late cancels/no-shows are paid
CREATE VIEW v_instructor_hours AS
SELECT instructor_id, date_trunc('month', start_at AT TIME ZONE 'Asia/Kolkata')::date AS month,
       COUNT(*) AS lessons, ROUND(SUM(EXTRACT(EPOCH FROM (end_at - start_at))) / 3600.0, 2) AS hours
FROM lessons WHERE status = 'completed' AND instructor_id IS NOT NULL GROUP BY 1, 2;

-- Free-slot lookup helper is intentionally NOT a view: the API generates candidate slots
-- (6AM-8PM, 45/30 min) and filters them with the exclusion-constraint rules above.
