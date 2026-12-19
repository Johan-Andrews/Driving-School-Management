# Scheduled Jobs (`server/src/jobs/index.js`)

Owned by **Member D (4)**.

Runs every 15 minutes via `node-cron` (and can be triggered manually via `POST /api/v1/notifications/run-jobs`).

## Jobs Included
1. **Lesson Reminder:** Upcoming lessons in the next 24h (`lesson_reminder`).
2. **Licence Alerts:** `v_licence_alerts` for LL expiry warnings (`ll_expiry_warning`) and 30-day DL test eligibility (`test_eligible`).
3. **Vehicle Alerts:** `v_vehicle_alerts` for document expiry and due service (`vehicle_doc_expiry`).
4. **Payment Due:** `v_learner_outstanding` balances (`payment_due`).
5. **Enquiry Follow-up:** Open enquiries with `next_follow_up_at` due within 24h (`enquiry_followup`).

All jobs are safe to re-run because `enqueueNotification` uses `INSERT OR IGNORE` against `uq_notification_once`.
