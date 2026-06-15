#!/usr/bin/env tsx
/**
 * Generates a professional, self-contained monorepo ZIP for local development.
 *
 * Run:   pnpm --filter @workspace/scripts run generate-zip
 * Out:   attached_assets/tgm_monorepo.zip
 */

import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const _require = createRequire(import.meta.url);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const AdmZip: any = _require("adm-zip");

// ─── Paths ───────────────────────────────────────────────────────────────────

const ROOT = path.resolve(__dirname, "../..");
const OUT_DIR = path.join(ROOT, "attached_assets");
const ZIP_PATH = path.join(OUT_DIR, "tgm_monorepo.zip");
const ZIP_ROOT = "tgm-management-system";

// ─── Skip lists ──────────────────────────────────────────────────────────────

/** Basenames skipped anywhere in the tree */
const SKIP_ANYWHERE = new Set([
  "node_modules", ".git", "dist", ".expo", ".turbo", "coverage",
  ".local", ".agents", ".config", ".cache", ".replit-artifact", ".zip-build",
]);

/** Direct children of ROOT that are skipped */
const SKIP_ROOT_ONLY = new Set([
  ".replit", ".replitignore", "replit.nix", "replit.md",
  "attached_assets", "zipFile.zip",
]);

/** Exclude the mockup-sandbox — it's a Replit canvas tool, not needed locally */
const SKIP_ARTIFACTS = new Set(["mockup-sandbox"]);

const SKIP_EXT = new Set([".tsbuildinfo"]);

// ─── File walker ─────────────────────────────────────────────────────────────

interface Entry { zip: string; disk: string }

function walk(src: string, zipRel: string, out: Entry[], isRoot = false): void {
  let stat: fs.Stats;
  try { stat = fs.lstatSync(src); } catch { return; }
  if (stat.isSymbolicLink()) return;

  const base = path.basename(src);
  if (isRoot && SKIP_ROOT_ONLY.has(base)) return;
  if (SKIP_ANYWHERE.has(base)) return;
  if (SKIP_EXT.has(path.extname(base))) return;

  // Skip mockup-sandbox artifact
  if (src.startsWith(path.join(ROOT, "artifacts")) && SKIP_ARTIFACTS.has(base)) return;

  if (stat.isDirectory()) {
    let children: string[];
    try { children = fs.readdirSync(src); } catch { return; }
    for (const c of children) walk(path.join(src, c), path.join(zipRel, c), out);
  } else if (stat.isFile()) {
    out.push({ disk: src, zip: zipRel.split(path.sep).join("/") });
  }
}

// ─── Generated files ─────────────────────────────────────────────────────────

const README = `# TGM Management System

A full-stack **Tutorial Group Meeting (TGM)** management platform for universities, built for administrators, professors, and students.

## ✨ Features

| Area | Features |
|---|---|
| **Admin** | Manage professors, TGMs, students · Attendance health overview · PDF reports · Password reset |
| **Professor** | Create sessions · Mark attendance · Assign tasks · Manage fines · Leave requests · Notifications |
| **Student** | View attendance, tasks, fines · Submit leave requests · Committee attendance management |
| **Committee** | Presidents/VP/GS can create sessions, mark attendance, and submit — from the mobile app |

## 🏗 Architecture

\`\`\`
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
\`\`\`

## 📦 Monorepo structure

\`\`\`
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
\`\`\`

## 🚀 Quick start

\`\`\`bash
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
\`\`\`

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
`;

const GITIGNORE = `# ── Build outputs ──────────────────────────────────────────
dist/
out/
build/
.next/
*.tsbuildinfo

# ── Dependencies ────────────────────────────────────────────
node_modules/
.pnpm-store/

# ── Environment ─────────────────────────────────────────────
.env
.env.local
.env.*.local

# ── Expo / React Native ─────────────────────────────────────
.expo/
.expo-shared/
*.jks
*.p8
*.p12
*.key
*.mobileprovision
*.orig.*
web-build/

# ── IDE ─────────────────────────────────────────────────────
.idea/
.vscode/*
!.vscode/settings.json
!.vscode/extensions.json
!.vscode/launch.json
!.vscode/tasks.json
*.swp
*.swo
.DS_Store
Thumbs.db

# ── Logs ────────────────────────────────────────────────────
logs/
*.log
npm-debug.log*
yarn-debug.log*
yarn-error.log*

# ── Testing ─────────────────────────────────────────────────
coverage/

# ── Misc ────────────────────────────────────────────────────
*.local
.turbo/
.cache/
`;

