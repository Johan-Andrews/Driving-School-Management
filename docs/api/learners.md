# Learners API (`/api/v1/learners`)

Manages learner profiles (deduped by unique phone), documents (stored outside web root in `server/uploads/learner-docs/`), guardians, and one-page learner history.

## Endpoints

### `GET /api/v1/learners/dashboard`
- Roles: `owner`, `office_staff`, `instructor`, `learner`, `guardian`
- Returns role-scoped dashboard summary data:
  - `owner`: KPI counts (`active_learners`, `open_enquiries`, `collections_month_paise`, `outstanding_paise`, `licence_alerts`, `pending_docs`), `usersByRole`, `upcomingDlTests`, `licenceAlerts`, `recentAudit`.
  - `office_staff`: KPI counts, `followUps`, `unverifiedDocs`, `upcomingTests`, `licenceAlerts`.
  - `instructor`: linked `instructor` profile, `counts` (`today_lessons`, `upcoming_lessons`, `month_lessons`, `month_hours`), `todayLessons`, `upcomingLessons`, `shifts`, `recentLearners`.
  - `learner` / `guardian`: `learners` array (own record for learner; linked records for guardian) with enrollment countdown, upcoming lessons, recent instructor feedback (never includes `private_note`), licence dates, balance, and theory readiness.

### `GET /api/v1/learners`
- Roles: `owner`, `office_staff`, `instructor`
- Query: `q` (matches name, phone, learner_code, email), `status`, `page`, `pageSize`
- Response `200`: `{ data: [...], meta: { page, pageSize, total } }`

### `POST /api/v1/learners`
- Roles: `owner`, `office_staff`
- Unique phone dedupe: returns `409 PHONE_EXISTS` with `details.existingLearner` if phone already exists.
- Response `201`: `{ data: learner }`

### `GET /api/v1/learners/:id`
- Roles: staff/instructor, own `learner`, or linked `guardian`.

### `PATCH /api/v1/learners/:id`
- Roles: `owner`, `office_staff`

### `DELETE /api/v1/learners/:id`
- Roles: `owner`, `office_staff`
- Deletes a learner (and their enquiries/documents/guardian links). Returns `409 CANNOT_DELETE_LEARNER` if the learner already has enrollments, lessons, invoices, payments, or licence records.

### `GET /api/v1/learners/:id/history`
- Roles: staff/instructor, own `learner`, or linked `guardian`.
- Returns `{ learner, guardians, documents, enquiries, enrollments, lessons, licenceApplications, invoices, balance, progress, readiness }`.
- `private_note` on lesson notes is omitted for `learner` and `guardian` roles.

### `POST /api/v1/learners/:id/documents`
- Roles: `owner`, `office_staff`
- Body: `{ docType?, docNumber?, fileName?, replaceDocId?, expiresOn?, fileDataUrl }` (PDF, DOC, DOCX, PNG, JPG, WEBP base64 data URL, max 5 MB)

### `GET /api/v1/learners/:id/documents/:docId/file`
- Streams uploaded file with ownership check (`?download=1` triggers attachment download).

### `DELETE /api/v1/learners/:id/documents/:docId`
- Roles: `owner`, `office_staff`
- Deletes the document record and removes the file from `server/uploads/learner-docs/`.

### `PATCH /api/v1/learners/:id/documents/:docId/verify`
- Roles: `owner`, `office_staff`

### `POST /api/v1/learners/:id/guardians`
- Roles: `owner`, `office_staff`
- Body: `{ fullName, phone?, email?, relationship?, isPayer?, canViewProgress? }`

### `DELETE /api/v1/learners/:id/guardians/:guardianId`
- Roles: `owner`, `office_staff`

## Cross-module helper (`public.js`)
- `getLearner(id)`
- `searchLearners(q)`
- `getEnrollment(id)`
- `getActiveEnrollments(learnerId)`
- `getLicenceApplicationForLearner(learnerId)`
- `getDlTestBookings(range)`
