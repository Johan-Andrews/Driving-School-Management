# Auth API (`/api/v1/auth`)

JWT authentication stored in httpOnly `fg_token` cookie (`sameSite: lax`).

## Endpoints

### `POST /api/v1/auth/register`
- Public (**learner self-registration only**). Rejects unexpected fields (such as `role`) via strict Zod validation.
- Owners, office staff, and instructors cannot self-register. Office staff are created only by `owner` (`POST /api/v1/users`); instructors are created only by `owner` or `office_staff` (`POST /api/v1/users/instructors`).
- Body: `{ fullName, email?, phone?, password, area? }` (at least one of `email` or `phone` required; password min 8 chars).
- Creates a `users` row (`role: 'learner'`) and creates/links a `learners` row by matching phone. Sets `fg_token` httpOnly cookie and logs `auth.register` in `audit_log`.
- Response `201`: `{ data: { user, learnerId } }`

### `POST /api/v1/auth/login`
- Public. Accepts `{ identifier, password }` where `identifier` is email or phone.
- Sets `fg_token` httpOnly cookie.
- Response `200`: `{ data: { user: { id, role, fullName, email, phone } } }`

### `POST /api/v1/auth/logout`
- Public. Clears `fg_token` cookie.
- Response `200`: `{ data: { loggedOut: true } }`

### `GET /api/v1/auth/me`
- Requires auth.
- Response `200`: `{ data: { user } }`

### `GET /api/v1/auth/profile`
- Requires auth. Returns full profile details for the signed-in user (and linked `learner` summary if `role === 'learner'`).

### `PATCH /api/v1/auth/profile`
- Requires auth. Updates basic info (`fullName`, `email`, `phone`, and for learners `area` / `pickupAddress`), refreshes the `fg_token` cookie, and logs `auth.profile_updated`.
- Response `200`: `{ data: { user, profile } }`

### `POST /api/v1/auth/forgot-password`
- Public. Accepts `{ identifier }`. Stubbed delivery; in non-production includes `devResetToken` (15-min JWT) for local testing.
- Response `200`: `{ data: { sent: true, message, devResetToken? } }`

### `POST /api/v1/auth/reset-password`
- Public. Accepts `{ token, newPassword }` (min 8 chars).
- Response `200`: `{ data: { reset: true } }`

### `POST /api/v1/auth/change-password`
- Requires auth. Accepts `{ currentPassword, newPassword }`.
- Response `200`: `{ data: { changed: true } }`
