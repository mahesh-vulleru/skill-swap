# SkillSwap – User & Role Workflows

This document describes the **actual implemented workflows** across all three isolated roles (`learner`, `mentor`, `admin`) and clearly identifies features that are scaffolded or not yet available.

---

## 1. Registration & Login

- **Routes:** `/register`, `/login`
- **Backend Endpoints:** `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- **Workflow:**
  1. New users register with `name` (>= 2 chars), `email` (valid format), `password` (>= 6 chars), and optional `role` (`learner`, `mentor`, or `learner_mentor`; `admin` self-registration is blocked with `400`).
  2. Server hashes the password with `bcryptjs`, awards **30 welcome credits** (default, configurable via `PlatformSettings.welcomeCredits`), and returns a 7-day JWT token (`skillswap_token` in `localStorage`).
  3. On login, `LoginPage.tsx` redirects strictly by role (there is no admin context switcher between portals, and `/dashboard` redirects by role):
     - `admin` → `/admin` (strictly locked to `/admin/*`; blocked from user/mentor/learner routes)
     - `mentor` → `/mentor/dashboard`
     - `learner` / `learner_mentor` → `/learner/dashboard`

---

## 2. Role-Isolated Dashboards

### Learner Dashboard (`/learner/dashboard`)
- **Access:** `learner`, `learner_mentor` only (Mentors and Admins are redirected to their own dashboards).
- **Analytics API:** `GET /api/analytics/learner` (returns `403` for `mentor` and `admin`).
- **Capabilities:** Displays Active Mentors, Learning Hours, Available Credits, Target Learning Goals (`skillsWanted`), Recommended Peer Mentors, and Upcoming Study Sessions (`GET /api/sessions` filtered to `learner === userId`).

### Mentor Dashboard (`/mentor/dashboard`)
- **Access:** `mentor` only (Learners and Admins are redirected to their own dashboards).
- **Analytics API:** `GET /api/analytics/mentor` (returns `403` for `learner`, `learner_mentor`, and `admin`).
- **Capabilities:** Displays Students Mentored, Teaching Hours, Teaching Credits, Mentor Rating, Teaching Curriculum (`skillsOffered`), Pending Student Inquiries, and Upcoming Teaching Sessions (`GET /api/sessions` filtered to `mentor === userId`).

### Admin Dashboard (`/admin`)
- **Access:** `admin` only (Mentors and Learners are redirected to their own dashboards; Admins cannot switch into User/Mentor/Learner portals).
- **APIs:** `GET /api/admin/users`, `PUT /api/admin/users/:id`, `DELETE /api/admin/users/:id`, `GET /api/admin/moderation`, `PUT /api/admin/moderation/:id`, `GET /api/admin/reports`, `PUT/PATCH /api/admin/reports/:id`, `GET /api/admin/settings`, `PUT /api/admin/settings`, `GET /api/admin/audit-logs`, `GET /api/analytics/platform` (all return `403` for non-admin users).
- **Capabilities:**
  - `/admin`: Platform KPIs and overview.
  - `/admin/users`: Search/filter users, change status (`active`/`inactive`), change role, adjust credits, or delete users (mutations recorded in `AuditLog`).
  - `/admin/analytics`: Category breakdown, exchange counts, and monthly activity charts.
  - `/admin/moderation`: Filter, review, resolve, or dismiss moderation reports with resolution notes (`ModerationReport` / `Report` models).
  - `/admin/settings`: Manage persisted credit economy defaults, default meeting mode, and maintenance mode (`PlatformSettings` model).
  - `/admin/audit-logs`: Browse paginated, filterable administrative & security audit events (`AuditLog` model).

---

## 3. Core Knowledge Exchange Workflows

1. **Skill Discovery (`/skills` & `/matches`):**
   - Browse skills (`GET /api/skills`, `GET /api/categories`) by search query, category, and level.
   - View compatibility matches (`GET /api/matches`) and open direct chat (`/chat/:userId`) or propose an exchange.
2. **Exchange Requests (`/exchange-requests`):**
   - Send proposals (`POST /api/exchanges`). Self-exchanges and duplicate pending proposals for the same receiver/skill are blocked (`400`).
   - Only the `receiver` can `accept` or `reject` a request (`PUT /api/exchanges/:id/status`, `403` for sender).
   - Accepted requests provide a **"Schedule Session"** link to `/schedule?partnerId=...&skill=...`.
3. **Session Scheduling & Completion (`/schedule` & `/my-sessions`):**
   - Schedule a session (`POST /api/sessions`) with date, time, duration, timezone, and mode (`Google Meet`, `Zoom`, `SkillSwap Live Video`). Self-scheduling is blocked (`400`), and overlapping active (`upcoming`/`ongoing`) bookings for either mentor or learner are rejected with HTTP `409 Conflict` (`SESSION_CONFLICT`).
   - Participants or admins update status (`PUT /api/sessions/:id/status`). Cancelled sessions cannot be completed (`400`), and completed sessions cannot be re-completed (`400`).
   - Marking a session `completed` runs atomically and idempotently via `creditLedgerService.ts`: awards **+10 credits** (default, configurable) and **+15 reputation** to the mentor (+5 reputation to the learner) and logs a `CreditTransaction` guarded by partial unique indexes (`(referenceId, type, user)` and `idempotencyKey`).
   - *MongoDB Transaction Note:* Multi-document ACID transactions require a MongoDB replica set; on standalone `mongod` instances, booking and credit ledger operations automatically fall back to per-participant/per-resource locks, partial unique indexes, and reverse-ordered compensation rollbacks.
4. **Real-Time Messaging (`/chat`, `/chat/:userId`):**
   - Loads conversation threads (`GET /api/messages/conversations`) and message history (`GET /api/messages/:userId`).
   - Sends messages via REST (`POST /api/messages`) and Socket.IO (`send_message` / `receive_message`). Self-messaging is blocked (`400`).
5. **Reviews (`/reviews`):**
   - Completing a session links to `/reviews?sessionId=...&partnerId=...&skill=...` to pre-fill the review modal.
   - Submitting a review (`POST /api/reviews`) updates the reviewee's rating, prevents duplicate reviews per `sessionId`, and awards **+2 bonus credits** to the reviewer.
6. **Credits & Rewards (`/credits`):**
   - View current balance, `totalEarned`, `totalSpent`, and `CreditTransaction` history (`GET /api/credits/balance`).
   - Redeem credits atomically for perks (`POST /api/credits/redeem`, with conditional balance debit and optional `idempotencyKey`), such as unlocking the `Verified Mentor` badge.

---

## 4. Incomplete or Unavailable Features

The following features are **not yet implemented** and should not be treated as production-ready backend capabilities:
- **Chat File Attachments:** Clicking the paperclip icon in `ChatPage.tsx` displays an informational toast; file upload storage/endpoints are not implemented.
- **In-Browser WebRTC Video:** Sessions generate external meeting links (e.g., Google Meet format) rather than hosting embedded WebRTC video calls.
