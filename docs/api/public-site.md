# Public Site API (`/api/v1/enquiries` public endpoints)

Owned by **Member D (4)** (consumes A's `enquiries` domain).

## Endpoints

- `GET /api/v1/enquiries/courses` (public) — returns active courses and pricing (`price_paise`, `lessons_included`, `lesson_minutes`, features).
- `POST /api/v1/enquiries/public` (public) — creates a `prospect` learner (deduped by unique `phone`) and an `enquiries` row + optional `enquiry_notes`.
- `GET /api/v1/reviews/public` (public) — returns submitted public testimonials.
