# Database Schema Design

SkillSwap uses **MongoDB** with **Mongoose 8** (`server/src/models/`). Below is the exact schema specification for all **10 implemented models**, followed by planned Phase 4 models.

---

## 1. Entity Relationships Overview

```mermaid
erDiagram
    USER ||--o{ EXCHANGE_REQUEST : "sends / receives"
    USER ||--o{ SESSION : "mentors / learns"
    USER ||--o{ MESSAGE : "sends / receives"
    USER ||--o{ REVIEW : "writes / receives"
    USER ||--o{ CREDIT_TRANSACTION : "owns"
    USER ||--o{ NOTIFICATION : "receives"
    EXCHANGE_REQUEST ||--o{ SESSION : "exchangeId"
    SESSION ||--o{ REVIEW : "sessionId"
```

---

## 2. Implemented Mongoose Models (10 Collections)

### 1. `User` (`server/src/models/User.ts`)
- **Main Fields:**
  - `name`: `String`, required, trimmed
  - `email`: `String`, required, unique, lowercase, trimmed
  - `password`: `String`, required (bcrypt-hashed)
  - `avatar`: `String` (default Unsplash URL), `coverImage`: `String`
  - `bio`: `String`, `location`: `String`, `availability`: `String`
  - `role`: `String`, enum `['learner', 'mentor', 'learner_mentor', 'admin']`, default `'learner_mentor'`
  - `credits`: `Number`, default `30`
  - `rating`: `Number`, default `4.9`
  - `reputationScore`: `Number`, default `120`
  - `reviewCount`: `Number`, default `0`
  - `sessionsCompleted`: `Number`, default `0`
  - `skillsOffered` / `skillsWanted`: Array of embedded subdocuments (`name` required, `category` required, `level` enum `['Beginner', 'Intermediate', 'Advanced', 'Expert']`, `description`)
  - `status`: `String`, enum `['active', 'inactive']`, default `'active'`
  - `badges`: `[String]`, default `[]`
- **Timestamps:** `createdAt`, `updatedAt`
- **Indexes:** Unique index on `email`.

### 2. `SkillCategory` (`server/src/models/SkillCategory.ts`)
- **Main Fields:**
  - `name`: `String`, required, unique
  - `slug`: `String`, required, unique, lowercase
  - `description`: `String`, `icon`: `String` (default `'Code'`), `color`: `String` (default `'emerald'`), `skillCount`: `Number` (default `0`)
- **Timestamps:** `createdAt`, `updatedAt`
- **Indexes:** Unique indexes on `name` and `slug`.

### 3. `Skill` (`server/src/models/Skill.ts`)
- **Main Fields:**
  - `title`: `String`, required, trimmed
  - `category`: `String`, required, **indexed**
  - `description`: `String`, required
  - `tags`: `[String]`, default `[]`
  - `level`: `String`, enum `['Beginner', 'Intermediate', 'Advanced', 'All Levels']`, default `'All Levels'`
  - `learnerCount`: `Number` (default `0`), `mentorCount`: `Number` (default `0`), `rating`: `Number` (default `4.8`), `icon`: `String` (default `'Sparkles'`)
- **Timestamps:** `createdAt`, `updatedAt`
- **Indexes:** `category`.

### 4. `ExchangeRequest` (`server/src/models/ExchangeRequest.ts`)
- **Main Fields & References:**
  - `sender`: `ObjectId` ref `'User'`, required, **indexed**
  - `receiver`: `ObjectId` ref `'User'`, required, **indexed**
  - `skillOffered`: `String`, required
  - `skillWanted`: `String`, required
  - `message`: `String`, default `''`
  - `status`: `String`, enum `['pending', 'accepted', 'rejected', 'completed', 'cancelled']`, default `'pending'`, **indexed**
- **Timestamps:** `createdAt`, `updatedAt`
- **Indexes:** `sender`, `receiver`, `status`.

