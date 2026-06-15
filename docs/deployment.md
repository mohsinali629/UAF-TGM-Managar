# Deployment Guide

Deploy the three services independently to cloud platforms.

---

## API Server

### Option A: Railway (recommended — free tier available)

1. [railway.app](https://railway.app) → New project → Deploy from GitHub
2. Select `artifacts/api-server`
3. Add environment variables (copy from your `.env`):
   - `DATABASE_URL`
   - `SESSION_SECRET`
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_UPLOAD_PRESET`
4. Set the start command:
   ```
   node dist/index.mjs
   ```
5. Build command:
   ```
   pnpm install && pnpm --filter @workspace/api-server run build
   ```

Railway auto-assigns a domain like `https://your-api.railway.app`.

### Option B: Render

1. [render.com](https://render.com) → New Web Service
2. Root directory: `artifacts/api-server`
3. Build command: `pnpm install && pnpm run build`
4. Start command: `node dist/index.mjs`
5. Add same environment variables as above

### Option C: Fly.io

```bash
cd artifacts/api-server
fly launch
fly secrets set DATABASE_URL="..." SESSION_SECRET="..." # etc.
fly deploy
```

---

## Admin Dashboard

### Option A: Vercel (recommended)

```bash
cd artifacts/admin-dashboard
npx vercel
```

Or connect via GitHub at [vercel.com](https://vercel.com):
- Root directory: `artifacts/admin-dashboard`
- Build command: `pnpm --filter @workspace/admin-dashboard run build`
- Output directory: `dist`
- No environment variables needed (talks to API via relative URLs — configure `VITE_API_URL` if hosting separately)

### Option B: Netlify

```bash
cd artifacts/admin-dashboard
npx netlify deploy --build
```

- Base directory: `artifacts/admin-dashboard`
- Build command: `pnpm run build`
- Publish directory: `dist`

### API URL configuration

If the admin dashboard and API are on different domains, set in your build environment:
```
VITE_API_URL=https://your-api.railway.app
```

---

## Mobile App

### Build with Expo Application Services (EAS)

```bash
npm install -g eas-cli
eas login
cd artifacts/mobile-app
eas build:configure
```

Set production API domain in `.env` or `eas.json`:
```json
{
  "build": {
    "production": {
      "env": {
        "EXPO_PUBLIC_DOMAIN": "your-api.railway.app"
      }
    }
  }
}
```

#### Android APK / AAB
```bash
eas build --platform android --profile preview   # APK (testing)
eas build --platform android --profile production  # AAB (Play Store)
```

#### iOS IPA
```bash
eas build --platform ios --profile production
```
Requires Apple Developer account ($99/year) and Xcode on macOS.

#### Submit to stores
```bash
eas submit --platform android
eas submit --platform ios
```

---

## Database migrations (production)

After schema changes, push to production:
```bash
DATABASE_URL=<production-url> pnpm --filter @workspace/db run push
```

Or use Drizzle migrations (safer for production):
```bash
pnpm --filter @workspace/db run generate   # generate migration files
DATABASE_URL=<production-url> pnpm --filter @workspace/db run migrate
```

---

## Recommended setup summary

| Service | Platform | Free tier |
|---|---|---|
| API Server | Railway or Render | ✅ Yes |
| Admin Dashboard | Vercel or Netlify | ✅ Yes |
| Database | Supabase | ✅ Yes (500 MB) |
| Photo Storage | Cloudinary | ✅ Yes (25 GB) |
| Mobile App | EAS Build | ✅ 30 builds/month |
