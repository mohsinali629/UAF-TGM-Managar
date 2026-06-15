# TGM Admin Dashboard — Developer Documentation

## Overview

The TGM Admin Dashboard is a React + Vite web application for system administrators to:

- Manage professors, TGMs, and students
- View attendance health overview with color-coded indicators
- Generate and export PDF reports (attendance + fines)
- Reset student passwords
- Monitor the entire system

Built with:
- **React 19** + **Vite 6**
- **TypeScript 5.9**
- **Tailwind CSS** + **shadcn/ui** components
- **TanStack React Query** + **@workspace/api-client-react** generated hooks
- **wouter** for client-side routing

---

## Prerequisites

| Requirement | Version |
|---|---|
| Node.js | 24.x |
| pnpm | 9.x |

---

## Environment Variables

No `.env` file needed for the dashboard — it communicates with the API through the shared reverse proxy. The Vite dev server automatically proxies `/api/*` requests to the API server.

In production (deployed), both the dashboard and API are served behind the same domain; the proxy handles routing.

---

## Running Locally

```bash
# From monorepo root
pnpm --filter @workspace/admin-dashboard run dev
```

The dev server starts on the port assigned by the `PORT` environment variable (configured by the workflow).

---

## Project Structure

```
artifacts/admin-dashboard/
├── src/
│   ├── main.tsx              # React entry point
│   ├── App.tsx               # Router setup (wouter)
│   ├── lib/
│   │   └── utils.ts          # cn() helper, shared utilities
│   ├── pages/
│   │   ├── login.tsx          # Admin login page
│   │   ├── dashboard.tsx      # Overview — stats, health cards
│   │   ├── professors.tsx     # Professor management
│   │   ├── tgms.tsx           # TGM management
│   │   ├── students.tsx       # Global student list
│   │   ├── reports.tsx        # Attendance + fine reports with PDF export
│   │   └── attendance.tsx     # Per-TGM attendance health overview
│   ├── components/
│   │   ├── ui/                # shadcn/ui components (Button, Card, Dialog, etc.)
│   │   ├── layout/            # Sidebar, header, main layout
│   │   └── ...
│   └── context/
│       └── AuthContext.tsx    # Admin JWT auth — token in localStorage
└── index.html
```

---

## Authentication

The dashboard uses the same JWT auth as the mobile app:
- Token stored in `localStorage` as `tgm_token`
- Only users with `role: "admin"` can access the dashboard
- Login via `POST /api/auth/login` — redirects to `/` on success

**Default admin credentials:**
```
Email:    admin@tgm.edu
Password: Admin@123
```

---

## Key Features

### Dashboard Overview
- Total professors, TGMs, and students
- Attendance health cards (color-coded: 🟢 ≥75%, 🟡 51-74%, 🔴 ≤50%)
- Quick-access navigation

### Professor Management
- Create, edit, delete professors
- Assign professors to TGMs
- View professor TGM assignments

### TGM Management
- Create TGMs with code, day, time, venue
- Assign professor to TGM
- View TGM details and student counts

### Student Management
- Global student list across all TGMs
- Search and filter by TGM, degree, semester
- Reset student password (sets to `12345678`, forces change on next login)

### Attendance Reports
- Per-session attendance breakdown
- Export full attendance report as PDF
- Filter by TGM and date range

### Fine Reports
- Per-student fine totals
- Management role multiplier shown (2× for committee members)
- Export fine report as PDF

---

## Codegen

API hooks are auto-generated. To regenerate after OpenAPI spec changes:

```bash
pnpm --filter @workspace/api-spec run codegen
```

This updates:
- `lib/api-client-react/src/generated/api.ts` — React Query hooks
- `lib/api-zod/src/generated/api.ts` — Zod validation schemas

---

## Building for Production

```bash
pnpm --filter @workspace/admin-dashboard run build
# or from repo root:
pnpm run build
```

Output is in `artifacts/admin-dashboard/dist/`. Serve as static files behind any web server or CDN.

---

## Deployment

The admin dashboard is deployed as a static Vite build served by its own Express wrapper. The `serve.js` script in the admin-dashboard serves both the static files and proxies `/api/*` to the API server.

When deploying to Replit, both apps are behind the shared reverse proxy:
- Admin dashboard → `/`
- API server → `/api`

No additional configuration needed — the proxy handles routing automatically.

---

## Design Conventions

- Use shadcn/ui components from `src/components/ui/`
- Toast notifications via `useToast()` from `@/hooks/use-toast`
- Table data uses `@tanstack/react-table` for sorting/filtering
- Currency displayed as `RM {amount}` (Malaysian Ringgit)
- Dates formatted in `en-GB` locale (`DD/MM/YYYY`)
