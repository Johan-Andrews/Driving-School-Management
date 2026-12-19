# Learner & Guardian Portal API (`/api/v1/portal`)

Owned by **Member D (4)**.

## Endpoints

### `GET /api/v1/portal/overview`
- **Roles:** `learner`, `guardian`
- **Response:** `{ data: { learners: Array<LearnerSnapshot> } }`
  Each `LearnerSnapshot` includes:
  - `learner` (profile)
  - `enrollments` (from `v_enrollment_progress`)
  - `skills` (from `v_learner_skill_latest`)
  - `readiness` (from `v_ll_test_readiness`)
  - `balance` (from `v_learner_outstanding`)
  - `lessons` (recent & upcoming lessons with `note_summary`, `overall_rating`, `homework` — **`private_note` is excluded**)
  - `invoices` (from `invoices` + `v_invoice_balance`)
  - `licence` (latest `licence_applications` row)
  - `pendingReviews` (unsubmitted review requests)
