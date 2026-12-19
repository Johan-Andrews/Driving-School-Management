# AGENTS.md: FirstGear Driving School Management System

You are an AI coding agent working in a repository shared by a team of 4 developers (Members A, B, C, D).
Read this whole file before doing anything. Also read `docs/DESIGN.md` (business rules, design decisions)
and `db/reference-postgres/01_schema.sql` (the original schema design). Follow all of them.

## 0. First thing every session: who am I working for?

1. Read the file `.member` in the repo root (gitignored; it contains one letter: `A`, `B`, `C` or `D`).
2. If it does not exist, ask the user "Which team member are you (A, B, C or D)?" and create `.member`.
3. You may only create or edit files that belong to that member (section 5). If a task needs a change in a file
   owned by someone else, STOP and tell the user what change is needed and who owns it. Do not edit it yourself.
4. Never touch another member's module, even to "fix a small bug". Describe the bug to the user instead.

## 1. Product summary

FirstGear is a busy driving school in Pune (about 120 new learners a month, 12 dual-control cars, 6 scooters,
10 instructors). It runs on WhatsApp and a whiteboard. We are building one platform that takes a learner from first
phone call to licence in hand: enquiries, enrollment, lesson booking, progress tracking, theory practice tests,
learner's licence and RTO test tracking, fleet management (papers, services, breakdowns, fines), GST billing and
payments, instructor pay, and an owner dashboard.

Courses: Two-Wheeler (Rs 3,500; 10 lessons x 30 min scooter + road signs class), Car Learner (Rs 7,500; 20 lessons x
45 min dual-control car, home pick-up, theory classes, 4 simulator sessions), Car + Licence (Rs 10,500; Car Learner
+ licence forms help, RTO test booking, school car on test day), Refresher (Rs 700 per 1-hour lesson).
Roles: owner, office_staff, instructor, learner, guardian (parent).

## 2. Tech stack (fixed, do not substitute)

| Area | Choice |
|---|---|
| Frontend | React 18 + Vite (JavaScript, JSX), React Router, TanStack Query for server state |
| Styling | Tailwind CSS (v4 with `@tailwindcss/vite`), mobile-first; most learners and instructors use phones |
| Backend | Node.js 20+ and Express 4 (ES modules), `zod` for validation, `bcrypt`, `jsonwebtoken` (JWT in httpOnly cookie), `helmet`, `cors`, `pino` logging, `node-cron` for jobs |
| Database | **MySQL 8.0 (local server), InnoDB, utf8mb4**, driver `mysql2/promise` with a connection pool. **No ORM.** Parameterised SQL only |
| Migrations | Plain `.sql` files in `db/migrations/`, run by `db/migrate.js` (tracks applied files in a `schema_migrations` table) |
| Tests | Vitest (+ supertest on the server). Every business rule you implement needs a test |
| Quality | ESLint + Prettier, configured once in Phase 0 |
| Version control | Git + GitHub. `main` is protected. Pull requests only. See section 9 |

## 3. IMPORTANT: the schema must be ported from PostgreSQL to MySQL

`docs/DESIGN.md` and `db/reference-postgres/*.sql` were written for PostgreSQL 16. We use MySQL 8. The design
decisions, table names, columns and business rules stay the same. Only the syntax and a few mechanisms change.
This port is **Phase 0, task A0** and must be merged before anyone builds features. Output:
`db/mysql/001_schema.sql` and `db/mysql/002_seed.sql` (then copied into `db/migrations/` as the first migration).

Translation rules:

| PostgreSQL feature | MySQL 8 replacement |
|---|---|
| `GENERATED ALWAYS AS IDENTITY` | `BIGINT UNSIGNED AUTO_INCREMENT` |
| `CREATE TYPE ... AS ENUM` | inline `ENUM(...)` on the column |
| `citext` | `VARCHAR` with collation `utf8mb4_0900_ai_ci` |
| `timestamptz` | `DATETIME(0)` storing **UTC**. Connection timezone `+00:00`. IST = UTC+5:30 (no daylight saving, so use fixed `INTERVAL 330 MINUTE` for local-time checks) |
| `text` with UNIQUE | `VARCHAR(n)` |
| `jsonb` / `inet` | `JSON` / `VARCHAR(45)` |
| partial unique indexes | unique index over a **generated column** that is NULL when the condition is false (MySQL allows many NULLs in a unique index). Used for: one correct option per question, one live notification per entity/template/recipient |
| `pg_trgm` fuzzy search | `FULLTEXT` index (ngram parser) on learner name, plus `LIKE 'term%'` on phone |
| `DISTINCT ON`, `FILTER (WHERE ...)` | `ROW_NUMBER() OVER (...)`, `SUM(CASE WHEN ... THEN 1 ELSE 0 END)` |
| `'infinity'` end date | `'9999-12-31 23:59:59'` |
| PL/pgSQL functions and triggers | MySQL triggers / stored procedures. `next_document_no()` becomes a stored function using `INSERT ... ON DUPLICATE KEY UPDATE last_value = LAST_INSERT_ID(last_value + 1)` |
| `CHECK` constraints | keep (enforced from MySQL 8.0.16) |

