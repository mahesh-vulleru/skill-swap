# SkillSwap – Knowledge Exchange Network

## Overview
SkillSwap is a modern, full-stack peer-to-peer knowledge exchange platform designed to empower learners and mentors to swap skills collaboratively. Built on an egalitarian learning credit economy, SkillSwap allows users to teach what they know and learn what they love without financial barriers.

## Architecture & Technology Stack
- **Frontend**: React 18, Vite, TypeScript, Tailwind CSS, React Router v6, Framer Motion, Lucide React, Axios, Socket.IO Client, Recharts.
- **Backend**: Node.js, Express.js, TypeScript, MongoDB (Mongoose), Socket.IO, JWT, bcryptjs.
- **Real-Time**: Socket.IO for instant messaging, exchange notifications, and session alerts.
- **Database**: MongoDB with schemas for Users, Skills, Categories, Exchanges, Sessions, Messages, Reviews, Credits, and Notifications.

## Directory Structure
```
SkillSwap/
├── client/          # Frontend React + Vite + TypeScript application
├── server/          # Backend Express + TypeScript + MongoDB API
├── docs/            # System documentation and architectural specifications
│   ├── architecture/
│   ├── database/
│   ├── api/
│   ├── matching/
│   ├── safety/
│   └── decisions/
├── .env.example     # Environment template
├── .gitignore
├── README.md
└── package.json     # Root orchestration scripts
```

## Quick Start
1. **Install Dependencies**:
   ```bash
   npm run install:all
   ```
2. **Seed Database with Initial Realistic Data**:
   ```bash
   npm run seed
   ```
3. **Run Full-Stack Development**:
   ```bash
   npm run dev
   ```
   - Client: [http://localhost:5173](http://localhost:5173)
   - Server: [http://localhost:5000](http://localhost:5000)
   - Health check: [http://localhost:5000/api/health](http://localhost:5000/api/health)

## Continuous Integration (GitHub Actions)
The repository includes an automated CI workflow at [`.github/workflows/ci.yml`](.github/workflows/ci.yml).

### When It Runs
- On every `push` to `main` and `develop`.
- On every `pull_request` targeting `main` and `develop`.

### What It Checks
1. **Frontend Checks (`frontend` job)**
   - Installs dependencies with `npm ci` in `client/` (Node.js 22 with npm cache).
   - Runs TypeScript type checking (`npx tsc --noEmit`).
   - Builds the Vite production bundle (`npm run build`).
2. **Backend Checks & Tests (`backend` job)**
   - Spins up an isolated `mongo:7` service container (never connects to production databases).
   - Installs dependencies with `npm ci` in `server/` (Node.js 22 with npm cache).
   - Runs TypeScript type checking (`npx tsc --noEmit`) and compiles (`npm run build`).
   - Starts the compiled server (`node dist/server.js`), waits for `/api/health`, and executes:
     - `npm test` (`src/test/foundationTest.ts`)
     - `npx tsx src/test/workflowTest.ts`
     - `npx tsx src/test/roleIsolationTest.ts`

### Required Environment Variables & Services (Local Reproduction)
- **MongoDB**: Local MongoDB instance running on `127.0.0.1:27017` (CI uses `mongo:7`).
- **Server (`server/.env`)**: Based on `server/.env.example`, with `MONGODB_URI=mongodb://127.0.0.1:27017/skillswap` and a non-default `JWT_SECRET` (minimum 16 characters).
- **Client (`client/.env`)**: Based on `client/.env.example` (`VITE_API_URL=http://localhost:5000/api`, `VITE_SOCKET_URL=http://localhost:5000`).

### Reproducing CI Checks Locally
```bash
# Frontend checks
cd client
npm ci
npx tsc --noEmit
npm run build

# Backend checks (with MongoDB running locally and server started on port 5000)
cd ../server
npm ci
npx tsc --noEmit
npm run build
npm test
npx tsx src/test/workflowTest.ts
npx tsx src/test/roleIsolationTest.ts
```

### Viewing Failed Jobs
- On a **Pull Request**: Open the **Checks** tab or scroll to the merge status box and click **Details** next to the failing check (`Frontend Checks` or `Backend Checks & Tests`).
- In **GitHub Actions**: Navigate to the repository **Actions** tab, select the **SkillSwap CI** workflow run, and expand the failed step to view full logs.


