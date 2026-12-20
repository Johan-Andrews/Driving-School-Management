# Enquiries API (`/api/v1/enquiries`)

Handles public website enquiries and staff call/walk-in/WhatsApp lead tracking with phone dedupe and one-click conversion to enrollment.

## Endpoints

### `GET /api/v1/enquiries/courses` (Public)
- Lists active courses (used by `public-site`).

### `POST /api/v1/enquiries/public` (Public)
- Creates/dedupes a prospect learner by phone, creates an enquiry, and appends an optional initial note.
- Response `201`: `{ data: { enquiryId, learner, deduped } }`

### `GET /api/v1/enquiries/stats`
- Roles: `owner`, `office_staff`
- Returns `{ total_enquiries, phone_call_enquiries, pending_follow_ups, converted_enquiries, conversion_rate_pct }`.

### `GET /api/v1/enquiries`
- Roles: `owner`, `office_staff`
- Query: `status`, `source`, `q`, `followUpDue`, `page`, `pageSize`

### `POST /api/v1/enquiries`
- Roles: `owner`, `office_staff`
- Quick-add enquiry for `call` (Phone Call), `walk_in` (Walk-in), `whatsapp`, `website`, `referral`, `other`, including `preferredSlotNote` and optional `enquiryDate`.

### `GET /api/v1/enquiries/:id`
- Roles: `owner`, `office_staff`
- Returns enquiry, learner details, and chronological `notes`.

### `PATCH /api/v1/enquiries/:id`
- Roles: `owner`, `office_staff`
- `lostReason` is required when setting `status` to `'lost'`.

### `POST /api/v1/enquiries/:id/notes`
- Roles: `owner`, `office_staff`
- Body: `{ note }`

### `POST /api/v1/enquiries/:id/convert`
- Roles: `owner`, `office_staff`
- Converts the enquiry into an `enrollment` without re-entering learner details, marks enquiry `converted`, and invokes billing hook if implemented by Member C.
