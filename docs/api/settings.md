# Settings API (`/api/v1/settings`)

Owner-only editor for `school_settings` and `courses`. Every change is written to `audit_log`.

## Endpoints

### `GET /api/v1/settings`
- Roles: `owner`

### `PUT /api/v1/settings/:key`
- Roles: `owner`
- Body: `{ value, description? }`

### `GET /api/v1/settings/courses`
- Roles: `owner`

### `POST /api/v1/settings/courses`
- Roles: `owner`
- Body: `{ code, name, vehicleType, pricing, pricePaise, lessonMinutes, ... }`

### `PATCH /api/v1/settings/courses/:id`
- Roles: `owner`
- Changing a course price does NOT affect existing `enrollments` (prices are snapshotted).

## Cross-module helper (`public.js`)
- `getSetting(key)`
- `listSettings()`
- `listCourses()`