const ENV_EXAMPLE = `# ╔══════════════════════════════════════════════════════════════════╗
# ║         TGM MANAGEMENT SYSTEM — ENVIRONMENT VARIABLES           ║
# ╚══════════════════════════════════════════════════════════════════╝
#
#  Copy this file:  cp .env.example .env
#  Then fill in the values for your environment.
#
#  ⚠️  NEVER commit the real .env file to version control.
#  ⚠️  SESSION_SECRET must stay the same after initial setup —
#     changing it invalidates all existing sessions and passwords.
#
# ──────────────────────────────────────────────────────────────────


# ═══════════════════════════════════════════════
# 1. DATABASE  (Supabase PostgreSQL)
# ═══════════════════════════════════════════════
#
#  How to get this:
#  → Go to https://supabase.com → New project
#  → Project Settings → Database → Connection string → URI
#  → Use "Transaction" mode (port 6543) for serverless, or
#    "Session" mode (port 5432) for long-lived connections
#
DATABASE_URL=postgresql://postgres.[ref]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres


# ═══════════════════════════════════════════════
# 2. AUTH SECRET
# ═══════════════════════════════════════════════
#
#  Any strong random string — minimum 32 characters.
#  Used to sign JWT tokens and derive password hashes.
#
#  Generate one:
#    node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
#
SESSION_SECRET=replace-with-a-minimum-32-character-random-string


# ═══════════════════════════════════════════════
# 3. CLOUDINARY  (Photo storage)
# ═══════════════════════════════════════════════
#
#  How to get this:
#  → Go to https://cloudinary.com → Sign up (free)
#  → Dashboard → Copy Cloud Name, API Key, API Secret
#  → Settings → Upload → Add upload preset
#     · Set signing mode: "Unsigned"
#     · Note the preset name
#
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
CLOUDINARY_UPLOAD_PRESET=your_unsigned_upload_preset_name


# ═══════════════════════════════════════════════
# 4. MOBILE APP  (Expo)
# ═══════════════════════════════════════════════
#
#  The hostname where your API server is reachable from the mobile app.
#  Do NOT include "https://" — hostname only.
#
#  Local web preview:       localhost:8080
#  Phone on same WiFi:      192.168.x.x:8080   (your machine's LAN IP)
#  Deployed API:            your-api.railway.app
#
EXPO_PUBLIC_DOMAIN=localhost:8080
`;

const CONTRIBUTING = `# Contributing Guide

## Prerequisites

- Node.js 20+ (LTS)
- pnpm 9+
- PostgreSQL 15+ or a Supabase project

## Getting started

\`\`\`bash
git clone <repo-url>
cd tgm-management-system
pnpm install
cp .env.example .env
# fill in .env, then:
pnpm --filter @workspace/db run push
pnpm --filter @workspace/scripts run seed
\`\`\`

## Development workflow

1. **API changes** — edit \`artifacts/api-server/src/routes/\`
2. **OpenAPI spec changes** — edit \`lib/api-spec/openapi.yaml\`, then run codegen:
   \`\`\`bash
   pnpm --filter @workspace/api-spec run codegen
   \`\`\`
3. **Schema changes** — edit \`lib/db/src/schema/\`, then push:
   \`\`\`bash
   pnpm --filter @workspace/db run push
   \`\`\`
4. **Admin dashboard changes** — edit \`artifacts/admin-dashboard/src/\`
5. **Mobile app changes** — edit \`artifacts/mobile-app/app/\`

## Type checking

\`\`\`bash
pnpm run typecheck           # full check across all packages
pnpm run typecheck:libs      # build composite libs only
\`\`\`

## Code style

- TypeScript strict mode everywhere
- ESLint + Prettier (run on save with VS Code)
- No \`console.log\` in server code — use \`req.log\` or the \`logger\` singleton
- All colors/tokens in mobile app come from \`useColors()\` — never hardcode hex values

## Architecture decisions

See [docs/architecture.md](docs/architecture.md).
`;

const VSCODE_EXTENSIONS = JSON.stringify({
  recommendations: [
    "dbaeumer.vscode-eslint",
    "esbenp.prettier-vscode",
    "bradlc.vscode-tailwindcss",
    "expo.vscode-expo-tools",
    "humao.rest-client",
    "prisma.prisma",
    "mtxr.sqltools",
    "yoavbls.pretty-ts-errors",
  ],
}, null, 2);

