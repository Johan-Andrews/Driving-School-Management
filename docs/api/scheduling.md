# Scheduling API (`/api/v1/scheduling`)

Owner: **Member B** (`scheduling` module).

All timestamps (`startAt`, `endAt`, `from`, `to`) are UTC SQL format (`YYYY-MM-DD HH:MM:SS`).
Slot search accepts an IST date (`YYYY-MM-DD`) and returns both UTC (`startAt`, `endAt`) and IST display strings (`startTimeIST`, `endTimeIST`).

## Endpoints

| Method | Path | Roles | Description |
|---|---|---|---|
| GET | `/api/v1/scheduling/meta` | all authenticated | School scheduling settings (`dayStart`, `dayEnd`, `cancelWindowHours`, durations), learners, simulators, vehicles. |
| GET | `/api/v1/scheduling/slots` | owner, office_staff, instructor, learner | Free 15-min grid slots for an IST `date` (`?date=&vehicleType=car|scooter&kind=driving|refresher|trial|simulator&durationMinutes=&prefersFemale=&strictFemale=&pickupRequired=&instructorId=`). |
| GET | `/api/v1/scheduling/lessons` | all authenticated | List lessons scoped by role (learner: own, guardian: linked learners, instructor: assigned). |
| GET | `/api/v1/scheduling/lessons/:id` | all authenticated | Get lesson details (RBAC scoped). |
| POST | `/api/v1/scheduling/lessons` | owner, office_staff, learner | Book a lesson. `trial` has no enrollment; `driving`/`refresher` beyond quota automatically sets `is_extra = 1`. Double-booking returns `409 SLOT_TAKEN`. DB trigger violations return `422`. |
| PATCH | `/api/v1/scheduling/lessons/:id/reschedule` | owner, office_staff, learner | Move time/instructor/vehicle, write `lesson_change_log`, enqueue `lesson_moved` notification. |
| POST | `/api/v1/scheduling/lessons/:id/cancel` | owner, office_staff, learner | Cancel using `school_settings.cancel_window_hours` (default 3h). Inside window -> `cancelled_late` (still counts toward course). Earlier -> `cancelled` (does not count). |
| PATCH | `/api/v1/scheduling/lessons/:id/status` | owner, office_staff, instructor | Update status to `confirmed`, `in_progress`, `completed`, or `no_show`. On `is_extra = 1` completion/no-show, calls Member C's `createExtraLessonCharge(lessonId)` when exported. |
| GET | `/api/v1/scheduling/daily-board` | owner, office_staff, instructor | 7 AM rush instructor × time board for `?date=YYYY-MM-DD` (IST) with `riskFlags`, `atRiskCount`, `unassignedCount`. |
| POST | `/api/v1/scheduling/instructors/:id/mark-sick` | owner, office_staff | Records approved `sick` time off and reassigns upcoming lessons to free certified instructors, logging `lesson_change_log` and enqueueing `lesson_moved`. |
| POST | `/api/v1/scheduling/vehicles/:id/reassign` | owner, office_staff | Reassigns scheduled lessons during `[from, to]` (`to` optional/`null` for open-ended downtime) to free vehicles of same type (also exported as `reassignLessonsForVehicle` for Member C breakdown flow; safe inside an existing SQLite transaction). |
| GET | `/api/v1/scheduling/change-log` | owner, office_staff, instructor | View lesson audit history (optional `?lessonId=`). |
| GET | `/api/v1/scheduling/countdown/:learnerId` | all authenticated | Enrollment countdown from `v_enrollment_progress` (RBAC scoped). |
| GET | `/api/v1/scheduling/simulators` | owner, office_staff, instructor, learner | List simulator stations. |
| POST | `/api/v1/scheduling/simulators` | owner, office_staff | Create simulator station. |
| PATCH | `/api/v1/scheduling/simulators/:id` | owner, office_staff | Activate/deactivate simulator station. |
| GET | `/api/v1/scheduling/classes` | owner, office_staff, instructor, learner | List group theory class sessions. |
| GET | `/api/v1/scheduling/classes/:id` | owner, office_staff, instructor | Get group theory class with attendance list. |
| POST | `/api/v1/scheduling/classes` | owner, office_staff | Schedule a group theory class session. |
| POST | `/api/v1/scheduling/classes/:id/attendance` | owner, office_staff, instructor | Mark attendance records in bulk. |

## Cross-module notes

- Member C needs to export `createExtraLessonCharge(lessonId)` from `server/src/modules/billing/public.js`. Until then, extra-lesson completions return `extraCharge: { billed: false, reason: '...' }`.
- Member C's `getAvailableVehicles(from, to, vehicleType)` is not yet in `fleet/public.js`; `scheduling/repo.js` reads `vehicles`, `vehicle_downtime`, and `vehicle_documents` directly (read-only is allowed per `AGENTS.md` rule 5.1).

## Public exports (`server/src/modules/scheduling/public.js`)

- `getLesson(id)`
- `getLessonsForVehicleBetween(vehicleId, from, to)`
- `getLessonsForInstructorBetween(instructorId, from, to)`
- `reassignLessonsForVehicle({ vehicleId, from, to, reason, incidentId, actorId })`
- `createTestDayLesson({ learnerId, appointmentId, startAt, durationMinutes, actorId })`
- `getInstructorHours({ instructorId, from, to })`
- `getLearnerProgress(learnerId)` (kept here for Member D's `portal/index.js`)

