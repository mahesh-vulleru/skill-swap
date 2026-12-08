# SkillSwap REST API Specification

Base URL: `http://localhost:5000/api`

All protected endpoints require the HTTP `Authorization` header:
```http
Authorization: Bearer <jwt_token>
```

Common error responses across all routes:
- `400 Bad Request`: `{ "success": false, "message": "<validation error>" }`
- `401 Unauthorized`: `{ "success": false, "message": "Authentication required. No token provided." }` or `Token has expired` / `Invalid authentication token`
- `403 Forbidden`: `{ "success": false, "message": "Access forbidden: Requires one of [...] role." }`
- `404 Not Found`: `{ "success": false, "message": "Cannot <METHOD> <PATH>" }` or resource not found
- `409 Conflict`: `{ "success": false, "code": "...", "message": "<conflict error>" }` (e.g., overlapping sessions, duplicate reports, or duplicate idempotent credit ledger writes)
- `500 Internal Server Error`: `{ "success": false, "message": "<error details>" }`

---

## 1. System Health

### `GET /api/health`
- **Auth:** Public
- **Role:** Any
- **Response (`200 OK` / `503 Service Unavailable`):**
  ```json
  {
    "success": true,
    "message": "SkillSwap API is running",
    "database": "connected"
  }
  ```

---

## 2. Authentication (`/api/auth`)

### `POST /api/auth/register`
- **Auth:** Public
- **Role:** Any (admin self-registration is rejected)
- **Request Body:**
  ```json
  {
    "name": "Jane Doe",
    "email": "jane@example.com",
    "password": "password123",
    "role": "learner",
    "skillsOffered": [],
    "skillsWanted": []
  }
  ```
  - `role` is optional (defaults to `"learner_mentor"`). Allowed values: `"learner"`, `"mentor"`, `"learner_mentor"`.
  - Validation: `name` >= 2 chars, valid email regex, `password` >= 6 chars.
- **Response (`201 Created`):**
  ```json
  {
    "success": true,
    "message": "Registration successful!",
    "token": "<jwt>",
    "user": { "_id": "...", "name": "Jane Doe", "email": "jane@example.com", "role": "learner", "credits": 30 }
  }
  ```
- **Common Errors:** `400` (invalid input, duplicate email, or attempting `role: "admin"`).

### `POST /api/auth/login`
- **Auth:** Public
- **Request Body:** `{ "email": "string", "password": "string" }`
- **Response (`200 OK`):** `{ "success": true, "message": "Login successful!", "token": "<jwt>", "user": { ... } }`
- **Common Errors:** `400` (missing fields), `401` (invalid credentials), `403` (deactivated account).

### `GET /api/auth/me`
- **Auth:** Bearer Token required
- **Role:** Any authenticated user
- **Response (`200 OK`):** `{ "success": true, "user": { ... } }` (password excluded).

---

## 3. Users (`/api/users`)

### `GET /api/users`
- **Auth:** Public
- **Query Params:** `?search=...&category=...&role=...`
- **Response (`200 OK`):** `{ "success": true, "count": 4, "users": [ ... ] }` (active users, password excluded).

### `GET /api/users/recommended`
- **Auth:** Public
- **Response (`200 OK`):** `{ "success": true, "users": [ ... ] }` (top active users sorted by rating/reputation).

### `PUT /api/users/profile`
- **Auth:** Bearer Token required
- **Role:** Any authenticated user (updates own profile only)
- **Request Body:** `{ "name"?, "bio"?, "avatar"?, "coverImage"?, "location"?, "availability"?, "skillsOffered"?, "skillsWanted"? }`
- **Response (`200 OK`):** `{ "success": true, "message": "Profile updated successfully!", "user": { ... } }`

### `GET /api/users/:id`
- **Auth:** Public
- **Response (`200 OK`):** `{ "success": true, "user": { ... } }`
- **Common Errors:** `404` (user not found).

---

## 4. Skills & Categories (`/api/skills`, `/api/categories`)