const VSCODE_SETTINGS = JSON.stringify({
  "editor.formatOnSave": true,
  "editor.defaultFormatter": "esbenp.prettier-vscode",
  "editor.codeActionsOnSave": { "source.fixAll.eslint": "explicit" },
  "typescript.tsdk": "node_modules/typescript/lib",
  "typescript.enablePromptUseWorkspaceTsdk": true,
  "eslint.workingDirectories": [
    { "pattern": "artifacts/*/" },
    { "pattern": "lib/*/" },
    "scripts",
  ],
  "tailwindCSS.experimental.classRegex": [
    ["cn\\(([^)]*)\\)", "\"([^\"]*)\""],
  ],
  "files.associations": {
    "*.css": "tailwindcss",
  },
}, null, 2);

const VSCODE_LAUNCH = JSON.stringify({
  version: "0.2.0",
  configurations: [
    {
      name: "Debug API Server",
      type: "node",
      request: "launch",
      program: "${workspaceFolder}/artifacts/api-server/dist/index.mjs",
      preLaunchTask: "Build API",
      envFile: "${workspaceFolder}/.env",
      env: { PORT: "8080" },
      sourceMaps: true,
      outFiles: ["${workspaceFolder}/artifacts/api-server/dist/**/*.js"],
      console: "integratedTerminal",
    },
    {
      name: "Debug API Server (tsx watch)",
      type: "node",
      request: "launch",
      runtimeExecutable: "pnpm",
      runtimeArgs: ["--filter", "@workspace/api-server", "run", "dev"],
      envFile: "${workspaceFolder}/.env",
      env: { PORT: "8080" },
      console: "integratedTerminal",
      skipFiles: ["<node_internals>/**"],
    },
  ],
}, null, 2);

const VSCODE_TASKS = JSON.stringify({
  version: "2.0.0",
  tasks: [
    {
      label: "Build API",
      type: "shell",
      command: "pnpm --filter @workspace/api-server run build",
      group: "build",
      presentation: { reveal: "silent" },
    },
    {
      label: "Start All Services",
      dependsOn: ["API Server", "Admin Dashboard", "Mobile App"],
      dependsOrder: "parallel",
    },
    {
      label: "API Server",
      type: "shell",
      command: "PORT=8080 pnpm --filter @workspace/api-server run dev",
      envFile: "${workspaceFolder}/.env",
      isBackground: true,
      presentation: { panel: "dedicated", reveal: "always" },
    },
    {
      label: "Admin Dashboard",
      type: "shell",
      command: "PORT=5173 pnpm --filter @workspace/admin-dashboard run dev",
      isBackground: true,
      presentation: { panel: "dedicated", reveal: "always" },
    },
    {
      label: "Mobile App",
      type: "shell",
      command: "EXPO_PUBLIC_DOMAIN=localhost:8080 PORT=8081 pnpm --filter @workspace/mobile-app run dev",
      envFile: "${workspaceFolder}/.env",
      isBackground: true,
      presentation: { panel: "dedicated", reveal: "always" },
    },
    {
      label: "Type Check All",
      type: "shell",
      command: "pnpm run typecheck",
      group: { kind: "test", isDefault: true },
      presentation: { reveal: "always" },
    },
  ],
}, null, 2);

