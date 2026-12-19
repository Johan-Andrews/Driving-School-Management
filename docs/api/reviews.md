# Reviews API (`/api/v1/reviews`)

Owned by **Member D (4)**.

## Endpoints

- `GET /api/v1/reviews/public` (public) — list submitted public reviews with learner & course name.
- `GET /api/v1/reviews` (`owner`, `office_staff`) — list all review requests and submissions.
- `POST /api/v1/reviews/request` (`owner`, `office_staff`) — create a review request `{ learnerId, enrollmentId?, offeredCourseId? }` and enqueue a `review_request` notification.
- `POST /api/v1/reviews/:id/submit` (`learner`) — submit `{ rating (1..5), comment?, isPublic?, offerAccepted? }` for the learner's own review request.