### `GET /api/categories` (and alias `GET /api/skills/categories`)
- **Auth:** Public
- **Response (`200 OK`):** `{ "success": true, "count": 6, "categories": [ ... ] }`

### `GET /api/skills`
- **Auth:** Public
- **Query Params:** `?category=...&search=...&level=...`
- **Response (`200 OK`):** `{ "success": true, "count": 6, "skills": [ ... ] }`

### `GET /api/skills/:id`
- **Auth:** Public
- **Response (`200 OK`):** `{ "success": true, "skill": { ... } }`
- **Common Errors:** `404` (skill not found).

---

## 5. Matching (`/api/matches`)

### `GET /api/matches`
- **Auth:** Public / Optional Bearer Token (`optionalAuthenticate` middleware extracts `req.user` when a valid active Bearer token is provided; missing, expired, or invalid tokens do not block public callers).
- **Scoring:** Computes deterministic weighted compatibility (`50%` reciprocal skill fit, `25%` category relevance, `15%` reputation, `10%` timezone-aware availability overlap) when authenticated.
- **Response (`200 OK`):** `{ "success": true, "count": 3, "matches": [ { "user": {...}, "matchPercentage": 95, "matchedOfferSkill": "...", "matchedWantedSkill": "...", "matchType": "Best Match" | "Nearby" | "Same Interests", "scoreBreakdown": { "reciprocal": 50, "category": 25, "reputation": 10, "availability": 10 } } ] }`

---

## 6. Exchange Requests (`/api/exchanges`)

All `/api/exchanges` routes require Bearer Token authentication.

### `GET /api/exchanges`
- **Auth:** Bearer Token required
- **Response (`200 OK`):** `{ "success": true, "count": 2, "exchanges": [ ... ] }` (exchanges where authenticated user is `sender` or `receiver`).

### `POST /api/exchanges`
- **Auth:** Bearer Token required
- **Request Body:** `{ "receiverId": "string", "skillOffered": "string", "skillWanted": "string", "message"?: "string" }`
- **Guardrails:** Rejects self-exchanges (`400`) and duplicate pending proposals for the same receiver and skill (`400`).
- **Response (`201 Created`):** `{ "success": true, "message": "Exchange request sent successfully!", "exchange": { ... } }`

### `PUT /api/exchanges/:id/status`
- **Auth:** Bearer Token required
- **Request Body:** `{ "status": "accepted" | "rejected" | "completed" | "cancelled" }`
- **Guardrails:** Only the `receiver` can set `accepted` or `rejected` (`403` otherwise). Only `sender` or `receiver` can update/cancel (`403` otherwise). Finalized (`completed`/`cancelled`) exchanges cannot be modified (`400`).
- **Response (`200 OK`):** `{ "success": true, "message": "Exchange status updated to <status>!", "exchange": { ... } }`

---

## 7. Sessions (`/api/sessions`)

All `/api/sessions` routes require Bearer Token authentication.

### `GET /api/sessions`
- **Auth:** Bearer Token required
- **Query Params:** `?status=upcoming|ongoing|completed|cancelled|all`
- **Role Isolation:**
  - `mentor`: returns only sessions where `mentor === req.user._id`.
  - `learner`: returns only sessions where `learner === req.user._id`.
  - `admin`: returns all sessions.
  - `learner_mentor`: returns sessions where user is either `mentor` or `learner`.
- **Response (`200 OK`):** `{ "success": true, "count": 2, "sessions": [ ... ] }`

### `POST /api/sessions`
- **Auth:** Bearer Token required
- **Request Body:** `{ "partnerId": "string", "skill": "string", "topic": "string", "date": "YYYY-MM-DD", "time": "HH:MM", "durationMinutes"?: 60, "timezone"?: "UTC", "enforceAvailability"?: boolean, "mode"?: "Google Meet" | "Zoom" | "SkillSwap Live Video", "notes"?: "string", "exchangeId"?: "string" }`
- **Guardrails:**
  - Cannot schedule a session with yourself (`400`).
  - Validates `date`, `time`, `durationMinutes` (`1..480`), and optional `enforceAvailability` (`400`).
  - Concurrency-safe booking (`bookSessionAtomically`) blocks overlapping `upcoming`/`ongoing` UTC intervals for **both** mentor and learner across all `exchangeId`s.
