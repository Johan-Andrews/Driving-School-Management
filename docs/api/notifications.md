# Notifications API (`/api/v1/notifications`)

Owned by **Member D (4)**.

## Delivery Lifecycle
- `queued`: waiting for dispatch (stays `queued` if external provider credentials are not configured in `server/.env`).
- `sent`: external provider accepted the message (awaiting delivery confirmation webhook).
- `delivered`: delivery confirmed (`in_app` rows are delivered immediately to the SQLite inbox; external rows require webhook confirmation).
- `failed`: exhausted retry attempts, missing template, or missing recipient phone/email.
- `cancelled`: manually cancelled before dispatch.

## Authenticated Inbox Endpoints (all roles, strictly scoped to own account)
- `GET /api/v1/notifications/inbox?filter=all|unread|read&page=1&pageSize=30`
- `GET /api/v1/notifications/inbox/unread-count`
- `PATCH /api/v1/notifications/inbox/:id/read` (`403` if notification belongs to another user)
- `POST /api/v1/notifications/inbox/read-all`

## Owner-Only Management Endpoints (`owner`)
- `GET /api/v1/notifications/providers/status` — real configuration status of `in_app`, `email`, `whatsapp`, `sms`, `push`.
- `GET /api/v1/notifications/templates` — list all message templates with detected placeholders.
- `PUT /api/v1/notifications/templates` — create or update a template (`{ code, channel, language, subject?, body }`) with placeholder validation.
- `GET /api/v1/notifications?status=queued|sent|delivered|failed|cancelled&channel=in_app|whatsapp|sms|email|push&q=&page=1&pageSize=100`
- `POST /api/v1/notifications/dispatch` — dispatch due queued notifications.
- `POST /api/v1/notifications/run-jobs` — execute all 7 reminder jobs and dispatch queued notifications.
- `POST /api/v1/notifications/:id/retry` — reset a `failed` notification back to `queued`.
- `POST /api/v1/notifications/:id/cancel` — cancel a `queued` notification.

## WhatsApp Business Cloud API Webhooks
- `GET /api/v1/notifications/webhooks/whatsapp` — Meta verification challenge (`WHATSAPP_VERIFY_TOKEN`).
- `POST /api/v1/notifications/webhooks/whatsapp` — verifies `X-Hub-Signature-256` against raw body (`WHATSAPP_APP_SECRET`), updates delivery status receipts, and logs incoming replies separately in `audit_log` (never auto-cancels or reschedules lessons).

## Cross-module Contract (`server/src/shared/notify.js`)
- `enqueueNotification({ templateCode, channel, learnerId?, userId?, payload, entityType, entityId, scheduledFor?, actionUrl?, maxAttempts? })`
- `enqueueInAppAndExternal({ externalChannel, ...args })`

## Integration Hooks Recommended for Other Members
These modules are owned by Members A and C and were not edited directly here. To fire instant (non-cron) in-app notifications on business events, call `enqueueInAppAndExternal`:
- **Member A (`enquiries`)**: on enquiry created → notify active `office_staff` (`enquiry_followup` / new enquiry).
- **Member A (`licence`)**: on DL test booked or passed → notify learner (`test_eligible` / `review_request`).
- **Member C (`billing`)**: on payment completed → notify learner (`payment_confirmed`, `actionUrl: '/portal'`).
- **Member C (`fleet`)**: on breakdown reported → notify owner & active `office_staff` (`vehicle_breakdown`, `actionUrl: '/scheduling/board'`).
