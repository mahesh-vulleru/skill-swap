# SkillSwap – Knowledge Exchange Network: Master Architecture Blueprint

**Document Version:** 4.0  
**Status:** Phases 1–3 & Core Phase 4 Admin (Reports / Settings) Implemented | Audit Logs & Phases 5–6 Planned  
**Repository:** `https://github.com/mahesh-vulleru/skill-swap`  

---

## 1. Executive Summary & Vision

**SkillSwap** is a peer-to-peer knowledge exchange platform designed as a modern educational SaaS application. Rather than trading money, members trade time and expertise in a reciprocal credit-banking economy.

- **Welcome Grant:** 30 Welcome Credits upon registration (default, configurable via `PlatformSettings`).
- **Core Metric:** 1 Hour of Teaching = 10 Credits Earned (+15 Reputation Points).
- **Core Incentive:** Writing Verified Reviews = +2 Reviewer Bonus Credits.
- **Credit Utility:** Credits are spent to unlock premium visibility, verified badges, and priority search placement.

```mermaid
graph LR
    Teach["Teach Peer (1 Hour)"] -->|Earn 10 Credits| Bank["Credit Bank"]
    Review["Submit Review"] -->|Earn 2 Bonus Credits| Bank
    Bank -->|Spend 15 Credits| Perk1["Featured Profile"]
    Bank -->|Spend 25 Credits| Perk2["Priority Search"]
    Bank -->|Spend 50 Credits| Perk3["Custom Badge"]
    Bank -->|Exchange| Learn["Learn New Skill"]
```

---

## 2. Technology Stack & System Architecture

```mermaid
flowchart TD
    subgraph Client Application [React 18 + Vite 6 + TypeScript]
        UI["Tailwind CSS 3 + Framer Motion"]
        Router["React Router v6 (ProtectedRoute & AdminRoute)"]
        State["Context API (AuthContext, ToastContext, SidebarContext)"]
        SocketsClient["Socket.IO Client (Real-time events)"]
        ApiClient["Axios (Bearer Token Interceptor)"]
    end

    subgraph Server Runtime [Node.js + Express + TypeScript]
        AuthGuard["JWT Verification Middleware"]
        RBACGuard["Role-Based Access Control Middleware"]
        Controllers["10 Express Controllers"]
        SocketsServer["Socket.IO Server (Rooms & Typing)"]
    end

    subgraph Persistence Layer [MongoDB + Mongoose 8]
        DB_User[("Users & Credentials")]
        DB_Skills[("Skills & Categories")]
        DB_Exch[("Exchange Requests")]
        DB_Sess[("Learning Sessions")]
        DB_Msg[("Chat Messages")]
        DB_Revw[("Reviews & Testimonials")]
        DB_Cred[("Credit Audit Ledger")]
        DB_Notif[("System Notifications")]
    end

    UI --> Router --> State --> ApiClient & SocketsClient
    ApiClient --> AuthGuard --> RBACGuard --> Controllers --> PersistenceLayer
    SocketsClient <--> SocketsServer
```

### Complete Technology Inventory
| Tier | Technologies | Role / Purpose |
| :--- | :--- | :--- |
| **Frontend UI** | React 18, Vite 6, TypeScript | High-performance SPA with strict typing |
| **Styling** | Tailwind CSS 3, Lucide React Icons | Modern SaaS design system with standardized color tokens |
| **Animations** | Framer Motion | Smooth transitions, modal overlays, card hovers |
| **Visualizations**| Recharts | Interactive SVG area charts, bar graphs, and KPIs |
| **Routing** | React Router v6 | Layout separation (`AppLayout` vs `AdminLayout`), route guards |
| **State Management**| React Context API | `AuthContext` (auth & profile), `ToastContext` (notifications), `SidebarContext` (mobile drawer) |
| **Backend API** | Node.js v24, Express.js, TypeScript | RESTful API server with modular controllers |
| **Database** | MongoDB 7.0, Mongoose ODM | Document storage with schemas, indexes, and aggregation pipelines |
| **Real-Time** | Socket.IO | Bidirectional messaging, typing indicators, active notifications |
| **Authentication**| JWT (JSON Web Tokens), bcryptjs | 7-day signed tokens, salt-hashed passwords, role enforcement |

---

## 3. Blueprint of Completed Implementations (Phases 1–3)

### A. Phase 1: Security Foundation & RBAC (Completed)
- Mandatory environment validation (`JWT_SECRET` min 16 characters).
- Enforced `ProtectedRoute` (blocking unauthenticated visitors) and `AdminRoute` (blocking non-admins).
- Strict backend role authorization (`requireRole(['admin'])`).
- Input validation (email regex, password length >= 6 characters, role injection prevention).
- Password omitted from all user query responses.
- 24/24 automated security & foundation tests passing.

### B. Phase 2: Design System & 15 Responsive Screens (Completed)
- Standardized design tokens:
  - **Forest Green:** `#0F4C3A` (Primary brand, navigation, badges)
  - **Warm Cream:** `#FCFBF7` (Background surfaces, high readability)
  - **Action Orange:** `#FF6B00` (Call-to-action buttons, highlights)