- **Conflict Response (`409 Conflict`):** `{ "success": false, "code": "SESSION_CONFLICT", "message": "...", "conflict": { "conflictingSessionId": "...", "conflictingParticipants": ["mentor" | "learner"], "requestedWindowUtc": { "start": "...", "end": "..." }, "existingWindowUtc": { "start": "...", "end": "..." } } }`
- **Response (`201 Created`):** `{ "success": true, "message": "Session scheduled successfully!", "session": { ... }, "availabilityCheck": { ... } }`

### `PUT /api/sessions/:id/status`
- **Auth:** Bearer Token required
- **Request Body:** `{ "status": "upcoming" | "ongoing" | "completed" | "cancelled" }`
- **Guardrails:** Only participants (`mentor` or `learner`) or `admin` can update (`403`). Cannot complete a `cancelled` session (`400`) or re-complete an already `completed` session (`400`). Reactivating a `cancelled` session into `upcoming`/`ongoing` re-validates participant conflicts (`409 Conflict`).
- **Side Effects on `completed`:** Runs atomically and idempotently (`completeSessionAtomically`): awards `+10` credits (configurable via `PlatformSettings`) and `+15` reputation to `mentor`, `+5` reputation to `learner`, creates a `CreditTransaction` (`referenceId: sessionId`, `idempotencyKey`), and sends notifications (`409 Conflict` if duplicate ledger entry exists).
- **Response (`200 OK`):** `{ "success": true, "message": "Session status updated to <status>!", "session": { ... } }`

---

## 8. Messaging (`/api/messages`)

All `/api/messages` routes require Bearer Token authentication.

### `GET /api/messages/conversations`
- **Auth:** Bearer Token required
- **Response (`200 OK`):** `{ "success": true, "conversations": [ { "partner": {...}, "lastMessage": "...", "timestamp": "...", "unreadCount": 0, "online": true } ] }`

### `GET /api/messages/:userId`
- **Auth:** Bearer Token required
- **Response (`200 OK`):** `{ "success": true, "messages": [ ... ] }` (chronological messages between `req.user._id` and `:userId`).

### `POST /api/messages`
- **Auth:** Bearer Token required
- **Request Body:** `{ "receiverId": "string", "content": "string", "attachmentUrl"?: "string" }`
- **Guardrails:** Cannot send messages to yourself (`400`).
- **Response (`201 Created`):** `{ "success": true, "message": { ... } }`

---

## 9. Reviews (`/api/reviews`)

### `GET /api/reviews/user/:userId`
- **Auth:** Public
- **Response (`200 OK`):** `{ "success": true, "count": 2, "reviews": [ ... ] }`

### `POST /api/reviews`
- **Auth:** Bearer Token required
- **Request Body:** `{ "revieweeId": "string", "rating": 1..5, "feedback": "string", "skillSwapped": "string", "sessionId"?: "string" }`
- **Guardrails:** Cannot review yourself (`400`). Prevents duplicate review for the same `sessionId` by the same reviewer (`400`).
- **Side Effects:** Recalculates reviewee average `rating` and `reviewCount`, awards `+2` bonus credits to the reviewer (`CreditTransaction` with `type: "bonus"`), and sends a `review_received` notification.
- **Response (`201 Created`):** `{ "success": true, "message": "Review submitted! You earned +2 bonus credits.", "review": { ... } }`

---

## 10. Credits (`/api/credits`)

All `/api/credits` routes require Bearer Token authentication.

