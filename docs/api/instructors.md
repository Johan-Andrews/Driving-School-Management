# Instructors API (`/api/v1/instructors`)

Owner: **Member B** (`instructors` module).

All timestamps (`startAt`, `endAt`) are UTC SQL format (`YYYY-MM-DD HH:MM:SS`).
Weekly shift times (`startTime`, `endTime`) are IST (`HH:MM:SS`, inside `06:00:00`–`20:00:00`, ISO weekday `1`=Mon .. `7`=Sun).

## Endpoints

| Method | Path | Roles | Description |
|---|---|---|---|
| GET | `/api/v1/instructors` | all authenticated | List instructors (optional `?activeOnly=true&gender=female&vehicleType=car`). Learners/guardians always see active only. |
| GET | `/api/v1/instructors/unlinked-users` | owner, office_staff | List `users` with `role='instructor'` that do not yet have an `instructors` profile row. |
| GET | `/api/v1/instructors/:id` | owner, office_staff, instructor | Get single instructor profile with `vehicle_types` and `shifts`. |
| POST | `/api/v1/instructors` | owner, office_staff | Create instructor profile. Accepts existing `userId` OR (`fullName`, `phone`, `email`, `password`) once Member A exports `createUser()` in `learners/public.js`. |
| PATCH | `/api/v1/instructors/:id` | owner, office_staff | Update profile, active flag, and certified `vehicleTypes`. |
| GET | `/api/v1/instructors/:id/shifts` | owner, office_staff, instructor | List weekly shifts. |
| POST | `/api/v1/instructors/:id/shifts` | owner, office_staff | Add a weekly shift (rejects overlapping shift on same weekday with 400 `SHIFT_OVERLAP`). |
| PUT | `/api/v1/instructors/:id/shifts` | owner, office_staff | Replace all weekly shifts in one transaction (`{ shifts: [...] }`). |
| DELETE | `/api/v1/instructors/:id/shifts/:shiftId` | owner, office_staff | Delete a shift. |
| GET | `/api/v1/instructors/time-off` | owner, office_staff, instructor | List leave/sick days (optional `?instructorId=&from=&to=&status=`). Instructors see only their own. |
| POST | `/api/v1/instructors/:id/time-off` | owner, office_staff, instructor | Create leave/sick/training record. Instructors requesting `leave` default to `pending`. |
| PATCH | `/api/v1/instructors/time-off/:timeOffId` | owner, office_staff | Approve or reject time off. |

## Cross-module note

- Member A needs to export `createUser({ role, fullName, phone, email, password })` in `server/src/modules/learners/public.js` (per `AGENTS.md` section 7). Until then, `POST /api/v1/instructors` works by passing an existing `userId` (returns HTTP 501 `USER_CONTRACT_NOT_READY` if `userId` is omitted).

## Public exports (`server/src/modules/instructors/public.js`)

- `getInstructor(id)`
- `getInstructorByUserId(userId)`
- `listActiveInstructors()`

