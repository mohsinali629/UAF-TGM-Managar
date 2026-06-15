# TGM API Server — Developer Documentation

## Overview

Express 5 REST API server built with:

- **Express 5** on Node.js 24
- **TypeScript 5.9** compiled with **esbuild** (CJS output)
- **PostgreSQL** + **Drizzle ORM** for database
- **Zod v4** for request/response validation (schemas from `@workspace/api-zod`)
- **Custom HMAC-SHA256 JWT** authentication (no external auth library)
- **Cloudinary** for photo uploads

---

## Prerequisites

| Requirement | Version |
|---|---|
| Node.js | 24.x |
| PostgreSQL | 15+ |
| pnpm | 9.x |

---

## Environment Variables

```env
DATABASE_URL=postgresql://user:password@host:5432/dbname
SESSION_SECRET=<strong-random-secret-min-32-chars>
CLOUDINARY_CLOUD_NAME=<your-cloud-name>
CLOUDINARY_API_KEY=<your-api-key>
CLOUDINARY_API_SECRET=<your-api-secret>
CLOUDINARY_UPLOAD_PRESET=<your-upload-preset>
PORT=8080
```

---

## Running Locally

```bash
# From monorepo root — start the API dev server
pnpm --filter @workspace/api-server run dev
```

Dev server uses `tsx watch` for hot reload.

---

## Authentication

### Custom JWT (no bcrypt, no jsonwebtoken)

- **Signing**: HMAC-SHA256 using `SESSION_SECRET`
- **Token lifetime**: 7 days
- **Storage**: Client stores in `localStorage` (web) or `AsyncStorage` (mobile) as `tgm_token`
- **Password hashing**: SHA-256 + SESSION_SECRET salt (no bcrypt to avoid native deps in esbuild)

### Middleware

```typescript
// Verify token, attach user info to req
const auth = await requireAuth(req, res);       // any authenticated user
const auth = await requireRole(req, res, ["professor", "admin"]);  // role guard
```

### Token Payload

```typescript
{ userId: number, role: "admin" | "professor" | "student", tgmId: number | null }
```

---

## API Routes

### Auth (`/api/auth/`)

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/auth/login` | — | Login with email/password or AG number/password |
| POST | `/auth/validate-student` | — | Check student exists in TGM (before registration) |
| POST | `/auth/register-student` | — | Create student account |
| POST | `/auth/change-password` | Any | Change password (requires current password) |
| GET | `/auth/me` | Any | Get current user profile from token |

### Student (`/api/student/`)

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/student/profile` | student | Own profile + `committeeRole` |
| GET | `/student/tgm-info` | student | TGM details + professor + president |
| GET | `/student/attendance` | student | Own attendance history |
| GET | `/student/tasks` | student | Assigned tasks |
| POST | `/student/tasks/:id/complete` | student | Mark task complete |
| GET | `/student/fines` | student | Fine breakdown (includes management multiplier) |
| GET | `/student/leave-requests` | student | Own leave requests |
| POST | `/student/leave-requests` | student | Submit leave request |
| GET | `/student/notifications` | student | TGM notifications |

### Committee Student (`/api/student/committee/`) — requires president/vp/gs role

| Method | Path | Description |
|---|---|---|
| GET | `/committee/students` | List all students in own TGM |
| GET | `/committee/sessions` | List all attendance sessions |
| POST | `/committee/sessions` | Create session (president only) |
| GET | `/committee/sessions/:id` | Session detail |
| GET | `/committee/sessions/:sessionId/records` | Attendance records for session |
| POST | `/committee/sessions/:sessionId/records` | Mark/update attendance |
| POST | `/committee/sessions/:id/submit` | Submit session with photo + GPS |

### Professor (`/api/professor/`)

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/professor/tgm` | professor/admin | Own TGM info |
| GET/POST | `/professor/students` | professor/admin | List / create students |
| POST | `/professor/students/upload` | professor/admin | Bulk CSV upload |
| GET/PATCH/DELETE | `/professor/students/:id` | professor/admin | Get / update / delete student |
| GET/POST | `/professor/roles` | professor/admin | List / assign committee roles |
| DELETE | `/professor/roles/:id` | professor/admin | Remove role |
| GET/POST | `/professor/sessions` | professor/admin | List / create sessions |
| GET | `/professor/sessions/:id` | professor/admin | Session detail |
| POST | `/professor/sessions/:id/submit` | professor/admin | Submit session |
| GET/POST | `/professor/sessions/:sessionId/records` | professor/admin | List / mark attendance |
| PATCH | `/professor/sessions/:sessionId/records/:id` | professor/admin | Update record (same day only) |
| GET/POST | `/professor/permissions` | professor/admin | Fine permission settings |
| GET/POST/PATCH/DELETE | `/professor/tasks` | professor/admin | Task management |
| GET/PATCH | `/professor/fine-settings` | professor/admin | Fine per absence + multiplier |
| GET | `/professor/leave-requests` | professor/admin | All leave requests |
| PATCH | `/professor/leave-requests/:id` | professor/admin | Approve/reject leave |
| POST | `/professor/notifications` | professor/admin | Send notification |
| GET | `/professor/notifications` | professor/admin | List notifications |

### Admin (`/api/admin/`)

| Method | Path | Description |
|---|---|---|
| GET/POST | `/admin/professors` | List / create professors |
| GET/PATCH/DELETE | `/admin/professors/:id` | Manage professor |
| GET/POST | `/admin/tgms` | List / create TGMs |
| GET/PATCH/DELETE | `/admin/tgms/:id` | Manage TGM |
| GET | `/admin/students` | All students (global) |
| GET | `/admin/attendance/overview` | Color-coded health overview |
| GET | `/admin/reports/attendance` | Attendance report |
| GET | `/admin/reports/fines` | Fine report |
| POST | `/admin/control/reset-password` | Reset student password |
| GET | `/admin/control/export-pdf` | Export PDF report |

---

## Project Structure

```
artifacts/api-server/
├── src/
│   ├── index.ts              # Express app setup, route registration
│   ├── lib/
│   │   └── auth.ts           # JWT sign/verify, hashPassword, requireRole helpers
│   └── routes/
│       ├── auth.ts           # /api/auth/*
│       ├── student.ts        # /api/student/* (includes committee routes)
│       ├── professor.ts      # /api/professor/*
│       ├── admin.ts          # /api/admin/*
│       ├── adminStudents.ts  # /api/admin/students
│       ├── adminControl.ts   # /api/admin/control
│       └── upload.ts         # /api/upload/signature
├── build.mjs                 # esbuild bundler config
└── package.json
```

---

## Database Schema

Managed via **Drizzle ORM** in `lib/db/src/schema/`. Run migrations with:

```bash
pnpm --filter @workspace/db run push   # push schema changes (dev)
pnpm --filter @workspace/scripts run seed  # seed with admin + sample data
```

Key tables: `users`, `students`, `tgms`, `roles`, `attendance_sessions`, `attendance_records`, `tasks`, `task_assignees`, `fine_settings`, `leave_requests`, `notifications`, `permissions`.

---

## Fine Calculation

```
totalFine = absences × finePerAbsence × multiplier
```

Where `multiplier = managementMultiplier (default 2)` if the student has a committee role, otherwise `1`.

---

## Deployment

Build the server bundle:
```bash
pnpm --filter @workspace/api-server run build
```

This produces a single CJS bundle at `artifacts/api-server/dist/index.js`.

Serve in production:
```bash
node artifacts/api-server/dist/index.js
```

All required env vars must be set before starting.
