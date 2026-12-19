# Auth API (`/api/v1/auth`)

JWT authentication stored in httpOnly `fg_token` cookie (`sameSite: lax`).

## Endpoints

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

### `POST /api/v1/auth/forgot-password`
- Public. Accepts `{ identifier }`. Stubbed delivery; in non-production includes `devResetToken` (15-min JWT) for local testing.
- Response `200`: `{ data: { sent: true, message, devResetToken? } }`

### `POST /api/v1/auth/reset-password`
- Public. Accepts `{ token, newPassword }` (min 8 chars).
- Response `200`: `{ data: { reset: true } }`

### `POST /api/v1/auth/change-password`
- Requires auth. Accepts `{ currentPassword, newPassword }`.
- Response `200`: `{ data: { changed: true } }`
