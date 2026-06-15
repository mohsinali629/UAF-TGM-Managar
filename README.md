# TGM Management System

A full-stack **Tutorial Group Meeting (TGM)** management platform for universities, built for administrators, professors, and students.

## ✨ Features

| Area | Features |
|---|---|
| **Admin** | Manage professors, TGMs, students · Attendance health overview · PDF reports · Password reset |
| **Professor** | Create sessions · Mark attendance · Assign tasks · Manage fines · Leave requests · Notifications |
| **Student** | View attendance, tasks, fines · Submit leave requests · Committee attendance management |
| **Committee** | Presidents/VP/GS can create sessions, mark attendance, and submit — from the mobile app |

## 🏗 Architecture

```
┌─────────────────────────────────────────────────────┐
│                     Client Layer                    │
│                                                     │
│  ┌─────────────────┐      ┌─────────────────────┐  │
│  │  Admin Dashboard│      │   Mobile App (Expo) │  │
│  │  React + Vite   │      │   React Native      │  │
│  └────────┬────────┘      └──────────┬──────────┘  │
└───────────┼───────────────────────────┼─────────────┘
            │ HTTPS / REST              │ HTTPS / REST
┌───────────┼───────────────────────────┼─────────────┐
│           ▼                           ▼             │
│          ┌─────────────────────────────┐            │
│          │       API Server             │            │
│          │   Express 5 · Node.js 20+   │            │
│          │   Custom JWT Auth            │            │
│          └──────────────┬──────────────┘            │
│                         │                           │
│          ┌──────────────▼──────────────┐            │
│          │     Supabase (PostgreSQL)    │            │
│          │     Drizzle ORM             │            │
│          └─────────────────────────────┘            │
│                                                     │
│  ┌─────────────────────────────────────────────┐   │
│  │  Cloudinary — Photo uploads (sessions)      │   │
│  └─────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────┘
```

## 📦 Monorepo structure

```
tgm-management-system/
├── artifacts/
│   ├── api-server/          # Express 5 REST API
│   ├── admin-dashboard/     # React + Vite web app
│   └── mobile-app/          # Expo React Native app
├── lib/
│   ├── db/                  # Drizzle ORM schema + client
│   ├── api-spec/            # OpenAPI 3.1 spec (source of truth)
│   ├── api-client-react/    # Generated TanStack Query hooks
│   └── api-zod/             # Generated Zod validation schemas
├── scripts/                 # Database seed + utilities
├── docs/                    # Detailed guides
│   ├── local-setup.md       # Local development guide
│   ├── deployment.md        # Deploy to Railway / Vercel / EAS
│   ├── api-reference.md     # Full API endpoint reference
│   └── architecture.md      # System design decisions
├── .env.example             # All required env vars
├── pnpm-workspace.yaml      # Workspace + catalog pins
└── tsconfig.base.json       # Shared TypeScript config
```

## 🚀 Quick start

```bash
# 1. Install
pnpm install

# 2. Configure
cp .env.example .env
# Edit .env — fill in Supabase URL + Cloudinary credentials

# 3. Push schema + seed data
pnpm --filter @workspace/db run push
pnpm --filter @workspace/scripts run seed

# 4. Start all services (3 terminals)
PORT=8080 pnpm --filter @workspace/api-server run dev        # API
PORT=5173 pnpm --filter @workspace/admin-dashboard run dev   # Dashboard
EXPO_PUBLIC_DOMAIN=localhost:8080 pnpm --filter @workspace/mobile-app run dev  # Mobile
```

See **[docs/local-setup.md](docs/local-setup.md)** for the full guide.

## 🛠 Tech stack

| Layer | Technology |
|---|---|
| API server | Node.js 20, Express 5, TypeScript 5.9, esbuild |
| Admin dashboard | React 19, Vite 7, Tailwind CSS, shadcn/ui, wouter |
| Mobile app | Expo SDK 54, React Native 0.81, Expo Router v6 |
| Database | PostgreSQL (Supabase) · Drizzle ORM |
| Validation | Zod v4 · drizzle-zod · Orval codegen |
| Auth | Custom HMAC-SHA256 JWT (SESSION_SECRET) |
| Photo storage | Cloudinary |
| Data fetching | TanStack React Query v5 |

## 📚 Documentation

- [Local Setup Guide](docs/local-setup.md)
- [Deployment Guide](docs/deployment.md)
- [API Reference](docs/api-reference.md)
- [Architecture & Design Decisions](docs/architecture.md)

## 🔑 Default credentials (after seed)

| Role | Email | Password |
|---|---|---|
| Admin | admin@tgm.edu | Admin@123 |
| Professor | ahmad.zaidi@university.edu | Prof@123 |
| Professor | siti.rahimah@university.edu | Prof@123 |
| Professor | lee.kahmeng@university.edu | Prof@123 |

Professors are forced to change their password on first login.
