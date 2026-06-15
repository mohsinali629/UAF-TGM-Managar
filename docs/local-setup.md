# Local Development Setup

This guide walks you through setting up the full TGM Management System on your local machine.

---

## Prerequisites

| Tool     | Min version | Install                               |
| -------- | ----------- | ------------------------------------- |
| Node.js  | 20 LTS      | https://nodejs.org                    |
| pnpm     | 9.x         | `npm install -g pnpm`                 |
| Git      | any         | https://git-scm.com                   |
| Expo CLI | 54.x        | `npm install -g @expo/cli` (optional) |

---

## Step 1 — Install dependencies

```bash
pnpm install
```

This installs all packages across all workspace packages in one command.

---

## Step 2 — Set up external services

### 2a. Supabase (database)

1. Go to [supabase.com](https://supabase.com) → **New project**
2. Note your project password
3. **Project Settings → Database → Connection string → URI**
4. Copy the **Transaction** pooler URL (port 6543) — use this as `DATABASE_URL`
   ```
   postgresql://postgres.[ref]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres
   ```
   > If using direct connection (local/dev machine), use port 5432 instead.

### 2b. Cloudinary (photo uploads)

1. Go to [cloudinary.com](https://cloudinary.com) → Sign up (free tier is sufficient)
2. Dashboard → copy **Cloud Name**, **API Key**, **API Secret**
3. **Settings → Upload → Upload presets → Add upload preset**
   - Signing mode: **Unsigned**
   - Note the preset name

### 2c. Generate SESSION_SECRET

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## Step 3 — Configure environment

```bash
cp .env.example .env
```

Open `.env` and fill in every value:

```env
DATABASE_URL=postgresql://...     # from Supabase (Step 2a)
SESSION_SECRET=...                # generated in Step 2c
CLOUDINARY_CLOUD_NAME=...
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...
CLOUDINARY_UPLOAD_PRESET=...
EXPO_PUBLIC_DOMAIN=localhost:8080
```

---

## Step 4 — Push database schema

```bash
pnpm --filter @workspace/db run push
```

This creates all tables in your Supabase database.

---

## Step 5 — Seed sample data

```bash
pnpm --filter @workspace/scripts run seed
```

Creates:

- 1 admin account (`admin@tgm.edu` / `Admin@123`)
- 3 professors with TGMs and students
- Sample attendance sessions, tasks, fines, notifications

---

## Step 6 — Start the services

Use the VS Code **Task Runner** (Ctrl+Shift+B → "Start All Services") or open three terminals:

### Terminal 1 — API Server (port 8080)

```bash
PORT=8080 pnpm --filter @workspace/api-server run dev
```

### Terminal 2 — Admin Dashboard (port 5173)

```bash
PORT=5173 pnpm --filter @workspace/admin-dashboard run dev
```

### Terminal 3 — Mobile App (Expo)

```bash
EXPO_PUBLIC_DOMAIN=localhost:8080 pnpm --filter @workspace/mobile-app run dev
```

Then:

- Press **`w`** — web browser preview
- Press **`a`** — Android emulator (requires Android Studio)
- Press **`i`** — iOS simulator (requires Xcode on macOS)
- Scan QR code with **Expo Go** on your phone

> **Testing on a physical phone?**  
> Replace `localhost:8080` in `EXPO_PUBLIC_DOMAIN` with your machine's LAN IP:
>
> ```bash
> ipconfig getifaddr en0       # macOS
> ip route get 1 | awk '{print $7}'  # Linux
> ipconfig | findstr IPv4     # Windows
> ```

---

## Codegen (after OpenAPI spec changes)

If you modify `lib/api-spec/openapi.yaml`:

```bash
pnpm --filter @workspace/api-spec run codegen
```

This regenerates:

- `lib/api-client-react/src/generated/api.ts` — TanStack Query hooks
- `lib/api-zod/src/generated/api.ts` — Zod validation schemas

---

## Type checking

```bash
pnpm run typecheck          # check everything
pnpm run typecheck:libs     # build composite libs (faster)
```

---

## Default credentials

| Role      | Email                       | Password  | Notes                        |
| --------- | --------------------------- | --------- | ---------------------------- |
| Admin     | admin@tgm.edu               | Admin@123 | Full access                  |
| Professor | ahmad.zaidi@university.edu  | Prof@123  | Forced change on first login |
| Professor | siti.rahimah@university.edu | Prof@123  | Forced change on first login |
| Professor | lee.kahmeng@university.edu  | Prof@123  | Forced change on first login |

---

## Troubleshooting

**`pnpm install` fails**
→ Check Node.js ≥ 20 (`node --version`) and pnpm ≥ 9 (`pnpm --version`).

**`pnpm --filter @workspace/db run push` fails**
→ Check your `DATABASE_URL` is correct and the Supabase project is active.  
→ Try connecting directly: `psql "$DATABASE_URL" -c "\\l"`

**Mobile app can't reach the API on a physical device**
→ Use your LAN IP in `EXPO_PUBLIC_DOMAIN`, not `localhost`.

**Photo upload fails**
→ Verify all 4 Cloudinary variables are set and the upload preset exists and is **Unsigned**.

**Port already in use**
→ Change the PORT value (e.g. `PORT=3001`) and update `EXPO_PUBLIC_DOMAIN` accordingly.
