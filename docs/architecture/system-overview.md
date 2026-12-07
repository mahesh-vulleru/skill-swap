# System Architecture Overview

SkillSwap operates on a decoupled client-server architecture with REST APIs, Socket.IO real-time messaging, and strict role-based dashboard isolation across both client and server.

```text
[ Client (React 18 + Vite + TypeScript + Tailwind CSS) ]
   ├── Role-Isolated Routing (AppRoutes.tsx: RoleRoute & ProtectedUserRoute)
   │     ├── Learner Portal (/learner/dashboard + AppLayout)
   │     ├── Mentor Portal  (/mentor/dashboard  + AppLayout)
   │     └── Admin Portal   (/admin/*           + AdminLayout)
   │
   ├── HTTP / REST (Axios + Bearer JWT) ──► [ Express.js REST API ]
   └── WebSocket (Socket.IO Client)     ──► [ Socket.IO Server ]
                                                    │
                                        [ Auth & Role Middleware ]
                                                    │
                                        [ 12 Express Controllers ]
                                                    │
                                          [ 10 Mongoose Models ]
                                                    │
                                           [ MongoDB Database ]
```

## Key Architectural Layers

1. **Presentation Layer (`client/`):**
   - React 18 SPA bundled with Vite 6 and styled with Tailwind CSS.
   - `AuthContext` manages JWT persistence (`localStorage` key `skillswap_token`), session hydration via `GET /api/auth/me`, and profile updates.
   - `AppRoutes.tsx` enforces strict role boundaries:
     - `RoleRoute` redirects unauthorized roles directly to their assigned dashboard.
     - `ProtectedUserRoute` prevents `admin` accounts from entering user portals.
   - `Sidebar.tsx` renders role-specific navigation for `mentor` vs `learner`/`learner_mentor`, while `AdminSidebar.tsx` renders governance navigation for `admin`. No cross-dashboard switcher buttons exist.

2. **API & Real-Time Layer (`server/`):**
   - `server/src/config/env.ts` validates required environment variables at startup (`JWT_SECRET` >= 16 chars, `MONGODB_URI`, `PORT`).
   - `authMiddleware.ts` provides `authenticate` (JWT verification + active status check) and `requireRole(allowedRoles)`.
   - `chatSocket.ts` handles Socket.IO rooms (`join_room`), live messages (`send_message`, `receive_message`, `message_sent`), and typing indicators (`typing`, `user_typing`).

3. **Domain & Data Layer (`server/src/models/`):**
   - 10 Mongoose models with schema enums, field validations, and indexes.
   - `server/src/config/db.ts` connects to `MONGODB_URI` with automatic fallback to `mongodb://127.0.0.1:27017/skillswap` if a remote primary URI fails.