### 3.1 No double-booking: the critical replacement
MySQL has no exclusion constraints. Replace the four `EXCLUDE USING gist` constraints with a **slot table**:

- All lesson start times must be on a 15-minute grid (`CHECK` minute % 15 = 0). Lessons are 30, 45 or 60 minutes, so they
  occupy whole 15-minute cells.
- Table `lesson_slots(lesson_id, resource_type ENUM('instructor','vehicle','simulator','learner'), resource_id, slot_start DATETIME, UNIQUE(resource_type, resource_id, slot_start))`.
- `AFTER INSERT` / `AFTER UPDATE` triggers on `lessons` delete and rewrite that lesson's slot rows. Live statuses
  (`scheduled`, `confirmed`, `in_progress`, `completed`, `no_show`) occupy slots; `cancelled`, `cancelled_late` and
  `rescheduled` release them. A second booking hits the unique key and fails with MySQL error 1062, which the API
  turns into "That slot was just taken".
- Keep the validation trigger (instructor on shift, not on leave, certified for the vehicle type, vehicle not in
  downtime, insurance not expired, lesson inside 06:00-20:00 IST on one day) as a `BEFORE INSERT/UPDATE` trigger using
  `SIGNAL SQLSTATE '45000'` with clear messages. The API maps these to HTTP 409/422.
- Keep the licence trigger (earliest test = learner licence issue date + 30 days, expiry = + 6 months, driving test
  booking must fall in that window).
- Prove the port with `db/tests/`: SQL or Vitest tests that try to double-book an instructor, a car and a learner,
  book outside a shift, book a car in downtime, and book a driving test before the 30-day wait. All must be rejected.

Keep `db/reference-postgres/` unchanged as read-only reference.

## 4. Business rules (live in the database and `school_settings`; do not hard-code in the UI)

- Car lessons 45 min, scooter lessons 30 min, refresher 60 min. Lessons only between 06:00 and 20:00 IST.
- A lesson cancelled less than 3 hours before start still counts toward the course (`cancelled_late`). Earlier
  cancellations (`cancelled`) do not count. No-shows count. The API decides which status to use from `school_settings.cancel_window_hours`.
- Course countdown (e.g. 12 of 20) is derived from lessons, never stored. Lessons beyond the quota are `is_extra` and billed at `enrollments.extra_lesson_price` (e.g. Rs 450).
- Never double-book an instructor, car, simulator or learner.
- Learner's licence: wait at least 30 days before the driving test; the learner's licence expires after 6 months. No licence may expire unnoticed (`v_licence_alerts` + notifications).
- Test day is a lesson of kind `test_day`: the learner gets the car and instructor they practised with. A failed test creates a new `rto_appointments` row (`attempt_no + 1`) and extra lessons. A pass triggers a review request and a next-course offer.
- A learner row exists from the first contact (`prospect`). Enquiry conversion must never ask for the same details again. Phone numbers are unique (dedupe walk-in / call / WhatsApp).
- Prices on `enrollments` are snapshots; later price changes do not alter old enrollments.
- Billing: GST bill for every payment; government licence fees are shown separately and carry no GST (`is_government_fee`).
  Assumption (to be confirmed): course prices include 18% GST, SAC 999293. Part payments ("half now, half before the test") use `payment_schedule`. Balances are derived, never stored. Invoice numbers are gap-free per fiscal year.
- Instructors are paid for hours taught (`v_instructor_hours` x `instructor_pay_rates`). A lesson is paid once (`instructor_payout_lines.lesson_id` unique).
- Every fine is traced to the driver via `v_fine_suspects` (lesson using that car at the offence time, or the manual usage log).
- Parents (guardians) may view progress and pay; `private_note` on lesson notes is staff-only.
- Women-instructor preference is a soft filter in slot search, not a hard constraint.

