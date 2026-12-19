# Progress API (`/api/v1/progress`)

Owner: **Member B** (`progress` module).

## Privacy Rule

`lesson_notes.private_note` is **staff-only** (`owner`, `office_staff`, `instructor`). It is strictly omitted from SQL queries and API responses for `learner` and `guardian` roles.

## Endpoints

| Method | Path | Roles | Description |
|---|---|---|---|
| GET | `/api/v1/progress/skills` | all authenticated | List active skills (optional `?vehicleType=car|scooter&includeInactive=true`). |
| POST | `/api/v1/progress/skills` | owner, office_staff | Add a new skill (`code`, `name`, `category`, `vehicleType`, `sortOrder`). |
| GET | `/api/v1/progress/learners` | all authenticated | List learners visible to the current user (learner: own, guardian: linked, staff: all). |
| GET | `/api/v1/progress/learners/:learnerId` | all authenticated | Full learner progress overview: `enrollments` (`v_enrollment_progress`), `skills` (`v_learner_skill_latest`), and `lessonNotes` with per-skill ratings. Strips `private_note` for `learner`/`guardian`. |
| GET | `/api/v1/progress/pending-notes` | owner, office_staff, instructor | Lessons without a post-lesson note yet (instructors see only their own). |
| GET | `/api/v1/progress/lessons/:lessonId/note` | all authenticated | Get note + skill scores for a lesson (`private_note` staff-only). |
| PUT | `/api/v1/progress/lessons/:lessonId/note` | owner, office_staff, instructor | Save/update post-lesson note + per-skill 1–5 ratings in a single transaction. Optional `markCompleted: true`. |
| GET | `/api/v1/progress/handover/:instructorId` | owner, office_staff, instructor | Handover view for an instructor going on leave: active time off, learners, course countdown, latest skill scores, next lesson, and latest note including `private_note`. |

## Public exports (`server/src/modules/progress/public.js`)

- `getLearnerProgress(learnerId)` (never exposes `private_note`)
- `getLearnerSkills(learnerId)`

