# Testing & Continuous Integration Guide

## 1. Backend Automated Test Suites

All three suites live in `server/src/test/` and test the running Express API at `http://localhost:5000/api`:

1. **Foundation & Security Suite (`server/src/test/foundationTest.ts` — 24 assertions)**
   - Health & MongoDB connectivity (`/api/health`)
   - Registration input validation & admin privilege escalation prevention
   - Password hashing & JWT login verification
   - Bearer token middleware (`401` on missing/malformed tokens)
   - Admin RBAC (`403` for non-admins on `/api/admin/users`)
   - Public category and skill catalog endpoints
   - Command: `npm --prefix server test` (or `npm --prefix server run test:foundation`)

2. **Workflow Integration Suite (`server/src/test/workflowTest.ts` — 22 assertions)**
   - End-to-end user registration, exchange request creation, duplicate pending prevention, and recipient-only accept/reject enforcement
   - Direct messaging and self-message blocking
   - Session scheduling, self-schedule blocking, completion, and `+10` mentor credit verification
   - Session-linked review submission, duplicate review blocking, and `+2` reviewer bonus credit verification
   - Admin RBAC on `/api/admin/users` and `/api/analytics/platform`
   - Command: `npx --prefix server tsx server/src/test/workflowTest.ts`

3. **Role Isolation Suite (`server/src/test/roleIsolationTest.ts` — 26 assertions)**
   - Authenticates `admin`, `mentor`, and `learner` accounts
   - Verifies `403 Forbidden` across `/api/admin/users`, `/api/analytics/platform`, `/api/analytics/mentor`, and `/api/analytics/learner` for unauthorized roles
   - Verifies session data isolation (`GET /api/sessions`) per role
   - Verifies frontend role dashboard redirect and route guard logic
   - Command: `npx --prefix server tsx server/src/test/roleIsolationTest.ts`

---

## 2. GitHub Actions CI (`.github/workflows/ci.yml`)

### When It Runs
- On `push` to `main` and `develop`.
- On `pull_request` targeting `main` and `develop`.

### Pipeline Jobs
1. **`Frontend Checks` (`frontend`)**:
   - `npm ci` in `client/`
   - `npx tsc --noEmit`
   - `npm run build`
2. **`Backend Checks & Tests` (`backend`)**:
   - Provisions a `mongo:7` service container on port `27017`
   - `npm ci` in `server/`
   - `npx tsc --noEmit` and `npm run build`
   - Starts `node dist/server.js` with CI-only test env vars, waits for `/api/health`, and runs `foundationTest.ts`, `workflowTest.ts`, and `roleIsolationTest.ts`.

### How to View Failed Jobs
- Open the **Checks** tab on your Pull Request or the **Actions** tab in GitHub, select the **SkillSwap CI** run, and expand the failing step logs.