const DOC_LOCAL_SETUP = `# Local Development Setup

This guide walks you through setting up the full TGM Management System on your local machine.

---

## Prerequisites

| Tool | Min version | Install |
|---|---|---|
| Node.js | 20 LTS | https://nodejs.org |
| pnpm | 9.x | \`npm install -g pnpm\` |
| Git | any | https://git-scm.com |
| Expo CLI | 54.x | \`npm install -g @expo/cli\` (optional) |

---

## Step 1 — Install dependencies

\`\`\`bash
pnpm install
\`\`\`

This installs all packages across all workspace packages in one command.

---

## Step 2 — Set up external services

### 2a. Supabase (database)

1. Go to [supabase.com](https://supabase.com) → **New project**
2. Note your project password
3. **Project Settings → Database → Connection string → URI**
4. Copy the **Transaction** pooler URL (port 6543) — use this as \`DATABASE_URL\`
   \`\`\`
   postgresql://postgres.[ref]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres
   \`\`\`
   > If using direct connection (local/dev machine), use port 5432 instead.

### 2b. Cloudinary (photo uploads)

1. Go to [cloudinary.com](https://cloudinary.com) → Sign up (free tier is sufficient)
2. Dashboard → copy **Cloud Name**, **API Key**, **API Secret**
3. **Settings → Upload → Upload presets → Add upload preset**
   - Signing mode: **Unsigned**
   - Note the preset name

### 2c. Generate SESSION_SECRET

\`\`\`bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
\`\`\`

---

## Step 3 — Configure environment

\`\`\`bash
cp .env.example .env
\`\`\`

Open \`.env\` and fill in every value:

\`\`\`env
DATABASE_URL=postgresql://...     # from Supabase (Step 2a)
SESSION_SECRET=...                # generated in Step 2c
CLOUDINARY_CLOUD_NAME=...
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...
CLOUDINARY_UPLOAD_PRESET=...
EXPO_PUBLIC_DOMAIN=localhost:8080
\`\`\`

---

## Step 4 — Push database schema

\`\`\`bash
pnpm --filter @workspace/db run push
\`\`\`

This creates all tables in your Supabase database.

---

## Step 5 — Seed sample data

\`\`\`bash
pnpm --filter @workspace/scripts run seed
\`\`\`

Creates:
- 1 admin account (\`admin@tgm.edu\` / \`Admin@123\`)
- 3 professors with TGMs and students
- Sample attendance sessions, tasks, fines, notifications

---

## Step 6 — Start the services

Use the VS Code **Task Runner** (Ctrl+Shift+B → "Start All Services") or open three terminals:

### Terminal 1 — API Server (port 8080)
\`\`\`bash
PORT=8080 pnpm --filter @workspace/api-server run dev
\`\`\`

### Terminal 2 — Admin Dashboard (port 5173)
\`\`\`bash
PORT=5173 pnpm --filter @workspace/admin-dashboard run dev
\`\`\`

### Terminal 3 — Mobile App (Expo)
\`\`\`bash
EXPO_PUBLIC_DOMAIN=localhost:8080 pnpm --filter @workspace/mobile-app run dev
\`\`\`

Then:
- Press **\`w\`** — web browser preview
- Press **\`a\`** — Android emulator (requires Android Studio)
- Press **\`i\`** — iOS simulator (requires Xcode on macOS)
- Scan QR code with **Expo Go** on your phone

> **Testing on a physical phone?**  
> Replace \`localhost:8080\` in \`EXPO_PUBLIC_DOMAIN\` with your machine's LAN IP:
> \`\`\`bash
> ipconfig getifaddr en0       # macOS
> ip route get 1 | awk '{print $7}'  # Linux
> ipconfig | findstr IPv4     # Windows
> \`\`\`

---

## Codegen (after OpenAPI spec changes)

If you modify \`lib/api-spec/openapi.yaml\`:

\`\`\`bash
pnpm --filter @workspace/api-spec run codegen
\`\`\`

This regenerates:
- \`lib/api-client-react/src/generated/api.ts\` — TanStack Query hooks
- \`lib/api-zod/src/generated/api.ts\` — Zod validation schemas

---

## Type checking

\`\`\`bash
pnpm run typecheck          # check everything
pnpm run typecheck:libs     # build composite libs (faster)
\`\`\`

---

## Default credentials

| Role | Email | Password | Notes |
|---|---|---|---|
| Admin | admin@tgm.edu | Admin@123 | Full access |
| Professor | ahmad.zaidi@university.edu | Prof@123 | Forced change on first login |
| Professor | siti.rahimah@university.edu | Prof@123 | Forced change on first login |
| Professor | lee.kahmeng@university.edu | Prof@123 | Forced change on first login |

---

## Troubleshooting

**\`pnpm install\` fails**
→ Check Node.js ≥ 20 (\`node --version\`) and pnpm ≥ 9 (\`pnpm --version\`).

**\`pnpm --filter @workspace/db run push\` fails**
→ Check your \`DATABASE_URL\` is correct and the Supabase project is active.  
→ Try connecting directly: \`psql "$DATABASE_URL" -c "\\\\l"\`

**Mobile app can't reach the API on a physical device**
→ Use your LAN IP in \`EXPO_PUBLIC_DOMAIN\`, not \`localhost\`.

**Photo upload fails**
→ Verify all 4 Cloudinary variables are set and the upload preset exists and is **Unsigned**.

**Port already in use**
→ Change the PORT value (e.g. \`PORT=3001\`) and update \`EXPO_PUBLIC_DOMAIN\` accordingly.
`;