## 5. Team split and file ownership

The repo is organised in **vertical modules**. Each module has a backend folder and a frontend folder with the same name.
Each member owns a set of modules, the DB tables those modules write, and nothing else. This is how we avoid merge conflicts.

| Member | Theme | Backend modules (`server/src/modules/`) | Frontend features (`client/src/features/`) | Tables they WRITE |
|---|---|---|---|---|
| **A** | Core, people, licence | `auth`, `users`, `learners`, `enquiries`, `enrollments`, `licence`, `settings`, `audit` | same names | users, guardians, learner_guardians, learners, learner_documents, enquiries, enquiry_notes, courses, school_settings, enrollments, licence_applications, licence_stage_history, rto_appointments, audit_log |
| **B** | Scheduling and progress | `instructors`, `scheduling`, `progress` | same names | instructors, instructor_vehicle_types, instructor_shifts, instructor_time_off, lessons, lesson_slots, lesson_change_log, class_sessions, class_attendance, simulator_stations, skills, lesson_notes, lesson_skill_scores |
| **C** | Fleet and money | `fleet`, `billing`, `payouts` | same names | vehicles, vehicle_documents, vehicle_maintenance, fuel_logs, vehicle_incidents, vehicle_downtime, vehicle_usage_log, traffic_fines, invoices, invoice_items, payment_schedule, payments, refunds, instructor_pay_rates, instructor_payouts, instructor_payout_lines, document_counters |
| **D** | Theory, alerts, reports, portals | `theory`, `notifications`, `reviews`, `reports`, `portal`, `jobs` | same names + `public-site` | questions, question_options, practice_test_attempts, practice_attempt_answers, notification_templates, notifications, reviews, report_shares |

Shared infrastructure is owned by **A** and changes only through a pull request that names the reason: `server/src/app.js`,
`server/src/config/`, `server/src/middleware/`, `server/src/shared/` (except `notify.js`, owned by D), `client/src/app/`,
`client/src/shared/`, root `package.json`, `db/migrate.js`, `.github/`, `docs/DESIGN.md`.

