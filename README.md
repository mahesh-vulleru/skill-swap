# SkillSwap – Knowledge Exchange Network

A full-stack peer-to-peer knowledge exchange platform where learners and mentors trade skills using a reciprocal credit-banking economy instead of monetary payments.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Problem Statement](#2-problem-statement)
3. [Project Objectives](#3-project-objectives)
4. [Key Implemented Features](#4-key-implemented-features)
5. [Technology Stack](#5-technology-stack)
6. [Architecture Overview](#6-architecture-overview)
7. [Directory Structure](#7-directory-structure)
8. [Prerequisites](#8-prerequisites)
9. [Installation Instructions](#9-installation-instructions)
10. [Environment Configuration](#10-environment-configuration)
11. [MongoDB Setup](#11-mongodb-setup)
12. [Database Seed Instructions](#12-database-seed-instructions)
13. [Frontend Startup](#13-frontend-startup)
14. [Backend Startup](#14-backend-startup)
15. [Full-Stack Startup](#15-full-stack-startup)
16. [API Documentation](#16-api-documentation)
17. [Authentication & Role Permissions](#17-authentication--role-permissions)
18. [Testing Instructions](#18-testing-instructions)
19. [GitHub Actions CI](#19-github-actions-ci)
20. [Troubleshooting](#20-troubleshooting)
21. [Contribution Guidelines](#21-contribution-guidelines)
22. [License](#22-license)

---

## 1. Project Overview

SkillSwap connects individuals who want to teach a skill they have mastered with peers who want to learn it. Every user participates in a time-banking credit economy:

- **Welcome Bonus:** New registrations receive **30 learning credits** and an initial reputation score.
- **Teaching Reward:** Completing a scheduled session awards **+10 credits** and **+15 reputation points** to the mentor (and **+5 reputation points** to the learner).
- **Review Incentive:** Submitting a verified post-session review awards **+2 bonus credits** to the reviewer.
- **Perk Redemption:** Earned credits can be redeemed in the Credits Store for profile perks and badges (such as the `Verified Mentor` badge).

---

## 2. Problem Statement

Traditional online learning platforms and 1-on-1 mentorship marketplaces are often expensive, one-directional, and inaccessible to students or early-career professionals. At the same time, skilled practitioners lack a structured, trust-verified way to trade their expertise for skills in adjacent domains (e.g., a frontend developer trading React mentorship for UI/UX design coaching).

---

## 3. Project Objectives

- Provide a zero-cost, credit-based peer-to-peer skill exchange network.
- Match learners and mentors using reciprocal skill compatibility scoring.
- Support end-to-end collaboration: exchange proposals, real-time chat, session scheduling, completion tracking, and peer reviews.
- Enforce strict role-based dashboard isolation (`learner`, `mentor`, `admin`) across both frontend routes and backend APIs.
- Maintain a tested, CI-verified TypeScript monorepo.

---

## 4. Key Implemented Features

### Implemented & Verified
- **Role-Isolated Dashboards:**
  - **Learner Dashboard (`/learner/dashboard`):** Target learning goals, recommended mentors, available credits, and upcoming study sessions.
  - **Mentor Dashboard (`/mentor/dashboard`):** Teaching curriculum, incoming student inquiries, teaching hours, credits earned, and teaching calendar.
  - **Admin Dashboard (`/admin`):** Platform KPIs, user management (search, filter, status/role/credit updates, deletion), and platform analytics charts.
- **Authentication & Security:** JWT Bearer authentication (`7d` default expiry), `bcryptjs` password hashing, strict startup env validation (`JWT_SECRET` >= 16 chars), privilege-escalation prevention on registration, and `requireRole` middleware.
- **Skill Discovery & Matching:** Filterable skills catalog (`/api/skills`, `/api/categories`) and reciprocal compatibility matching (`/api/matches`).
- **Exchange Request Lifecycle:** Propose exchanges, prevent self-exchanges and duplicate pending requests, recipient-only accept/reject enforcement.
- **Session Scheduling & Completion:** Schedule 1-on-1 sessions with generated meeting links, participant-only status updates, and automated `+10` mentor credit awards.
- **Real-Time Messaging & Notifications:** Persistent MongoDB chat + Socket.IO real-time messaging (`join_room`, `send_message`, `receive_message`, `typing`) and in-app notifications.
- **Reviews & Credit Ledger:** 1–5 star session-linked reviews, duplicate-review prevention, `+2` reviewer bonus credits, and credit redemption (`POST /api/credits/redeem`).
- **Admin Credits Ledger (`/admin/credits`):** Review credit transactions, escrow holds, and manual balance adjustments from the admin workspace.

### Scaffolded / Planned (Not Yet Backed by Database Persistence)
- **Admin Moderation Queue (`/admin/moderation`):** UI scaffolded; backend report/dispute APIs are planned for Phase 4.
- **Admin System Settings (`/admin/settings`):** Read-only runtime display UI; persistent configuration APIs are planned for Phase 4.
- **Admin Audit Logs (`/admin/audit-logs`):** UI scaffolded; immutable audit log persistence is planned for Phase 4.
- **Chat File Attachments:** UI shows an informational toast; file upload storage is not yet implemented.

---

## 5. Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18 (`18.3.1`), Vite 6 (`6.2.0`), TypeScript (`5.8.2`), Tailwind CSS 3 (`3.4.17`), React Router v6 (`6.28.2`), Axios (`1.7.9`), Framer Motion (`12.4.7`), Lucide React, Recharts (`2.15.1`), Socket.IO Client (`4.8.1`) |
| **Backend** | Node.js (v22+ / v24), Express.js (`4.21.2`), TypeScript (`5.8.2`), Mongoose (`8.12.0`), Socket.IO (`4.8.1`), JSON Web Tokens (`jsonwebtoken` `9.0.2`), `bcryptjs` (`3.0.2`), `cors`, `morgan`, `dotenv` |
| **Database** | MongoDB (local `127.0.0.1:27017` or MongoDB Atlas URI) |
| **CI/CD** | GitHub Actions (`.github/workflows/ci.yml`) |

---

## 6. Architecture Overview

SkillSwap uses a decoupled client-server architecture with REST APIs for transactional operations and Socket.IO for real-time chat events. See [System Architecture Overview](docs/architecture/system-overview.md) for diagrams and layer details.

---

## 7. Directory Structure

```text
SkillSwap/
├── .github/
│   └── workflows/
│       └── ci.yml                 # GitHub Actions CI pipeline
├── client/                        # React + Vite + TypeScript frontend
│   ├── src/
│   │   ├── components/            # Common UI & role-isolated layout shells
│   │   ├── context/               # AuthContext, SidebarContext, ToastContext
│   │   ├── pages/                 # auth/, landing/, learner/, mentor/, user/, admin/
│   │   ├── routes/                # AppRoutes.tsx (RoleRoute & ProtectedUserRoute)
│   │   ├── services/              # Axios API client & Socket.IO client
│   │   └── types/                 # Shared TypeScript interfaces
│   ├── .env.example
│   ├── package.json
│   └── tsconfig.json
├── server/                        # Express + TypeScript + Mongoose backend
│   ├── src/
│   │   ├── config/                # env.ts (validation) & db.ts (MongoDB + fallback)
│   │   ├── controllers/           # Route handlers & business logic
│   │   ├── middleware/            # authMiddleware.ts, errorMiddleware.ts
│   │   ├── models/                # 10 Mongoose schemas
│   │   ├── routes/                # Express route definitions
│   │   ├── sockets/               # chatSocket.ts
│   │   ├── test/                  # foundationTest.ts, workflowTest.ts, roleIsolationTest.ts
│   │   └── utils/                 # seedData.ts
│   ├── .env.example
│   ├── package.json
│   └── tsconfig.json
├── docs/                          # Project documentation
│   ├── api/                       # REST API specification
│   ├── architecture/              # System overview
│   ├── database/                  # Mongoose schema design
│   ├── development/               # Git contribution workflow
│   ├── setup/                     # Environment & developer setup guide
│   └── testing/                   # Test suites & CI documentation
├── .env.example                   # Root environment reference
├── package.json                   # Root orchestration scripts
└── README.md
```

---

## 8. Prerequisites

- **Node.js:** v20 LTS, v22 LTS (used in CI), or v24+
- **npm:** v10+ (v11.6.2 verified locally)
- **MongoDB:** MongoDB Community Server 7.0+ running locally on `127.0.0.1:27017` (or a reachable MongoDB Atlas cluster)
- **Git:** v2.30+

---

## 9. Installation Instructions

Clone the repository and install dependencies across root, `server/`, and `client/`:

```bash
git clone https://github.com/mahesh-vulleru/skill-swap.git
cd skill-swap
npm run install:all
```

> `npm run install:all` executes `npm install && npm install --prefix server && npm install --prefix client`.

---

## 10. Environment Configuration

Copy the example environment files and replace placeholder values with your local settings. **Never commit `.env` files.**

**PowerShell (Windows):**
```powershell
Copy-Item server\.env.example server\.env
Copy-Item client\.env.example client\.env
```

**macOS / Linux (Bash):**
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

In `server/.env`, you **must** replace `JWT_SECRET=replace_with_secure_secret` with a secret of at least **16 characters** (otherwise `server/src/config/env.ts` will refuse to start).

Full variable reference: [Environment & Developer Setup Guide](docs/setup/environment-and-setup.md).

---

## 11. MongoDB Setup

1. Ensure MongoDB is installed and running on `127.0.0.1:27017`:
   - **Windows PowerShell:**
     ```powershell
     Get-Service MongoDB
     Start-Service MongoDB   # if stopped
     ```
   - **macOS (Homebrew):** `brew services start mongodb-community`
   - **Linux (systemd):** `sudo systemctl start mongod`
2. Set `MONGODB_URI=mongodb://127.0.0.1:27017/skillswap` in `server/.env`.
   - Note: `server/src/config/db.ts` automatically falls back to `mongodb://127.0.0.1:27017/skillswap` if a remote primary URI fails DNS resolution or connection.

---

## 12. Database Seed Instructions

`server/src/server.ts` automatically runs `seedDatabase()` on startup when the `users` collection is empty. You can also run the seed script manually from the root directory:

```bash
npm run seed
```

This creates initial skill categories, skills, sample exchange requests, sessions, reviews, transactions, notifications, achievements, and demo accounts (default password: `password123`):
- **Admin:** `admin@skillswap.com` (`role: 'admin'`)
- **Mentor:** `elena@skillswap.com` (`role: 'mentor'`)
- **Learner:** `marcus@skillswap.com` (`role: 'learner'`)
- **Learner:** `sarah@skillswap.com` (`role: 'learner'`)

---

## 13. Frontend Startup

```bash
npm run dev:client
```
Runs Vite dev server at `http://localhost:5173`.

To create a production build:
```bash
npm --prefix client run build
```

---

## 14. Backend Startup

```bash
npm run dev:server
```
Runs Express + Socket.IO API via `tsx watch src/server.ts` at `http://localhost:5000`.
Health check: `http://localhost:5000/api/health`.

To compile TypeScript and run the compiled server:
```bash
npm --prefix server run build
npm --prefix server start
```

---

## 15. Full-Stack Startup

Start both backend and frontend concurrently from the repository root:

```bash
npm run dev
```

Build both applications:
```bash
npm run build
```

---

## 16. API Documentation

All REST endpoints are prefixed with `/api` (`http://localhost:5000/api`).
- Full specification: [REST API Endpoints](docs/api/rest-endpoints.md)

---

## 17. Authentication & Role Permissions

SkillSwap uses stateless JWT Bearer tokens (`Authorization: Bearer <token>`) and enforces strict role isolation:

| Role | Assigned Dashboard | Restricted API Access | Cross-Role Behavior |
| :--- | :--- | :--- | :--- |
| `learner` / `learner_mentor` | `/learner/dashboard` | `/api/analytics/learner`, learner sessions | Redirected to `/learner/dashboard` if accessing `/mentor/dashboard` or `/admin`; `403` on mentor/admin APIs |
| `mentor` | `/mentor/dashboard` | `/api/analytics/mentor`, mentor sessions | Redirected to `/mentor/dashboard` if accessing `/learner/dashboard` or `/admin`; `403` on learner/admin APIs |
| `admin` | `/admin` | `/api/admin/*`, `/api/analytics/platform` | Redirected to `/admin` if accessing user dashboards; `403` on mentor/learner analytics APIs |

- Self-registration (`POST /api/auth/register`) only permits `learner`, `mentor`, or `learner_mentor`. Attempting to register as `admin` returns `400 Bad Request`.

---

## 18. Testing Instructions

The backend includes three automated HTTP integration test suites in `server/src/test/` that run against the live API on `http://localhost:5000/api` (start the backend server first):

```bash
# 1. Foundation & Security Suite (24 assertions)
npm --prefix server test

# 2. Workflow Integration Suite (22 assertions)
npx --prefix server tsx server/src/test/workflowTest.ts

# 3. Role-Based Dashboard Isolation Suite (26 assertions)
npx --prefix server tsx server/src/test/roleIsolationTest.ts
```

See [Testing & CI Guide](docs/testing/testing-and-ci.md) for details.

---

## 19. GitHub Actions CI

The workflow in [`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs automatically on `push` and `pull_request` to `main` and `develop`:
- **`frontend` job:** `npm ci` → `npx tsc --noEmit` → `npm run build` (Node 22).
- **`backend` job:** `mongo:7` service container → `npm ci` → `npx tsc --noEmit` → `npm run build` → starts server → runs `foundationTest.ts`, `workflowTest.ts`, and `roleIsolationTest.ts`.

See [Testing & CI Guide](docs/testing/testing-and-ci.md) for local reproduction and log inspection.

---

## 20. Troubleshooting

- **`Environment validation failed: JWT_SECRET must be set...`**: Ensure `server/.env` exists and `JWT_SECRET` is not `replace_with_secure_secret` and is at least 16 characters long.
- **`Error: listen EADDRINUSE :::5000`**: Another process is already listening on port 5000. Stop the existing Node process before starting the server.
- **`MongoDB connection error / ECONNREFUSED`**: Verify local MongoDB is running on `127.0.0.1:27017` and `MONGODB_URI` is set in `server/.env`.

More solutions are documented in [Environment & Developer Setup Guide](docs/setup/environment-and-setup.md).

---

## 21. Contribution Guidelines

- Branch from `develop` using prefixes such as `feat/`, `fix/`, `docs/`, or `ci/`.
- Never commit `.env` files, secrets, `node_modules/`, or `dist/` build artifacts.
- Ensure `npm run build` and all backend test suites pass before opening a Pull Request into `develop`.

Full instructions: [Git Contribution Workflow](docs/development/git-workflow.md).

---

## 22. License

No `LICENSE` file is currently present in this repository. All rights remain with the repository owner (`mahesh-vulleru`) unless a license is added.