const DOC_DEPLOYMENT = `# Deployment Guide

Deploy the three services independently to cloud platforms.

---

## API Server

### Option A: Railway (recommended — free tier available)

1. [railway.app](https://railway.app) → New project → Deploy from GitHub
2. Select \`artifacts/api-server\`
3. Add environment variables (copy from your \`.env\`):
   - \`DATABASE_URL\`
   - \`SESSION_SECRET\`
   - \`CLOUDINARY_CLOUD_NAME\`, \`CLOUDINARY_API_KEY\`, \`CLOUDINARY_API_SECRET\`, \`CLOUDINARY_UPLOAD_PRESET\`
4. Set the start command:
   \`\`\`
   node dist/index.mjs
   \`\`\`
5. Build command:
   \`\`\`
   pnpm install && pnpm --filter @workspace/api-server run build
   \`\`\`

Railway auto-assigns a domain like \`https://your-api.railway.app\`.

### Option B: Render

1. [render.com](https://render.com) → New Web Service
2. Root directory: \`artifacts/api-server\`
3. Build command: \`pnpm install && pnpm run build\`
4. Start command: \`node dist/index.mjs\`
5. Add same environment variables as above

### Option C: Fly.io

\`\`\`bash
cd artifacts/api-server
fly launch
fly secrets set DATABASE_URL="..." SESSION_SECRET="..." # etc.
fly deploy
\`\`\`

---

## Admin Dashboard

### Option A: Vercel (recommended)

\`\`\`bash
cd artifacts/admin-dashboard
npx vercel
\`\`\`

Or connect via GitHub at [vercel.com](https://vercel.com):
- Root directory: \`artifacts/admin-dashboard\`
- Build command: \`pnpm --filter @workspace/admin-dashboard run build\`
- Output directory: \`dist\`
- No environment variables needed (talks to API via relative URLs — configure \`VITE_API_URL\` if hosting separately)

### Option B: Netlify

\`\`\`bash
cd artifacts/admin-dashboard
npx netlify deploy --build
\`\`\`

- Base directory: \`artifacts/admin-dashboard\`
- Build command: \`pnpm run build\`
- Publish directory: \`dist\`

### API URL configuration

If the admin dashboard and API are on different domains, set in your build environment:
\`\`\`
VITE_API_URL=https://your-api.railway.app
\`\`\`

---

## Mobile App

### Build with Expo Application Services (EAS)

\`\`\`bash
npm install -g eas-cli
eas login
cd artifacts/mobile-app
eas build:configure
\`\`\`

Set production API domain in \`.env\` or \`eas.json\`:
\`\`\`json
{
  "build": {
    "production": {
      "env": {
        "EXPO_PUBLIC_DOMAIN": "your-api.railway.app"
      }
    }
  }
}
\`\`\`

#### Android APK / AAB
\`\`\`bash
eas build --platform android --profile preview   # APK (testing)
eas build --platform android --profile production  # AAB (Play Store)
\`\`\`

#### iOS IPA
\`\`\`bash
eas build --platform ios --profile production
\`\`\`
Requires Apple Developer account ($99/year) and Xcode on macOS.

#### Submit to stores
\`\`\`bash
eas submit --platform android
eas submit --platform ios
\`\`\`

---

## Database migrations (production)

After schema changes, push to production:
\`\`\`bash
DATABASE_URL=<production-url> pnpm --filter @workspace/db run push
\`\`\`

Or use Drizzle migrations (safer for production):
\`\`\`bash
pnpm --filter @workspace/db run generate   # generate migration files
DATABASE_URL=<production-url> pnpm --filter @workspace/db run migrate
\`\`\`

---

## Recommended setup summary

| Service | Platform | Free tier |
|---|---|---|
| API Server | Railway or Render | ✅ Yes |
| Admin Dashboard | Vercel or Netlify | ✅ Yes |
| Database | Supabase | ✅ Yes (500 MB) |
| Photo Storage | Cloudinary | ✅ Yes (25 GB) |
| Mobile App | EAS Build | ✅ 30 builds/month |
`;

