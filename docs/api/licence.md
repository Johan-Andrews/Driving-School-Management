# Licence & RTO API (`/api/v1/licence`)

Tracks learner licence applications, automatic 30-day & 6-month dates (DB triggers), RTO test bookings (DB-enforced window), failed-test retries (`attempt_no + 1`), stage history, and expiry alerts (`v_licence_alerts`).

## Endpoints

### `GET /api/v1/licence/alerts`
- Roles: `owner`, `office_staff`, `instructor`
- Reads `v_licence_alerts` (`expired`, `expiring_soon`, `eligible_book_test`).

### `GET /api/v1/licence`
- Roles: `owner`, `office_staff`, `instructor`
- Query: `stage`, `q`, `page`, `pageSize`

### `POST /api/v1/licence`
- Roles: `owner`, `office_staff`
- Creates a licence application and initial `licence_stage_history` entry.

### `GET /api/v1/licence/:id`
- Roles: `owner`, `office_staff`, `instructor`
- Returns application, `history`, and `appointments`.

### `PATCH /api/v1/licence/:id`
- Roles: `owner`, `office_staff`
- Setting `llIssuedOn` triggers automatic calculation of `earliest_test_on` (+30d) and `ll_expires_on` (+6m) in SQLite. Stage changes append to `licence_stage_history`.

### `POST /api/v1/licence/:id/appointments`
- Roles: `owner`, `office_staff`
- Body: `{ apptType: 'll_test'|'dl_test', scheduledAt, bookingRef?, feePaise? }`
- Auto-increments `attempt_no`.
- For `dl_test`, SQLite triggers reject `LL_NOT_ISSUED`, `TEST_BEFORE_EARLIEST_DATE`, or `TEST_AFTER_LL_EXPIRY` with HTTP `422`.
- Calls Member B's `scheduling/public.js` `createTestDayLesson({ learnerId, appointmentId, startAt })` if exported.

### `PATCH /api/v1/licence/:id/appointments/:apptId/result`
- Roles: `owner`, `office_staff`
- Body: `{ status: 'attended'|'passed'|'failed'|'no_show'|'rescheduled'|'cancelled', failReason? }`
- Automatically updates application stage to `dl_test_passed` or `dl_test_failed` for DL tests.

## Cross-module helper (`public.js`)
- `getLicenceApplicationForLearner(learnerId)`
- `getDlTestBookings(range)`
