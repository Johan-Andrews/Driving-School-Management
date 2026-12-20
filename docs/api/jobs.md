# Scheduled Jobs (`server/src/jobs/index.js`)

Owned by **Member D (4)**.

Runs every 15 minutes via `node-cron` (with an overlap guard) and can be triggered manually by the Owner via `POST /api/v1/notifications/run-jobs`.

## Jobs Included
1. **Lesson Reminder** (`lesson_reminder`): upcoming lessons within `school_settings.reminder_hours_before` (default `24h`) → learner (`in_app` + `whatsapp`), formatted in IST.
2. **Licence Expiry Warning** (`ll_expiry_warning`): `v_licence_alerts` (`expired` / `expiring_soon`) → learner (`in_app` + `whatsapp`).
3. **RTO Test Eligibility** (`test_eligible`): `v_licence_alerts` (`eligible_book_test`) → learner (`in_app` + `whatsapp`) and active office staff (`in_app`).
4. **Vehicle Document Expiry** (`vehicle_doc_expiry`): `v_vehicle_alerts` document alerts → owner (`in_app` + `email`), distinct `entity_type` per document type.
5. **Vehicle Service Reminders** (`vehicle_service_due`): `v_vehicle_alerts` (`item = 'service'`) → owner (`in_app` + `email`).
6. **Payment Due** (`payment_due`): `v_learner_outstanding` balances → learner (`in_app` + `whatsapp`) and active office staff (`in_app`).
7. **Enquiry Follow-up** (`enquiry_followup`): open enquiries due within 24h → assigned staff or active office staff (`in_app` + `email`).

All jobs are strictly idempotent via `uq_notification_once`, reporting both `queued` and `skippedDuplicates`.
