# Theory & Practice Tests API (`/api/v1/theory`)

Owned by **Member D (4)**.

## Endpoints

### `GET /api/v1/theory/questions`
- **Roles:** `owner`, `office_staff`, `instructor`
- **Query:** `language` (`en` | `mr` | `hi`), `category` (`road_signs` | `rules` | `safety`), `includeInactive` (`true` | `false`)
- **Response:** `{ data: Array<Question & { options: Option[] }> }`

### `POST /api/v1/theory/questions`
- **Roles:** `owner`, `office_staff`
- **Body:** `{ category, vehicleType?, language, body, imageUrl?, explanation?, options: [{ body, isCorrect }] }` (exactly 4 options, exactly 1 `isCorrect: true`)
- **Response (201):** `{ data: Question }`

### `PATCH /api/v1/theory/questions/:id`
- **Roles:** `owner`, `office_staff`
- **Body:** `{ isActive: boolean }`
- **Response:** `{ data: Question }`

### `POST /api/v1/theory/attempts/start`
- **Roles:** `learner`
- **Body:** `{ language?: 'en'|'mr'|'hi', questionCount?: number (3..30), vehicleType?: 'scooter'|'car' }`
- **Response (201):** `{ data: { attempt, questions } }`

### `POST /api/v1/theory/attempts/:id/submit`
- **Roles:** `learner`
- **Body:** `{ answers: [{ questionId, selectedOptionId }] }`
- **Response:** `{ data: { attempt, review } }`

### `GET /api/v1/theory/attempts/mine`
- **Roles:** `learner`
- **Response:** `{ data: { attempts, readiness } }`

### `GET /api/v1/theory/readiness`
- **Roles:** `owner`, `office_staff`, `instructor`
- **Response:** `{ data: Array<LearnerReadiness> }` (uses `v_ll_test_readiness`)
