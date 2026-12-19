# Notifications API (`/api/v1/notifications`)

Owned by **Member D (4)**.

## Endpoints

- `GET /api/v1/notifications/templates` (`owner`, `office_staff`) — list all message templates.
- `PUT /api/v1/notifications/templates` (`owner`) — create or update a template `{ code, channel, language, subject?, body }`.
- `GET /api/v1/notifications?status=queued|sent|failed` (`owner`, `office_staff`) — list notification log.
- `POST /api/v1/notifications/dispatch` (`owner`, `office_staff`) — send due queued notifications via registered channel providers (`whatsapp`, `sms`, `email`, `push`).
- `POST /api/v1/notifications/run-jobs` (`owner`, `office_staff`) — run all scheduled reminder jobs and dispatch queued notifications.
- `POST /api/v1/notifications/:id/retry` (`owner`, `office_staff`) — re-queue a failed notification.

## Cross-module Contract (`server/src/shared/notify.js`)
`enqueueNotification({ templateCode, channel, learnerId?, userId?, payload, entityType, entityId, scheduledFor? })`
Idempotent via `uq_notification_once`.