### 5. `Session` (`server/src/models/Session.ts`)
- **Main Fields & References:**
  - `exchangeId`: `ObjectId` ref `'ExchangeRequest'` (optional)
  - `mentor`: `ObjectId` ref `'User'`, required, **indexed**
  - `learner`: `ObjectId` ref `'User'`, required, **indexed**
  - `skill`: `String`, required
  - `topic`: `String`, required
  - `date`: `String`, required, `time`: `String`, required
  - `durationMinutes`: `Number`, default `60`
  - `mode`: `String`, enum `['Google Meet', 'Zoom', 'SkillSwap Live Video']`, default `'Google Meet'`
  - `meetingLink`: `String`
  - `notes`: `String`, default `''`
  - `status`: `String`, enum `['upcoming', 'ongoing', 'completed', 'cancelled']`, default `'upcoming'`, **indexed**
- **Timestamps:** `createdAt`, `updatedAt`
- **Indexes:** `mentor`, `learner`, `status`.

### 6. `Message` (`server/src/models/Message.ts`)
- **Main Fields & References:**
  - `sender`: `ObjectId` ref `'User'`, required, **indexed**
  - `receiver`: `ObjectId` ref `'User'`, required, **indexed**
  - `content`: `String`, required
  - `attachmentUrl`: `String` (optional)
  - `read`: `Boolean`, default `false`
- **Timestamps:** `createdAt`, `updatedAt`
- **Indexes:** `sender`, `receiver`.

### 7. `Review` (`server/src/models/Review.ts`)
- **Main Fields & References:**
  - `sessionId`: `ObjectId` ref `'Session'` (optional)
  - `reviewer`: `ObjectId` ref `'User'`, required, **indexed**
  - `reviewee`: `ObjectId` ref `'User'`, required, **indexed**
  - `rating`: `Number`, required, `min: 1`, `max: 5`
  - `feedback`: `String`, required
  - `skillSwapped`: `String`, required
- **Timestamps:** `createdAt`, `updatedAt`
- **Indexes:** `reviewer`, `reviewee`.

### 8. `CreditTransaction` (`server/src/models/CreditTransaction.ts`)
- **Main Fields & References:**
  - `user`: `ObjectId` ref `'User'`, required, **indexed**
  - `amount`: `Number`, required
  - `type`: `String`, enum `['earned', 'spent', 'bonus', 'refund']`, required
  - `description`: `String`, required
  - `referenceId`: `String` (optional; stores session ID or reference)
- **Timestamps:** `createdAt` only (`updatedAt: false`)
- **Indexes:** `user`.

### 9. `Notification` (`server/src/models/Notification.ts`)
- **Main Fields & References:**
  - `user`: `ObjectId` ref `'User'`, required, **indexed**
  - `title`: `String`, required
  - `message`: `String`, required
  - `type`: `String`, enum `['exchange_request', 'session_scheduled', 'session_completed', 'message_received', 'review_received', 'credits_awarded']`, required
  - `link`: `String`, default `''`
  - `read`: `Boolean`, default `false`
- **Timestamps:** `createdAt` only (`updatedAt: false`)
- **Indexes:** `user`.

### 10. `Achievement` (`server/src/models/Achievement.ts`)
- **Main Fields:**
  - `title`: `String`, required
  - `badge`: `String`, required, unique
  - `description`: `String`, required
  - `category`: `String`, enum `['mentorship', 'learning', 'community', 'consistency']`, default `'community'`
  - `criteria`: `String`, default `''`
  - `icon`: `String`, default `'Award'`
- **Timestamps:** `createdAt`, `updatedAt`
- **Indexes:** Unique index on `badge`.

---

## 3. Planned Models (Not Yet Implemented)

The following models correspond to Phase 4 scaffolded admin pages and do **not** exist in `server/src/models/` yet:
- `Report` / `ModerationTicket` (for `/admin/moderation`)
- `PlatformConfig` (for `/admin/settings`)
- `AuditLog` (for `/admin/audit-logs`)
