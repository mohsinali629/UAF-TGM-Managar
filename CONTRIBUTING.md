# Contributing Guide

## Prerequisites

- Node.js 20+ (LTS)
- pnpm 9+
- PostgreSQL 15+ or a Supabase project

## Getting started

```bash
git clone <repo-url>
cd tgm-management-system
pnpm install
cp .env.example .env
# fill in .env, then:
pnpm --filter @workspace/db run push
pnpm --filter @workspace/scripts run seed
```

## Development workflow

1. **API changes** — edit `artifacts/api-server/src/routes/`
2. **OpenAPI spec changes** — edit `lib/api-spec/openapi.yaml`, then run codegen:
   ```bash
   pnpm --filter @workspace/api-spec run codegen
   ```
3. **Schema changes** — edit `lib/db/src/schema/`, then push:
   ```bash
   pnpm --filter @workspace/db run push
   ```
4. **Admin dashboard changes** — edit `artifacts/admin-dashboard/src/`
5. **Mobile app changes** — edit `artifacts/mobile-app/app/`

## Type checking

```bash
pnpm run typecheck           # full check across all packages
pnpm run typecheck:libs      # build composite libs only
```

## Code style

- TypeScript strict mode everywhere
- ESLint + Prettier (run on save with VS Code)
- No `console.log` in server code — use `req.log` or the `logger` singleton
- All colors/tokens in mobile app come from `useColors()` — never hardcode hex values

## Architecture decisions

See [docs/architecture.md](docs/architecture.md).