const DOC_ARCHITECTURE = `# Architecture & Design Decisions

## Authentication

**Custom HMAC-SHA256 JWT — no external library**

- Token signed with \`SESSION_SECRET\` using Node.js \`crypto.createHmac\`
- 7-day expiry, stored in \`localStorage\` (web) or \`AsyncStorage\` (mobile) as \`tgm_token\`
- Password hash: \`SHA-256(password + SESSION_SECRET)\` — no bcrypt to keep esbuild bundling simple

**Why not bcrypt?**  
esbuild bundles to ESM and bcrypt requires native addons which break in the esbuild pipeline.
The SHA-256 approach is secure as long as SESSION_SECRET is strong and private.

**Role hierarchy:** \`admin > professor > student\`  
Admin can call all professor endpoints. Routes guard via \`requireRole(req, res, ["admin", "professor"])\`.

---

## Database

**Drizzle ORM + PostgreSQL (Supabase)**

- Schema defined in \`lib/db/src/schema/\` as TypeScript — single source of truth
- \`drizzle-kit push\` for development schema sync
- For production: generate migration files and apply manually

**Key tables:**
| Table | Purpose |
|---|---|
| \`users\` | Auth accounts (all roles) |
| \`students\` | Student profiles (linked to TGM) |
| \`tgms\` | Tutorial Group Meeting groups |
| \`roles\` | Committee role assignments |
| \`attendance_sessions\` | Individual attendance sessions |
| \`attendance_records\` | Per-student attendance marks |
| \`tasks\` / \`task_assignees\` | Task management |
| \`fine_settings\` | Professor-configured fine amounts |
| \`leave_requests\` | Student leave submissions |
| \`notifications\` | TGM-wide announcements |

---

## API design

**OpenAPI-first contract**

1. Edit \`lib/api-spec/openapi.yaml\` — this is the single source of truth
2. Run \`pnpm --filter @workspace/api-spec run codegen\` to regenerate:
   - TanStack Query hooks (\`lib/api-client-react\`)
   - Zod validation schemas (\`lib/api-zod\`)
3. Server validates inputs/outputs with the generated Zod schemas

**No runtime routing magic** — every route is explicitly registered in \`artifacts/api-server/src/routes/\`.

---

## Fine calculation

\`\`\`
totalFine = absences × finePerAbsence × multiplier
\`\`\`

Where \`multiplier = managementMultiplier (default: 2)\` if the student has a committee role, otherwise \`1\`.

Both \`finePerAbsence\` and \`managementMultiplier\` are configurable per-TGM by the professor.

---

## Offline attendance (mobile)

Committee members (president/VP/GS) can mark attendance offline:

1. \`useOfflineAttendance\` hook wraps every mark action
2. If the API call fails (no connectivity), the record is saved to \`AsyncStorage\`
3. An AppState listener triggers sync when the app returns to foreground
4. Online detection uses a lightweight HEAD request (\`fetch("https://www.google.com/generate_204")\`)
5. Submit is blocked until all offline records are synced

---

## Committee attendance access

Students with \`president\`, \`vice_president\`, or \`general_secretary\` committee roles
gain access to a separate attendance management flow in the mobile app:

- Routes under \`/api/student/committee/\` — never the professor routes
- President: create sessions + mark + submit
- VP / General Secretary: mark + submit (no session creation)
- \`committeeRole\` is fetched at login and synced from profile on every home screen load

---

## Codegen pipeline

\`\`\`
openapi.yaml
    │
    ├─▶ lib/api-zod/src/generated/api.ts          (Zod schemas)
    └─▶ lib/api-client-react/src/generated/api.ts  (TanStack Query hooks)
\`\`\`

Both are generated by **Orval** using \`mode: "single"\` which outputs one file.
After codegen, \`lib/api-zod/src/index.ts\` must only contain:
\`\`\`ts
export * from "./generated/api";
\`\`\`

---

## Logging

Server uses **Pino** for structured JSON logging.
- In route handlers: \`req.log.info({ ... }, "message")\`
- Outside request context: import \`logger\` singleton from \`lib/logger\`
- \`console.log\` is forbidden in server code
`;

