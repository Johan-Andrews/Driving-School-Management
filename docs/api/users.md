# Users API (`/api/v1/users`)

Owner-only account management. Password hashes are never returned.

## Endpoints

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