### `GET /api/credits/balance`
- **Auth:** Bearer Token required
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "balance": 85,
    "reputationScore": 240,
    "badges": ["Top Mentor"],
    "totalEarned": 100,
    "totalSpent": 15,
    "transactions": [ ... ]
  }
  ```

### `POST /api/credits/redeem`
- **Auth:** Bearer Token required
- **Headers (Optional):** `Idempotency-Key: <string>`
- **Request Body:** `{ "perkName": "string", "cost": number, "referenceId"?: "string", "idempotencyKey"?: "string" }`
- **Guardrails:** Validates non-empty `perkName` and positive `cost` (`400`). Performs atomic conditional debit (`credits >= cost`, `400` if insufficient) and rolls back on ledger error (`409` on duplicate `idempotencyKey`).
- **Response (`200 OK`):** `{ "success": true, "message": "Successfully redeemed '<perkName>'!", "credits": 70, "badges": [ ... ] }`

---

## 11. Notifications (`/api/notifications`)

All `/api/notifications` routes require Bearer Token authentication.

### `GET /api/notifications`
- **Auth:** Bearer Token required
- **Response (`200 OK`):** `{ "success": true, "unreadCount": 2, "notifications": [ ... ] }` (latest 20).

### `PUT /api/notifications/:id/read`
- **Auth:** Bearer Token required
- **Response (`200 OK`):** `{ "success": true, "notification": { ... } }`

---

## 12. Analytics (`/api/analytics`)

All `/api/analytics` routes require Bearer Token authentication and enforce strict role checks.

### `GET /api/analytics/platform`
- **Auth:** Bearer Token required
- **Required Role:** `admin` (`403` for all other roles)
- **Response (`200 OK`):** `{ "success": true, "stats": { totalUsers, activeUsers, totalExchanges, completedExchanges, totalSessions, activeSessions, completedSessions, totalSkills, avgRating }, "monthlyActivity": [...], "categoryDistribution": [...], "topSkills": [...] }`

### `GET /api/analytics/mentor`
- **Auth:** Bearer Token required
- **Required Role:** `mentor` (`403` for `learner`, `learner_mentor`, `admin`)
- **Response (`200 OK`):** `{ "success": true, "stats": { studentsMentored, totalTeachingHours, creditsEarned, mentorRating, reputationScore, completedSessions, upcomingSessions, pendingRequests } }`

### `GET /api/analytics/learner`
- **Auth:** Bearer Token required
- **Required Role:** `learner`, `learner_mentor` (`403` for `mentor`, `admin`)
- **Response (`200 OK`):** `{ "success": true, "stats": { activeMentors, totalLearningHours, creditsAvailable, skillsInProgress, completedSessions, upcomingSessions, pendingRequests } }`

---

## 13. Admin Governance (`/api/admin`)

All `/api/admin` routes require Bearer Token authentication and `requireRole(['admin'])` (`403` for all non-admin roles).

### `GET /api/admin/users`
- **Auth:** Bearer Token (`admin` only)
- **Query Params:** `?search=...&role=...&status=...`
- **Response (`200 OK`):** `{ "success": true, "count": 4, "users": [ ... ] }`

### `PUT /api/admin/users/:id`
- **Auth:** Bearer Token (`admin` only)
- **Request Body:** `{ "status"?: "active" | "inactive", "role"?: "learner" | "mentor" | "learner_mentor" | "admin", "credits"?: number }`
- **Response (`200 OK`):** `{ "success": true, "message": "User updated successfully!", "user": { ... } }`
- **Common Errors:** `404` (user not found).

### `DELETE /api/admin/users/:id`
- **Auth:** Bearer Token (`admin` only)
- **Response (`200 OK`):** `{ "success": true, "message": "User deleted successfully." }`
- **Common Errors:** `404` (user not found).

### `GET /api/admin/moderation`
- **Auth:** Bearer Token (`admin` only)
- **Query Params:** `?status=pending|resolved|dismissed|all`
- **Response (`200 OK`):** `{ "success": true, "count": ..., "reports": [ ... ] }` (sorted descending by `createdAt`, with populated `reporter` and `reportedUser` details).

### `PUT /api/admin/moderation/:id`
- **Auth:** Bearer Token (`admin` only)
- **Request Body:** `{ "status"?: "pending" | "resolved" | "dismissed", "resolutionNotes"?: "string" }`
- **Guardrails:** Validates ObjectId (`400`), validates `status` enum and `resolutionNotes` type (`400`), and requires at least one field (`400`).
- **Response (`200 OK`):** `{ "success": true, "message": "Moderation report updated successfully.", "report": { ... } }`
- **Common Errors:** `404` (moderation report not found).

### `GET /api/admin/reports` (and `GET /api/reports`)
- **Auth:** Bearer Token (`admin` only)
- **Query Params:** `?status=pending|under_review|resolved|dismissed|all&targetType=user|session|message|all&reason=...&search=...&page=1&limit=20`
- **Response (`200 OK`):** `{ "success": true, "count": ..., "total": ..., "page": 1, "totalPages": 1, "countsByStatus": { pending, under_review, resolved, dismissed, total }, "reports": [ ... ] }`

### `PUT /api/admin/reports/:id` / `PATCH /api/admin/reports/:id` (and `/api/reports/:id`)
- **Auth:** Bearer Token (`admin` only)
- **Request Body:** `{ "status"?: "under_review" | "resolved" | "dismissed", "resolutionNotes"?: "string" }`
- **Guardrails:** Validates ObjectId (`400`), disallows modifying already `resolved`/`dismissed` reports (`400`), and requires non-empty `resolutionNotes` when resolving or dismissing (`400`).
- **Response (`200 OK`):** `{ "success": true, "message": "Report updated to '<status>'.", "report": { ... } }`

### `GET /api/admin/settings`
- **Auth:** Bearer Token (`admin` only)
- **Response (`200 OK`):** `{ "success": true, "settings": { welcomeCredits, sessionTeachingCredits, reviewBonusCredits, defaultMeetingMode, maintenanceMode, maintenanceMessage, updatedBy, updatedAt }, "runtimeInfo": { jwtExpiresIn, environment }, "constraints": { ... } }`

### `PUT /api/admin/settings`
- **Auth:** Bearer Token (`admin` only)
- **Request Body:** `{ "welcomeCredits"?: number, "sessionTeachingCredits"?: number, "reviewBonusCredits"?: number, "defaultMeetingMode"?: "Google Meet" | "Zoom" | "SkillSwap Live Video", "maintenanceMode"?: boolean, "maintenanceMessage"?: "string" }`
- **Guardrails:** Validates numeric bounds and requires `maintenanceMessage` (>= 5 chars) when `maintenanceMode` is `true` (`400`).
- **Response (`200 OK`):** `{ "success": true, "message": "Platform settings updated successfully.", "settings": { ... }, "runtimeInfo": { ... }, "constraints": { ... } }`

### `GET /api/admin/audit-logs`
- **Auth:** Bearer Token (`admin` only)
- **Query Params:** `?page=1&limit=20&category=user_management|moderation|settings|security|system|all&action=...&search=...`
- **Response (`200 OK`):** `{ "success": true, "logs": [ ... ], "total": ..., "page": 1, "limit": 20, "totalPages": 1 }` (sorted descending by `createdAt`, with populated `actor` name/email/role).

---

## 14. User Reports (`/api/reports`)

### `POST /api/reports`
- **Auth:** Bearer Token required (any active user)
- **Request Body:** `{ "targetType": "user" | "session" | "message", "targetId": "<ObjectId>", "reason": "harassment" | "spam" | "inappropriate_content" | "no_show" | "scam" | "safety_concern" | "other", "details"?: "string" }`
- **Guardrails:** Blocks self-reports (`400`), restricts session/message reports to participants (`403`), requires `details` (>= 5 chars) for `"other"` (`400`), and prevents duplicate open reports (`409 Conflict`).
- **Response (`201 Created`):** `{ "success": true, "message": "Report submitted successfully. Our moderation team will review it.", "report": { ... } }`
