# Enrollments API (`/api/v1/enrollments`)

Manages course enrollments with price snapshots and phone-friendly e-signatures saved outside the web root (`server/uploads/signatures/`).

## Endpoints

### `GET /api/v1/enrollments`
- Roles: `owner`, `office_staff`, `instructor`
- Query: `learnerId`, `status`, `page`, `pageSize`

### `POST /api/v1/enrollments`
- Roles: `owner`, `office_staff`
- Snapshots `fee_agreed_paise`, `lessons_included`, and `extra_lesson_price_paise` from the course so later price changes never alter existing enrollments.
- Promotes `prospect` learner to `active`.
- Saves optional `signatureDataUrl` outside the web root and records it in `learner_documents`.
- Calls Member C's `billing/public.js` `createInvoiceForEnrollment(enrollmentId, { schedule })` if exported.
- Response `201`: `{ data: { enrollment, invoice, invoiceHookStatus } }`

### `GET /api/v1/enrollments/:id`
- Roles: staff/instructor or owning learner.

### `PATCH /api/v1/enrollments/:id`
- Roles: `owner`, `office_staff`

### `GET /api/v1/enrollments/:id/signature`
- Streams saved signature image with auth check.

## Cross-module helper (`public.js`)
- `getEnrollment(id)`
- `getActiveEnrollments(learnerId)`
- `createEnrollment(body, opts)`
