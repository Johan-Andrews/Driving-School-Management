# Users API (`/api/v1/users`)

User & instructor account management. Password hashes are never returned.

## Instructor Endpoints (`owner` and `office_staff`)

### `GET /api/v1/users/instructors`
- Roles: `owner`, `office_staff`
- Lists instructor login accounts joined (read-only) with `instructors`, `instructor_vehicle_types`, and `v_instructor_hours`.
- Query: `q`, `isActive`, `page`, `pageSize`

### `GET /api/v1/users/instructors/:id`
- Roles: `owner`, `office_staff`
- Full instructor details (read-only profile, vehicle types, weekly shifts, time off, monthly hours, lessons, assigned learners).

### `POST /api/v1/users/instructors`
- Roles: `owner`, `office_staff`
- Creates an `instructor` login account (`users` table only). Instructors cannot self-register.
- Body: `{ fullName, email?, phone?, password }` (at least one of `email` or `phone` required)
- Response `201`: `{ data: { user, profileLinked, note } }`

## General User Endpoints (`owner` only)

Only `owner` can create/edit/disable `office_staff`, `owner`, or general user accounts. Office staff can only log in.

### `GET /api/v1/users`
- Roles: `owner`
- Query: `role`, `q`, `isActive`, `page`, `pageSize`
- Response `200`: `{ data: [...], meta: { page, pageSize, total } }`

### `GET /api/v1/users/:id`
- Roles: `owner`

### `POST /api/v1/users`
- Roles: `owner`
- Body: `{ role, fullName, email?, phone?, password }` (at least one of `email` or `phone` required)
- Response `201`: `{ data: user }`

### `PATCH /api/v1/users/:id`
- Roles: `owner`
- Body: `{ role?, fullName?, email?, phone?, isActive?, password? }`
- Response `200`: `{ data: user }`

## Cross-module helper (`public.js`)
- `createUser({ role, fullName, phone, email, password })`
- `getUserById(id)`
