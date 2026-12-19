# Payout API

Base path: `/api/v1/payouts`

- `POST /calculate` - calculate completed lessons for an instructor and period
- `PATCH /:id/status` - change a draft payout to `approved` or `paid`

Payout calculation uses the instructor pay rate effective on the lesson date and excludes lessons already represented in `instructor_payout_lines`. `lesson_id` uniqueness ensures a lesson is paid once.

Pay rates:

- `GET /rates?instructorId=<id>` - list effective pay rates
- `POST /rates` - owner upsert for an instructor/effective date
