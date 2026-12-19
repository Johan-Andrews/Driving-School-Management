# Learners API (`/api/v1/learners`)

Manages learner profiles (deduped by unique phone), documents (stored outside web root in `server/uploads/learner-docs/`), guardians, and one-page learner history.

## Endpoints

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

### `GET /api/v1/learners/:id/history`
- Roles: staff/instructor, own `learner`, or linked `guardian`.
- Returns `{ learner, guardians, documents, enquiries, enrollments, lessons, licenceApplications, invoices, balance, progress, readiness }`.
- `private_note` on lesson notes is omitted for `learner` and `guardian` roles.

### `POST /api/v1/learners/:id/documents`
- Roles: `owner`, `office_staff`
- Body: `{ docType, docNumber?, expiresOn?, fileDataUrl }` (PNG/JPG/WEBP/PDF base64 data URL, max 5 MB)

### `GET /api/v1/learners/:id/documents/:docId/file`
- Streams uploaded file with ownership check.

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