const DOC_API_REFERENCE = `# API Reference

Base URL: \`https://your-api.railway.app\`  
All protected routes require header: \`Authorization: Bearer <token>\`

---

## Auth  \`/api/auth\`

| Method | Path | Auth | Body | Description |
|---|---|---|---|---|
| POST | \`/auth/login\` | — | \`{ identifier, password }\` | Login (email or AG number) |
| POST | \`/auth/validate-student\` | — | \`{ agNumber, tgmCode }\` | Validate before registration |
| POST | \`/auth/register-student\` | — | \`{ agNumber, tgmCode, password }\` | Student self-registration |
| POST | \`/auth/change-password\` | Any | \`{ currentPassword, newPassword }\` | Change own password |
| GET | \`/auth/me\` | Any | — | Get current user from token |

---

## Student  \`/api/student\`

All require \`student\` role.

| Method | Path | Description |
|---|---|---|
| GET | \`/student/profile\` | Own profile (includes committeeRole) |
| GET | \`/student/tgm-info\` | TGM details + professor + president info |
| GET | \`/student/attendance\` | Own attendance history |
| GET | \`/student/tasks\` | Assigned tasks |
| POST | \`/student/tasks/:id/complete\` | Mark task as completed |
| GET | \`/student/fines\` | Fine breakdown |
| GET | \`/student/leave-requests\` | Own leave requests |
| POST | \`/student/leave-requests\` | Submit leave request |
| GET | \`/student/notifications\` | TGM notifications |

### Committee  \`/api/student/committee\`

Requires \`president\`, \`vice_president\`, or \`general_secretary\` committee role.

| Method | Path | Roles | Description |
|---|---|---|---|
| GET | \`/committee/students\` | all | All students in own TGM |
| GET | \`/committee/sessions\` | all | List attendance sessions |
| POST | \`/committee/sessions\` | president | Create new session |
| GET | \`/committee/sessions/:id\` | all | Session detail |
| GET | \`/committee/sessions/:id/records\` | all | Attendance records |
| POST | \`/committee/sessions/:id/records\` | all | Mark/update attendance |
| POST | \`/committee/sessions/:id/submit\` | all | Submit with photo + GPS |

---

## Professor  \`/api/professor\`

Requires \`professor\` or \`admin\` role.

| Method | Path | Description |
|---|---|---|
| GET | \`/professor/tgm\` | Own TGM details |
| GET | \`/professor/students\` | List students |
| POST | \`/professor/students\` | Create student |
| POST | \`/professor/students/upload\` | Bulk CSV import |
| GET/PATCH/DELETE | \`/professor/students/:id\` | Get / update / delete student |
| GET/POST | \`/professor/roles\` | List / assign committee roles |
| DELETE | \`/professor/roles/:id\` | Remove committee role |
| GET/POST | \`/professor/sessions\` | List / create sessions |
| GET | \`/professor/sessions/:id\` | Session detail |
| POST | \`/professor/sessions/:id/submit\` | Submit session |
| GET/POST | \`/professor/sessions/:id/records\` | List / mark attendance |
| PATCH | \`/professor/sessions/:id/records/:rid\` | Update record (same day) |
| GET/PATCH | \`/professor/fine-settings\` | Fine per absence + multiplier |
| GET/POST/PATCH/DELETE | \`/professor/tasks\` | Task management |
| GET | \`/professor/leave-requests\` | All leave requests |
| PATCH | \`/professor/leave-requests/:id\` | Approve / reject leave |
| GET/POST | \`/professor/notifications\` | List / send notifications |

---

## Admin  \`/api/admin\`

Requires \`admin\` role.

| Method | Path | Description |
|---|---|---|
| GET/POST | \`/admin/professors\` | List / create professors |
| GET/PATCH/DELETE | \`/admin/professors/:id\` | Manage professor |
| GET/POST | \`/admin/tgms\` | List / create TGMs |
| GET/PATCH/DELETE | \`/admin/tgms/:id\` | Manage TGM |
| GET | \`/admin/students\` | All students (global) |
| GET | \`/admin/attendance/overview\` | Color-coded health overview |
| GET | \`/admin/reports/attendance\` | Attendance report |
| GET | \`/admin/reports/fines\` | Fine report |
| POST | \`/admin/control/reset-password\` | Reset student password |
| GET | \`/admin/control/export-pdf\` | Export PDF report |

---

## Upload  \`/api/upload\`

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | \`/upload/signature\` | Any | Cloudinary signed upload params |

---

## Response format

Success:
\`\`\`json
{ "data": "..." }
\`\`\`

Error:
\`\`\`json
{ "error": "Human-readable message" }
\`\`\`

Authentication error: HTTP 401  
Authorization error: HTTP 403  
Validation error: HTTP 400 with field-level details
`;

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log("\n🏗  TGM Management System — Monorepo ZIP Generator");
  console.log("═".repeat(52));

  console.log("\n📁  Scanning project files...");
  const entries: Entry[] = [];

  for (const child of fs.readdirSync(ROOT)) {
    walk(path.join(ROOT, child), path.join(ZIP_ROOT, child), entries, true);
  }
  console.log(`   ✓ Found ${entries.length} source files`);

  // ── Override .gitignore with a clean professional one ──────────────────────
  // Replace the Replit-specific one during ZIP creation
  const gitignoreEntryIdx = entries.findIndex(e => e.zip === `${ZIP_ROOT}/.gitignore`);
  if (gitignoreEntryIdx >= 0) entries.splice(gitignoreEntryIdx, 1);

  // ── Build ZIP ──────────────────────────────────────────────────────────────
  console.log("\n🗜   Building ZIP archive...");
  const zip = new AdmZip();

  // Source files
  let packed = 0;
  let totalSize = 0;

