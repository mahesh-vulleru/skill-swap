# Environment Variables & Developer Setup Guide

## 1. Environment Variables Reference

Never commit real `.env` files, JWT secrets, passwords, or production database URIs. Use `.env.example` templates as your baseline.

### Backend (`server/.env`, template: `server/.env.example`)

| Variable | Purpose | Required | Safe Example Value |
| :--- | :--- | :---: | :--- |
| `PORT` | HTTP and Socket.IO listening port | No (defaults to `5000`) | `5000` |
| `MONGODB_URI` | MongoDB connection string used by Mongoose | **Yes** | `mongodb://127.0.0.1:27017/skillswap` |
| `JWT_SECRET` | Secret key for signing/verifying JWTs (must be >= 16 chars and not `replace_with_secure_secret`) | **Yes** | `dev_local_jwt_secret_min_16_chars` |
| `JWT_EXPIRES_IN` | JWT expiration window | No (defaults to `7d`) | `7d` |
| `CLIENT_URL` | Allowed frontend origin for CORS and Socket.IO | No (defaults to `http://localhost:5173`) | `http://localhost:5173` |
| `NODE_ENV` | Runtime mode (`development`, `test`, `production`) | No (defaults to `development`) | `development` |

### Frontend (`client/.env`, template: `client/.env.example`)

| Variable | Purpose | Required | Safe Example Value |
| :--- | :--- | :---: | :--- |
| `VITE_API_URL` | Base URL for Axios REST API requests | No (defaults to `http://localhost:5000/api`) | `http://localhost:5000/api` |
| `VITE_SOCKET_URL` | Base URL for Socket.IO WebSocket client | No (defaults to `http://localhost:5000`) | `http://localhost:5000` |

> Root `.env.example` combines both sections as a reference template.

---

## 2. Developer Setup Commands (Verified Against `package.json`)

### Step 1: Install Dependencies
```bash
npm run install:all
```

### Step 2: Configure Environment Files
**Windows PowerShell:**
```powershell
Copy-Item server\.env.example server\.env
Copy-Item client\.env.example client\.env
```
**macOS / Linux:**
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```
Edit `server/.env` and set a `JWT_SECRET` of at least 16 characters.

### Step 3: Start MongoDB
**Windows PowerShell:**
```powershell
Start-Service MongoDB
```
**macOS / Linux:**
```bash
# macOS (Homebrew)
brew services start mongodb-community

# Linux (systemd)
sudo systemctl start mongod
```

### Step 4: Seed the Database
```bash
npm run seed
```
*(Runs `npm run seed --prefix server` → `tsx src/utils/seedData.ts`. Safe to run repeatedly: skips seeding if users already exist.)*

### Step 5: Run Applications
- **Full-Stack (concurrently):** `npm run dev`
- **Backend Only:** `npm run dev:server` (or `npm --prefix server run dev`)
- **Frontend Only:** `npm run dev:client` (or `npm --prefix client run dev`)

### Step 6: Build Both Applications
```bash
npm run build
```
*(Runs `npm run build --prefix server && npm run build --prefix client`.)*

### Step 7: Run Tests
Ensure MongoDB and the backend server (`http://localhost:5000`) are running:
```bash
# Foundation & Security Suite
npm --prefix server test

# Workflow Integration Suite
npx --prefix server tsx server/src/test/workflowTest.ts

# Role-Based Dashboard Isolation Suite
npx --prefix server tsx server/src/test/roleIsolationTest.ts
```

---

## 3. Troubleshooting

| Issue | Cause | Resolution |
| :--- | :--- | :--- |
| `Environment validation failed: JWT_SECRET must be set...` | Missing `server/.env`, default placeholder secret, or secret < 16 chars | Set a 16+ character `JWT_SECRET` in `server/.env` |
| `Error: listen EADDRINUSE :::5000` | Port 5000 is already occupied by another Node process | Stop the existing process (`Get-Process node` / `Stop-Process` on Windows, or `lsof -i :5000` on Unix) |
| `querySrv ECONNREFUSED` or Atlas timeout | Network/DNS blocks SRV lookup for remote MongoDB Atlas | Use local `mongodb://127.0.0.1:27017/skillswap` in `server/.env` (note `db.ts` also falls back to local automatically) |
| `401 Unauthorized` on API calls | Missing/expired token or invalid `skillswap_token` in `localStorage` | Sign out and sign back in at `/login` |
