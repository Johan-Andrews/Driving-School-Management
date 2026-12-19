# Owner Reports API (`/api/v1/reports`)

Owned by **Member D (4)**.

## Endpoints

- `GET /api/v1/reports/summary?from=YYYY-MM-DD&to=YYYY-MM-DD` (`owner`, `office_staff`) — returns KPIs (`totalBilledPaise`, `totalCollectedPaise`, `totalOutstandingPaise`), `incomeByCourse`, `collectionsDaily`, `outstanding`, `vehicleCosts`, `vehicleReliability`, `passRate`, `enquiryFunnel`, and `instructorHours`.
- `GET /api/v1/reports/export/:reportCode` (`owner`, `office_staff`) — CSV download (`outstanding`, `income_by_course`, `collections_daily`, `vehicle_costs`, `pass_rate`, `enquiry_funnel`, `instructor_hours`).
- `GET /api/v1/reports/shares` (`owner`) — list active report share links.
- `POST /api/v1/reports/shares` (`owner`) — create an expiring read-only share link `{ reportCode, expiresInHours, params? }`.
- `GET /api/v1/reports/shared/:token` (public) — view a shared report if token is valid and not expired.