for (const { disk, zip: zipPath } of entries) {
  try {
    const stat = fs.statSync(disk);

    totalSize += stat.size;

    if (stat.size > 50 * 1024 * 1024) {
      console.log(
        `⚠️ Large file: ${disk} (${(stat.size / 1024 / 1024).toFixed(1)} MB)`
      );
    }

    zip.addFile(zipPath, fs.readFileSync(disk));
    packed++;
  } catch {}
}

console.log(
  `Total source size: ${(totalSize / 1024 / 1024).toFixed(1)} MB`
);

  // Generated / replaced files
  const generated: Array<[string, string]> = [
    // Root
    [`${ZIP_ROOT}/README.md`,               README],
    [`${ZIP_ROOT}/.gitignore`,              GITIGNORE],
    [`${ZIP_ROOT}/.env.example`,            ENV_EXAMPLE],
    [`${ZIP_ROOT}/CONTRIBUTING.md`,         CONTRIBUTING],

    // VS Code
    [`${ZIP_ROOT}/.vscode/extensions.json`, VSCODE_EXTENSIONS],
    [`${ZIP_ROOT}/.vscode/settings.json`,   VSCODE_SETTINGS],
    [`${ZIP_ROOT}/.vscode/launch.json`,     VSCODE_LAUNCH],
    [`${ZIP_ROOT}/.vscode/tasks.json`,      VSCODE_TASKS],

    // Docs
    [`${ZIP_ROOT}/docs/local-setup.md`,     DOC_LOCAL_SETUP],
    [`${ZIP_ROOT}/docs/deployment.md`,      DOC_DEPLOYMENT],
    [`${ZIP_ROOT}/docs/architecture.md`,    DOC_ARCHITECTURE],
    [`${ZIP_ROOT}/docs/api-reference.md`,   DOC_API_REFERENCE],
  ];

  for (const [zipPath, content] of generated) {
    zip.addFile(zipPath, Buffer.from(content, "utf8"));
  }

  console.log(`   ✓ Packed ${packed} source files`);
  console.log(`   ✓ Added ${generated.length} generated files (README, docs, .vscode, .env.example)`);

  // ── Write ZIP ──────────────────────────────────────────────────────────────
  if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true });
  zip.writeZip(ZIP_PATH);

  const mb = (fs.statSync(ZIP_PATH).size / 1024 / 1024).toFixed(1);

  console.log("\n" + "═".repeat(52));
  console.log(`✅  ZIP ready: attached_assets/tgm_monorepo.zip  (${mb} MB)`);
  console.log("═".repeat(52));
  console.log("\n  What's inside:");
  console.log("    tgm-management-system/");
  console.log("    ├── artifacts/  (api-server, admin-dashboard, mobile-app)");
  console.log("    ├── lib/        (db, api-spec, api-client-react, api-zod)");
  console.log("    ├── scripts/    (seed + utilities)");
  console.log("    ├── docs/       (local-setup, deployment, api-reference, architecture)");
  console.log("    ├── .vscode/    (extensions, settings, launch, tasks)");
  console.log("    ├── README.md");
  console.log("    ├── .env.example");
  console.log("    ├── CONTRIBUTING.md");
  console.log("    └── pnpm-lock.yaml");
  console.log("\n  To get started:");
  console.log("    unzip tgm_monorepo.zip && cd tgm-management-system");
  console.log("    pnpm install");
  console.log("    cp .env.example .env  # fill in Supabase + Cloudinary credentials");
  console.log("    pnpm --filter @workspace/db run push");
  console.log("    pnpm --filter @workspace/scripts run seed");
  console.log("\n  Then open in VS Code → Ctrl+Shift+B → \"Start All Services\"\n");
}

main().catch((e) => {
  console.error("\n❌  Failed:", e.message ?? e);
  process.exit(1);
});