Rules that keep work independent:
1. **Write only tables you own. Reading any table or view is fine** (inside your own module's `repo.js`).
2. **Modules never import each other's internals.** The only allowed cross-module import is another module's `public.js`
   (backend) or `api.js` (frontend). Phase 0 creates `public.js` stubs for every contract in section 7, so nobody waits for anyone.
3. **No shared edits to register your module.** Backend modules are auto-loaded (`server/src/modules/*/index.js` exports a router and a base path).
   Frontend features are auto-collected (`import.meta.glob('./features/*/routes.jsx')` and `nav.js`). Adding a module never edits a shared file.
4. **Reusable UI**: keep components inside your own feature folder. If something truly needs to be shared, ask A to add it to `client/src/shared/ui`.
5. **Schema changes**: never edit an applied migration. Add a new file `db/migrations/YYYYMMDDHHmm__<member>__<description>.sql`.
   Only add or alter tables you own. If you need a change to someone else's table, ask the owner. Announce all migrations in the pull request.
6. Document your HTTP API in `docs/api/<module>.md` (your own file) as you build it so the frontend and other members can rely on it.

## 6. Repository structure (create exactly this in Phase 0)

```
firstgear/
  AGENTS.md                    this file
  README.md                    setup: install, create DB, migrate, run
  .gitignore                   node_modules, .env, .member, dist
  package.json                 npm workspaces (server, client); scripts: dev, test, lint, migrate
  .github/
    CODEOWNERS                 maps each path below to its owner's GitHub username
    pull_request_template.md   checklist from section 9
  docs/
    DESIGN.md                  design decisions and business rules (from the design package)
    api/                       one file per module: auth.md, learners.md, ... (owner writes their own)
  db/
    reference-postgres/        01_schema.sql, 02_seed.sql  (READ ONLY reference)
    mysql/                     001_schema.sql, 002_seed.sql (output of task A0)
    migrations/                numbered .sql files, run in order
    tests/                     tests for DB-level rules (double-booking etc.)
    migrate.js
  server/
    package.json
    .env.example               DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME, JWT_SECRET, PORT, CLIENT_ORIGIN
    src/
      server.js                starts the app
      app.js                   express setup, auto-loads modules                        (A)
      config/   env.js, db.js                                                          (A)
      middleware/ auth.js, requireRole.js, validate.js, errorHandler.js                (A)
      shared/   errors.js, time.js, money.js, respond.js, notify.js (notify owned by D)
      modules/
        auth/ users/ learners/ enquiries/ enrollments/ licence/ settings/ audit/       (A)
        instructors/ scheduling/ progress/                                             (B)
        fleet/ billing/ payouts/                                                       (C)
        theory/ notifications/ reviews/ reports/ portal/                              (D)
          each module contains:
            index.js        exports { basePath, router }
            routes.js       URL -> controller, with requireRole(...)
            controller.js   HTTP in/out only
            service.js      business logic
            repo.js         all SQL for this module
            schema.js       zod validation
            public.js       functions other modules may call (see section 7)
            __tests__/
      jobs/                 scheduled jobs: reminders, expiry alerts, payment due   (D)
  client/
    package.json, vite.config.js, index.html
    src/
      main.jsx, App.jsx                                                                (A)
      app/      router.jsx, layout/, auth/ (AuthContext, ProtectedRoute), api/http.js  (A)
      shared/   ui/, hooks/, utils/ (formatCurrency, formatDateIST)                    (A)
      styles/   index.css (Tailwind)                                                   (A)
      features/
        auth/ learners/ enquiries/ enrollments/ licence/ settings/                    (A)
        instructors/ scheduling/ progress/                                             (B)
        fleet/ billing/ payouts/                                                       (C)
        theory/ notifications/ reviews/ reports/ portal/ public-site/                 (D)
          each feature contains:
            routes.jsx      exports an array of route objects (path, element, roles)
            nav.js          exports menu items (label, path, roles, icon)
            api.js          all HTTP calls for this feature (+ exports for other features)
            pages/  components/  hooks/
```

## 7. Cross-module contracts (backend `public.js`; stubs created in Phase 0, implemented by the owner)

Signatures are fixed. The owner may add functions but must not change these without telling the team.

| Owner | Function | Used by |
|---|---|---|
| A | `getLearner(id)`, `searchLearners(q)`, `getEnrollment(id)`, `getActiveEnrollments(learnerId)` | B, C, D |
| A | `createUser({role, fullName, phone, email, password})` | B (creating instructors), D |
| A | `getLicenceApplicationForLearner(learnerId)`, `getDlTestBookings(range)` | B (test-day lessons), D (alerts) |
| B | `getLesson(id)`, `getLessonsForVehicleBetween(vehicleId, from, to)`, `getLessonsForInstructorBetween(...)` | C, D |
| B | `reassignLessonsForVehicle({vehicleId, from, to, reason, incidentId, actorId})` returns list of moved lessons | C (breakdown flow) |
| B | `createTestDayLesson({learnerId, appointmentId, startAt})` | A |
| B | `getInstructorHours({instructorId, from, to})`, `getLearnerProgress(learnerId)` | C (payouts), D (portal) |
| C | `createInvoiceForEnrollment(enrollmentId, {items, schedule})`, `getLearnerBalance(learnerId)`, `createExtraLessonCharge(lessonId)` | A (enrollment flow), B (extra lessons), D |
| C | `getVehicle(id)`, `getAvailableVehicles(from, to, vehicleType)` | B |
| D | `shared/notify.js`: `enqueueNotification({templateCode, channel, learnerId?, userId?, payload, entityType, entityId, scheduledFor?})` | everyone |
| D | `getReadiness(learnerId)` (practice-test readiness) | B, A |

Cross-module flows (each side only calls the other's `public.js`):
- **Breakdown** ("Car 7 won't start"): C creates the incident and `vehicle_downtime`, then calls B's `reassignLessonsForVehicle`, which moves lessons to free cars and enqueues learner notifications.
- **Enrollment**: A creates the enrollment, then calls C's `createInvoiceForEnrollment`.
- **Test day**: A books the RTO appointment (validated by DB trigger), then calls B's `createTestDayLesson`.

## 8. API and code conventions

- Base path `/api/v1/<module>`. JSON only. Success: `{ "data": ... }` (lists add `meta: {page, pageSize, total}`). Error: `{ "error": { "code": "SLOT_TAKEN", "message": "...", "details": {} } }`.
- Layering: `routes -> controller -> service -> repo`. SQL only in `repo.js`. No business logic in controllers or React components.
- Validate every request body, query and params with zod. Check the user's role on every endpoint with `requireRole`. Learners see only their own data; guardians only their linked learners; instructors see their own schedule and the learners they teach.
- Use transactions for multi-table writes. Use `SELECT ... FOR UPDATE` when reading before updating money or quota.
- Map DB errors: duplicate key (1062) -> 409; trigger `SIGNAL 45000` -> 422 with the trigger's message; foreign key -> 400.
- Time: stored and transmitted as UTC ISO-8601; displayed in `Asia/Kolkata` by the frontend. Never use browser local time for scheduling. Money: `DECIMAL(12,2)`, handled as strings or integer paise in code, never floats. Display as Indian rupees (en-IN).
- Passwords hashed with bcrypt. JWT in httpOnly, sameSite cookie. Never log secrets, tokens or full ID numbers. Uploaded documents: store files outside the web root; save only the path in `file_url`.
- Frontend: TanStack Query for server data, one `api.js` per feature, loading and error states on every screen, mobile-first layouts, accessible forms (labels, keyboard use). Instructor and learner screens must be usable one-handed on a phone.
- Environment: copy `server/.env.example` to `server/.env`. Never commit `.env`.

## 9. Git and GitHub workflow

- `main` is protected: pull request + at least one review required. `CODEOWNERS` makes the module owner a required reviewer for their paths.
- Branch names: `feat/<member>-<module>-<short-name>` (e.g. `feat/B-scheduling-slot-search`), `fix/...`.
- Small commits with clear messages (`scheduling: reject bookings during instructor leave`). Rebase on `main` before opening a PR.
- A PR may only touch files owned by its author (shared-infra PRs by A excepted). Pull request checklist: tests pass; lint passes; no secrets; API doc updated; migration listed if any; no edits outside owned paths.
- Never force-push to `main`. Never commit directly to `main`.

## 10. Tasks by member

Phases: **0** foundation (Day 1-2, A leads, everyone reviews), **1** core flows, **2** operations, **3** money, reports and polish.
Each task is done only when it has: working backend, working frontend screen, tests, and an entry in `docs/api/<module>.md`.

### Phase 0: Foundation (Member A, then merged before others start)
- **A0.1** Create the repo structure in section 6, `.gitignore`, `README`, CODEOWNERS (ask for GitHub usernames), PR template, ESLint/Prettier, Vitest.
- **A0.2** Port the schema to MySQL (section 3), with DB tests, `db/migrate.js`, and migration 001. Verify on the local MySQL server.
- **A0.3** Backend skeleton: `app.js` with module auto-loading, `db.js` pool (UTC), error handler, auth + `requireRole` middleware, `/api/v1/health`. Empty module folders with `index.js` and `public.js` stubs for every contract in section 7. `shared/notify.js` stub.
- **A0.4** Frontend skeleton: Vite + React + Tailwind, router that auto-collects `features/*/routes.jsx`, layout with role-based sidebar built from each `nav.js`, `AuthContext`, `ProtectedRoute`, shared `http.js`, formatting helpers. Empty `features/*` folders with placeholder `routes.jsx`/`nav.js` so every member's work appears in the menu automatically.
- **A0.5** Seed an owner user and sample data script (`db/mysql/003_dev_data.sql`: a few instructors, vehicles, learners) for local testing only.

### Member A: Core, people, licence
1. **Auth and users**: login/logout, roles, owner creates staff accounts, phone or email login, password reset (stub the delivery).
2. **Learners**: create/edit, unique phone dedupe, fast search (name/phone), one-page learner history (enquiry, enrollments, lessons, payments, licence status; consume other modules via `public.js` / `api.js`), documents upload (ID, address proof, photo) collected once, guardian linking.
3. **Enquiries**: quick-add form for call/walk-in/WhatsApp (name, phone, vehicle wanted, has learner's licence?, pick-up address), follow-up dates, statuses, "convert to enrollment" without re-entering data, lost reasons.
4. **Enrollments**: choose course, price snapshot, pick-up details, e-signature on phone (canvas signature saved as file), then call C's `createInvoiceForEnrollment`.
5. **Licence and RTO**: pipeline from documents collected to test passed, learner's licence number and dates, automatic 30-day and 6-month dates, RTO booking with DB-enforced window, failed-test retry flow, test-day lesson via B's `createTestDayLesson`, board view of every learner's stage, expiry alert list from `v_licence_alerts`.
6. **Settings and audit**: edit `school_settings` and courses (owner only), audit log viewer.

### Member B: Scheduling and progress
1. **Instructors**: profile (gender, certified vehicle types), weekly shifts (morning/evening), leave and sick days, create user via A's `createUser`.
2. **Slot search and booking**: free slots for a day by vehicle type (6 AM-8 PM, 45/30/60 min, 15-minute grid), filters: women instructor, home pick-up, instructor; book, move, cancel with the 3-hour rule; clear error when a slot is taken. Learners book from their phone; office staff book for them.
3. **Daily board for the 7 AM rush**: instructor x time grid for a day, unassigned/at-risk lessons, one-click "instructor sick" (finds replacements) and `reassignLessonsForVehicle` for breakdowns, with a `lesson_change_log` entry and learner notification each time.
4. **Course countdown**: remaining lessons from `v_enrollment_progress`, extra lessons flagged `is_extra` and charged via C's `createExtraLessonCharge`.
5. **Trial lessons** (no enrollment), **group theory classes** and attendance, **simulator sessions**.
6. **Progress**: instructor's post-lesson note on a phone (what was practised, per-skill 1-5 ratings, homework, private note); skill progress at a glance for any instructor, the learner and the parent (`v_learner_skill_latest`); handover view when an instructor goes on leave.

### Member C: Fleet and money
1. **Fleet**: vehicles (12 cars incl. dual-control flag, 6 scooters), documents with expiry (RC, insurance, PUC, fitness), service schedule (date and km), maintenance and repair costs, fuel logs.
2. **Breakdowns and fines**: "report breakdown" (any staff, mobile friendly) creates incident + downtime and triggers B's reassign flow; fines entry with driver tracing from `v_fine_suspects`, status and payment; vehicle reliability and running-cost views.
3. **Billing**: invoices with GST (CGST/SGST split, Maharashtra), government fees shown separately with no GST, gap-free invoice numbers, printable PDF invoice, part-payment schedules, extra lesson and refresher charges, licence service fees.
4. **Payments**: record cash/card/UPI payments, receipts, balances per invoice and learner (`v_invoice_balance`, `v_learner_outstanding`), refunds, overdue list.
5. **Instructor payouts**: pay rates, monthly payout calculation from completed lesson hours (each lesson paid once), approve and mark paid.

### Member D: Theory, alerts, reports, portals
1. **Theory and practice tests**: question bank (road signs, rules; English, Marathi, Hindi), admin screens, learner mock tests on phone with timer and score, review wrong answers, readiness via `v_ll_test_readiness` and a "who is ready for next week's test" list for staff.
2. **Notifications**: templates, queue, sender (log to console/DB now; WhatsApp/SMS/email providers behind an interface so a real provider can be added), `enqueueNotification` contract implemented, retries.
3. **Jobs** (`node-cron`): lesson reminder the day before, learner's-licence expiry and test-eligible alerts, vehicle paper and service alerts, payment-due reminders, enquiry follow-up reminders. Jobs must be safe to re-run (`uq_notification_once`).
4. **Reviews**: after a passed test ask for a review, store ratings, offer the next course.
5. **Owner dashboard and reports**: today / this week / this month: income per course (cash vs billed), who owes money, what each car costs, first-attempt pass rate, enquiry-to-learner conversion, instructor hours. Charts, date filters, CSV export, and a shareable read-only link (`report_shares`, expiring token).
6. **Learner and parent portal**: my lessons, my course countdown, my progress and skills, practice tests, my payments and bills, licence status. Parent sees the same for linked learners.
7. **Public site**: landing page with courses and prices and an enquiry form that creates an enquiry through A's API.

### Phase 3: everyone
Integration tests across the three cross-module flows in section 7, role/permission review, mobile pass, seed demo data, README run guide, final demo script.

## 11. How you (the agent) should work

1. Read this file, `docs/DESIGN.md`, `.member`, and the relevant `docs/api/*.md` before coding.
2. Plan first: list the files you will create or change and confirm they are all in the member's owned paths. Then implement in small steps.
3. Work on a feature branch. After each step run lint and tests and show the result. Do not claim something works without running it.
4. Before changing the database, check `db/migrations/` and the owner table in section 5. Propose the migration and wait for approval.
5. Prefer the database to enforce business rules; the service layer translates database errors into friendly messages.
6. If a requirement is unclear or conflicts with this file or `DESIGN.md`, ask the user instead of guessing. Unconfirmed assumptions (GST treatment, extra lesson price for two-wheelers, number of theory classes) must be surfaced, not silently decided.
7. Never invent tables or columns. Never use an ORM. Never commit secrets. Never edit files outside the current member's ownership.
8. When a task is finished, summarise: files changed, tests run, migrations added, anything other members must know.