- Reusable component library: `Button`, `Card`, `Badge`, `Modal`, `Input`, `Textarea`, `Select`, `Toast`, `Skeleton`, `EmptyState`, `ConfirmationDialog`, `Avatar`, `Breadcrumbs`, `Pagination`.
- Fully responsive across desktop (1440px), laptop (1024px), tablet (768px), and mobile (390px) with off-canvas sidebar drawer.
- Zero intrusive native browser `alert()` or `window.confirm()` popups (replaced with accessible custom dialogs).

### C. Phase 3 & Hardening: Strict Role Isolation, Matching, Conflicts & Atomic Ledger (Implemented)
- **Strict Portal Role Isolation (No Admin Context Switcher):**
  - **Learner Portal (`AppLayout` + `Sidebar`):** `/learner/dashboard` (`learner` and `learner_mentor` only) plus shared learning/exchange modules.
  - **Mentor Portal (`AppLayout` + `Sidebar`):** `/mentor/dashboard` (`mentor` only) plus shared teaching/exchange modules.
  - **Admin Portal (`AdminLayout` + `AdminSidebar`):** `/admin/*` (`admin` only). Administrators are strictly confined to the Admin Portal via `ProtectedUserRoute` and `RoleRoute`—there is no context switcher into user/mentor/learner portals, and `/dashboard` redirects strictly by role.
- **Hardened Business Guardrails & Concurrency Controls:**
  - Blocked self-exchanges, self-scheduling, self-reviews, and self-messages.
  - Blocked duplicate pending exchange requests and non-recipient accept/reject actions.
  - **Session Conflict Prevention (`sessionBookingService.ts`):** Prevents overlapping active (`upcoming`/`ongoing`) sessions for **both** mentor and learner regardless of `exchangeId`, returning HTTP `409 Conflict` (`SESSION_CONFLICT`).
  - **Atomic & Idempotent Credit Ledger (`creditLedgerService.ts`):** Conditional `Session` status transition (`upcoming|ongoing` → `completed`), atomic credit/reputation updates, and partial unique indexes on `CreditTransaction` (`(referenceId, type, user)` and `idempotencyKey`) prevent duplicate rewards or overspending under concurrent retries.
  - **MongoDB Replica-Set Requirement:** Multi-document ACID transactions (`mongoose.startSession()` + `withTransaction`) require MongoDB running as a replica set (e.g., MongoDB Atlas or local `rs.initiate()`). On standalone `mongod` instances, operations automatically fall back to sorted per-participant/per-resource locks, partial unique indexes, and reverse-ordered compensation rollbacks.
  - **Weighted Reciprocal Matching (`matchingService.ts`):** Scores matches deterministically (50% reciprocal skill fit, 25% category relevance, 15% reputation, 10% availability) with `optionalAuthenticate` on `GET /api/matches`.
- **Closed-Loop Workflow Connections:**
  - `Matches` / `Exchanges` $\rightarrow$ `Chat/:userId` (automatic partner selection).
  - `Exchanges` $\rightarrow$ `Schedule` (auto pre-populates partner and skill).
  - `My Sessions` (Completed) $\rightarrow$ `Reviews` (auto pre-populates partner, skill, and session ID).
  - Review submission awards +2 reviewer credits and updates partner's community rating.

---

## 4. Complete Module & Feature Matrix

### User Dashboard Portal (Role-Isolated Dashboards & Modules)
```
User Dashboard Portal (Strict Role Isolation: /dashboard redirects by role)
├── 1. Role Dashboards (/learner/dashboard, /mentor/dashboard)
│   ├── Learner Hub (/learner/dashboard: Active Mentors, Learning Hours, Credits, Target Skills, Matches, Sessions)
│   └── Mentor Hub (/mentor/dashboard: Students Mentored, Teaching Hours, Credits, Rating, Curriculum, Inquiries, Sessions)
├── 2. Profile & Skills (/profile)
│   ├── Public Bio & Geographic Location
│   ├── Availability Schedule
│   ├── Skills I Teach (Offered) CRUD
│   └── Skills I Learn (Wanted) CRUD
├── 3. Explore Skills (/skills)
│   ├── Real-time Keyword Search
│   ├── Category Filter Chips (Development, Design, Marketing, etc.)
│   ├── Experience Level Dropdown (Beginner, Intermediate, Advanced)
│   └── Direct "Find Peer Mentors" action
├── 4. Compatibility Matching (/matches)
│   ├── Mutual Compatibility Match % Calculation
│   ├── Category Tabs
│   ├── Direct "Chat" Button (routes to /chat/:partnerId)
│   └── "Send Exchange Proposal" Modal
├── 5. Exchange Requests Hub (/exchange-requests)
│   ├── Status Filter Tabs (Pending, Accepted, Rejected, Completed)
│   ├── Incoming Proposals (Accept / Decline actions)
│   ├── Outgoing Proposals (Awaiting response badge)
│   └── "Schedule Session" action on accepted swaps
├── 6. Schedule Session (/schedule)
│   ├── Peer Partner Selector (Pre-fills from URL)
│   ├── Skill & Topic Definition
│   ├── Date, Time & Duration Picker
│   ├── Mode Selector (Google Meet, Zoom, Live Video)
│   └── Unique Google Meet Video Room Generation
├── 7. My Learning Sessions (/my-sessions)
│   ├── Tabs (Upcoming, Ongoing, Completed, Cancelled, All)
│   ├── "Join Google Meet" Launch Button
│   ├── "Mark Completed" Button (+10 credits to mentor)
│   ├── "Cancel Session" with Confirmation Dialog
│   └── "Leave Review" Button (pre-fills review modal)
├── 8. Real-Time Knowledge Chat (/chat, /chat/:userId)
│   ├── Active Conversations Directory
│   ├── Socket.IO Instant Direct Messaging
│   ├── Live Delivery Timestamps & Unread Badges
│   └── Mobile 2-View Switcher (Conversations List <-> Active Chat)
├── 9. Reviews & Reputation (/reviews)
│   ├── Verified Reputation Score (e.g. 4.9 / 5.0)
│   ├── Unlocked Achievement Badges (Top Mentor, Community Star)
│   ├── Interactive 5-Star Testimonial Submission Modal
│   └── Automated +2 Reviewer Bonus Credit Grant
└── 10. Credits Economy & Rewards (/credits)
    ├── Current Balance, Total Earned, Total Spent
    ├── Paginated Audit Transaction Ledger (Earned, Spent, Bonus, Refund)
    └── Perk Redemption Store (Featured Profile, Priority Search, Badge)
```

