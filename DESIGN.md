# FirstGear DSMS: Database Design (v1)

Stack used: **SQLite 3.35+** (via Node's built-in `node:sqlite`, stored in `db/firstgear.db`). The schema uses a `lesson_slots` table and SQLite triggers to make double-booking impossible at the database level. Files: `schema.sql` / `db/migrations/001_schema.sql` (51 tables, triggers, 15 views), `db/migrations/002_seed.sql` (settings, 4 courses, skills, message templates).

Run: `npm run migrate` (applies all `.sql` files in `db/migrations/` to `db/firstgear.db`).

## 1. Domains and tables

| Domain | Tables | Solves (PDF scene) |
|---|---|---|
| Identity | `users`, `guardians`, `learner_guardians` | Parent sees progress and pays |
| Learners | `learners`, `learner_documents` | Details/ID/photos collected once; fast search (trigram index) |
| Enquiries | `enquiries`, `enquiry_notes` | Calls/walk-ins/WhatsApp no longer forgotten; funnel stats |
| Catalogue | `courses`, `school_settings` | 4 courses, rules (3h cancel, 30-day wait) editable, not hard-coded |
| Enrollment | `enrollments` | Price snapshot, e-signature, pick-up |
| Staff | `instructors`, `instructor_vehicle_types`, `instructor_shifts`, `instructor_time_off`, `instructor_pay_rates` | Shifts, sick leave, women instructor preference, pay |
| Fleet | `vehicles`, `vehicle_documents`, `vehicle_maintenance`, `fuel_logs`, `vehicle_incidents`, `vehicle_downtime`, `vehicle_usage_log`, `traffic_fines` | Car 7, insurance expiry, fines traced to driver |
| Scheduling | `lessons`, `lesson_change_log`, `class_sessions`, `class_attendance`, `simulator_stations` | 7 AM rush, no double-booking |
| Progress | `skills`, `lesson_notes`, `lesson_skill_scores` | Hill start / reverse parking tracking |
| Theory | `questions`, `question_options`, `practice_test_attempts`, `practice_attempt_answers` | Practice tests, readiness |
| Licence | `licence_applications`, `licence_stage_history`, `rto_appointments` | 30-day wait, 6-month expiry, test day, fail/retry |
| Money | `invoices`, `invoice_items`, `payment_schedule`, `payments`, `refunds`, `instructor_payouts`, `instructor_payout_lines`, `document_counters` | GST bills, instalments, payouts |
| Platform | `notification_templates`, `notifications`, `reviews`, `report_shares`, `audit_log` | Reminders, reviews, shareable reports |

## 2. ERD (core relationships)

```mermaid
erDiagram
  users ||--o| learners : "app login"
  users ||--o| instructors : "is"
  learners ||--o{ learner_documents : has
  learners }o--o{ guardians : "learner_guardians"
  learners ||--o{ enquiries : "starts as"
  courses ||--o{ enrollments : "sold as"
  learners ||--o{ enrollments : joins
  enrollments ||--o{ lessons : "counts down"
  learners ||--o{ lessons : attends
  instructors ||--o{ lessons : teaches
  vehicles ||--o{ lessons : "used in"
  simulator_stations ||--o{ lessons : "used in"
  lessons ||--o| lesson_notes : "after lesson"
  lessons ||--o{ lesson_skill_scores : rates
  skills ||--o{ lesson_skill_scores : "scored on"
  lessons ||--o{ lesson_change_log : audited
  instructors ||--o{ instructor_shifts : works
  instructors ||--o{ instructor_time_off : "leave/sick"
  instructors ||--o{ instructor_payouts : "paid via"
  instructor_payouts ||--o{ instructor_payout_lines : has
  lessons ||--o| instructor_payout_lines : "paid once"
  vehicles ||--o{ vehicle_documents : papers
  vehicles ||--o{ vehicle_maintenance : serviced
  vehicles ||--o{ fuel_logs : fuel
  vehicles ||--o{ vehicle_incidents : breakdowns
  vehicles ||--o{ vehicle_downtime : "blocked"
  vehicles ||--o{ traffic_fines : fined
  traffic_fines }o--o| lessons : "driver via lesson"
  learners ||--o{ licence_applications : applies
  licence_applications ||--o{ rto_appointments : "tests"
  rto_appointments }o--o| lessons : "test-day car"
  learners ||--o{ practice_test_attempts : takes
  questions ||--o{ question_options : has
  learners ||--o{ invoices : billed
  invoices ||--o{ invoice_items : lines
  invoices ||--o{ payments : "paid by"
  invoices ||--o{ payment_schedule : instalments
  invoices }o--o| enrollments : for
  learners ||--o{ reviews : writes
```

## 3. Key design decisions

1. **Double-booking is impossible, not just "checked".** Four `EXCLUDE USING gist` constraints on `lessons` stop overlapping use of the same instructor, car, simulator or learner. Two receptionists clicking at once cannot both win; the second gets a constraint error that the API turns into "slot just taken".
2. **Cancelled lessons free the slot but may still count.** Statuses `cancelled_late` and `no_show` release nothing for the learner's quota. `v_enrollment_progress` counts `completed + cancelled_late + no_show` as used; a plain `cancelled` (3+ hours ahead) does not. The 3-hour rule lives in `school_settings`; the API decides `cancelled` vs `cancelled_late` when cancelling.
3. **Lesson validity trigger** (`trg_lesson_validate`): instructor on shift, not on leave, certified for that vehicle type, car not in downtime, insurance not expired. A breakdown is just a `vehicle_downtime` row plus a query for affected lessons.
4. **Women-instructor preference** is a learner flag, applied as a filter in slot search (soft rule), not a hard constraint.
5. **Learner exists from first contact.** An enquiry creates a `prospect` learner (deduped by unique phone). Converting to a course creates an `enrollment` for the same learner, so nothing is re-entered. Trial lessons are `kind='trial'` with no enrollment.
6. **Licence dates are automatic.** Setting `ll_issued_on` computes `earliest_test_on` (+30 days) and `ll_expires_on` (+6 months). A trigger refuses a driving-test booking outside that window. `v_licence_alerts` lists expiring or test-eligible learners for a daily job.
7. **Test day is a lesson** (`kind='test_day'`, linked from `rto_appointments.test_lesson_id`), so the learner's practice car and instructor are reserved by the same constraints. Failed test = new `rto_appointments` row with `attempt_no+1`.
8. **Money.** `invoice_items.is_government_fee` keeps RTO fees outside GST (a CHECK enforces zero tax on them). `payment_schedule` models "half now, rest before test". Balances are derived (`v_invoice_balance`), never stored, so they cannot drift. Invoice numbers are gap-free per fiscal year via `next_document_no()`.
9. **Price snapshots** on `enrollments` mean later price changes never alter old learners' fees.
10. **Fines**: `v_fine_suspects` joins the offence time to the lesson using that car at that moment (or the manual usage log) to find the driver.

## 4. Assumptions to confirm with the school or CA

- Course prices are treated as **GST-inclusive** at 18% with SAC `999293` (`courses.price_includes_gst`). Confirm both.
- Extra lesson price: ₹450 for cars (from the PDF); ₹250 for two-wheeler is a placeholder.
- Number of theory classes was not given, so only a boolean `includes_theory` is stored.
- Refresher is seeded as car-only; add a scooter variant if needed.
- Instructor payout = hours taught x hourly rate (`v_instructor_hours` + `instructor_pay_rates`).

## 5. Related problems not in the PDF, already covered

Duplicate enquiries (unique phone) · enquiry follow-up reminders · instructor licence expiry · fuel efficiency (fuel + odometer) · audit log of lesson moves · multilingual practice questions (en/mr/hi) · reminder idempotency (`uq_notification_once`) · shareable owner reports (`report_shares`) · refunds · holidays/closures (not yet: add a `school_closures` table in v2).

## 6. Suggested split for a team of 4

| Person | Owns | First deliverable |
|---|---|---|
| A, Backend lead | Auth/roles, learners, enquiries, enrollment, e-sign, API conventions | Learner + enquiry CRUD and search |
| B, Scheduling | Slot search, booking, reschedule, cancellation rules, breakdown re-assignment, reminders job | `GET /slots`, `POST /lessons` |
| C, Money and reports | Invoices/GST, payments, payouts, owner dashboard, shared reports | Invoice generation, `v_*` dashboard endpoints |
| D, Frontend and mobile | Learner app (book, progress, practice tests), instructor app (notes), office console | Booking UI + instructor note screen |

Fleet and licence modules: split between A (licence, RTO) and B (fleet, fines) after week 2.

## 7. Next steps

1. Review this schema together; agree on the decisions in section 3 and the assumptions in section 4.
2. Stack: Node.js + Express 4 + built-in `node:sqlite` (`db/migrations/001_schema.sql`), React 18 + Vite + Tailwind CSS v4.
3. Write the API contract for the scheduling flow first, since it is the riskiest part.
