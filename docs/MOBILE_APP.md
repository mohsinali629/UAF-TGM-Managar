# TGM Mobile App — Developer Documentation

## Overview

The TGM Mobile App is a cross-platform React Native (Expo) application built with:

- **Expo SDK 54** + **Expo Router v6** (file-based routing, tab navigation)
- **React Native 0.81** + **TypeScript 5.9**
- **TanStack React Query** for server state management
- **@workspace/api-client-react** — generated TanStack Query hooks (Orval codegen)
- **Linear Gradient headers**, shadow tokens, colored avatars — design system via `useColors()`

---

## Prerequisites

| Requirement | Version |
|---|---|
| Node.js | 24.x |
| pnpm | 9.x |
| Expo CLI | 54.x |
| Android Studio / Xcode (for native) | latest |

---

## Environment Variables

Create `artifacts/mobile-app/.env` (or configure in your Expo environment):

```
EXPO_PUBLIC_DOMAIN=<your-replit-dev-domain-or-api-hostname>
```

For local dev this is `<your-repl-slug>.<user>.replit.dev`. In production, use your deployed API domain.

---

## Running Locally (Development)

```bash
# From monorepo root
pnpm --filter @workspace/mobile-app run dev
```

Or for Expo CLI directly:
```bash
cd artifacts/mobile-app
npx expo start --localhost --port 8081
```

Scan the QR code in Expo Go (iOS/Android) or press `w` for web preview.

---

## Project Structure

```
artifacts/mobile-app/
├── app/
│   ├── _layout.tsx              # Root layout — AuthProvider + QueryClient
│   ├── login.tsx                # Login screen (email or AG number)
│   ├── register.tsx             # Student self-registration
│   ├── change-password.tsx      # Forced password change (first login)
│   ├── (professor)/             # Professor tab group
│   │   ├── _layout.tsx          # Tab bar (Home, Sessions, Students, Roles, Notifications, Leave, Profile)
│   │   ├── index.tsx            # Professor home — TGM overview + stats
│   │   ├── sessions.tsx         # Session list
│   │   ├── session/[id].tsx     # Session detail — mark attendance, submit
│   │   ├── students.tsx         # Student list — add/edit/delete
│   │   ├── roles.tsx            # Committee role assignment
│   │   ├── notifications.tsx    # Send notifications
│   │   ├── leave.tsx            # Leave request management
│   │   └── profile.tsx          # Fine settings, tasks, change password
│   └── (student)/               # Student tab group
│       ├── _layout.tsx          # Tab bar (Home, Attendance, Tasks, Fines, Profile) + hidden committee routes
│       ├── index.tsx            # Student home — attendance ring, TGM info, committee button
│       ├── attendance.tsx       # Personal attendance history
│       ├── tasks.tsx            # Assigned tasks
│       ├── fines.tsx            # Fine breakdown
│       ├── profile.tsx          # Profile info, leave requests, change password
│       ├── committee-sessions.tsx       # Committee session list (president/vp/gs)
│       └── committee-session/[id].tsx  # Mark + submit attendance (committee)
├── components/
│   ├── ChangePasswordModal.tsx  # Reusable change-password bottom sheet
│   └── ...
├── context/
│   └── AuthContext.tsx          # Auth state — user, token, signIn, signOut, refreshUser
├── hooks/
│   ├── useColors.ts             # Design token hook (light/dark aware)
│   └── useOfflineAttendance.ts  # Offline queue + sync for attendance marking
└── utils/
    └── committeeApi.ts          # Direct fetch wrappers for committee-only endpoints
```

---

## Authentication

- **JWT** stored in `AsyncStorage` under key `tgm_token`
- **User object** stored under key `tgm_user` (includes `committeeRole` for students)
- `AuthContext` provides `user`, `token`, `signIn`, `signOut`, `refreshUser`
- On login, students with qualifying committee roles have `committeeRole` fetched from profile and stored

### User Roles

| System Role | Access |
|---|---|
| `admin` | Professor portal + admin dashboard |
| `professor` | Professor portal |
| `student` | Student portal |
| `student` + `committeeRole: president` | Student portal + can create sessions + mark + submit |
| `student` + `committeeRole: vice_president` | Student portal + can mark + submit (no create) |
| `student` + `committeeRole: general_secretary` | Student portal + can mark + submit (no create) |

---

## Committee Attendance Feature

Students with `president`, `vice_president`, or `general_secretary` committee roles see a **"Manage Attendance"** card on their home screen. This navigates to the committee attendance flow:

1. **Session list** (`committee-sessions.tsx`) — view all sessions; presidents can create new ones
2. **Session detail** (`committee-session/[id].tsx`) — mark each student as Present / Absent / Leave; submit with photo + GPS

**API endpoints** used (all under `/api/student/committee/`):
- `GET /sessions` — list sessions
- `POST /sessions` — create session (president only)
- `GET /sessions/:id` — session detail
- `GET /students` — TGM student list (committee members only)
- `GET /sessions/:sessionId/records` — attendance records for a session
- `POST /sessions/:sessionId/records` — mark attendance
- `POST /sessions/:id/submit` — submit with photo + GPS

---

## Offline Attendance Sync

The `useOfflineAttendance` hook (`hooks/useOfflineAttendance.ts`) provides:

- **`enqueueOrMark(studentId, status, onlineAction)`** — attempts the API call; if offline, saves to AsyncStorage queue
- **`syncPending()`** — flushes the queue when connectivity is restored
- **`pendingCount`** — number of unsynced records for the current session
- Auto-syncs when the app comes to foreground (`AppState` listener)
- Online detection uses a lightweight HEAD request to Google

---

## Change Password

Both professor and student profile screens include a **"Change Password"** button that opens a bottom-sheet modal (`ChangePasswordModal`). It calls `POST /api/auth/change-password` with `{ currentPassword, newPassword }`.

---

## Building for Production

### Web (Expo Web)
```bash
pnpm --filter @workspace/mobile-app run build
```

### Android APK
```bash
cd artifacts/mobile-app
npx eas build --platform android --profile preview
```

### iOS
```bash
cd artifacts/mobile-app
npx eas build --platform ios
```

Requires an Expo EAS account and Apple Developer account for iOS.

---

## Design System

All colors and spacing come from `useColors()` (defined in `hooks/useColors.ts`). Never hardcode color values — always use tokens from this hook to support light/dark mode.

Key tokens: `colors.primary`, `colors.card`, `colors.background`, `colors.foreground`, `colors.muted`, `colors.mutedForeground`, `colors.border`, `colors.shadow`, `colors.success`, `colors.warning`, `colors.destructive`.