### Administrative Portal (6 Modules)
```
Administrative Portal
├── 1. Admin Overview (/admin)
│   ├── Platform KPIs (Total Users, Active Swaps, Sessions, Reviews)
│   ├── Server Health & Uptime Indicators
│   ├── Real-time Activity Stream
│   └── Database Connectivity Status
├── 2. User Directory & Governance (/admin/users)
│   ├── Member Search & Role Filters
│   ├── Account Status Modifiers (Active / Suspended / Banned)
│   ├── Role Promotion & Demotion (User <-> Admin)
│   └── Self-Demotion / Self-Ban Guardrails
├── 3. Platform Growth Analytics (/admin/analytics)
│   ├── Category Popularity Distribution Breakdown
│   ├── Exchange Completion Conversion Funnel
│   └── Monthly Active User & Swap Velocity Recharts
├── 4. Moderation & Dispute Queue (/admin/moderation) [Implemented]
│   ├── User, Session & Message Report Queue (/api/admin/reports, /api/reports)
│   ├── Status Transitions (Pending -> Under Review -> Resolved / Dismissed)
│   └── Mandatory Resolution Notes & Reviewer Tracking
├── 5. Platform Configuration (/admin/settings) [Implemented]
│   ├── Credit Economy Constants (Welcome Credits, Session Award, Review Bonus)
│   ├── Default Meeting Mode & Platform Maintenance Mode Toggle
│   └── Persistent MongoDB Settings (PlatformSettings)
└── 6. Security Audit Logs (/admin/audit-logs) [Phase 4 - Planned]
    ├── Immutable Administrative Event Ledger
    ├── IP Telemetry & Sign-in Audit Trail
    └── Permission Modification History
```

---

## 5. What Is Remaining (Roadmap)

```mermaid
flowchart TD
    subgraph Phase 04 [Phase 04: Audit Logs & Live Analytics]
        P4_1["Persistent AuditLog Model & /api/admin/audit-logs"]
        P4_2["Live MongoDB Aggregations for Platform Analytics"]
    end

    subgraph Phase 05 [Phase 05: Real-Time Multimedia Collaboration]
        P5_1["In-Browser WebRTC Peer-to-Peer Video Call"]
        P5_2["Live Interactive Whiteboard & Code Editor"]
        P5_3["File & Snippet Attachments in Chat"]
    end

    subgraph Phase 06 [Phase 06: Production Hardening & CI/CD]
        P6_1["GitHub Actions Automated CI/CD Pipeline"]
        P6_2["Docker Multi-Stage Containerization"]
        P6_3["Redis Caching Layer for Matching & Sessions"]
        P6_4["Production Cloud Deployment (AWS / GCP / Vercel)"]
    end

    Phase 04 --> Phase 05 --> Phase 06
```

### Breakdown of Remaining Work:
1. **Phase 4 Remaining Items:**
   - **Audit Log Persistence:** Create `AuditLog` model and `/api/admin/audit-logs` endpoint to persist admin status, role, moderation, and settings actions.
   - **Live Platform Analytics Aggregations:** Replace remaining static monthly/category placeholders in `/api/analytics/platform`.
2. **Phase 5 – Real-Time Multimedia:**
   - Embed WebRTC video directly into `/my-sessions` so users don't need external Google Meet links.
   - Add a collaborative code scratchpad and chat file attachments.
3. **Phase 6 – Production Deployment:**
   - Containerize client and server via Docker Compose.
   - Enforce rate limiting, TLS, and Redis session/match caching in production.

