# FirstGear Driving School Management System

Local SQLite (`node:sqlite`, WAL mode) + Express 4 + React 18 + Vite + Tailwind CSS v4.

## Setup & Run

```bash
npm install
npm run migrate   # creates db/firstgear.db from db/migrations/
npm run dev       # starts backend (http://localhost:4000) & frontend (http://localhost:5173)
```

## Test & Build

```bash
npx vitest run db/tests/db-rules.test.js server/src/modules/theory/__tests__/theory.test.js
npm run build
```

## Demo Accounts (Password: `FirstGear@123`)

- Owner: `owner@firstgear.in`
- Office Staff: `office@firstgear.in`
- Learner: `aarav@example.com`
- Guardian: `suresh.parent@example.com`
