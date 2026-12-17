# MIXBOX

An online party-box store (Hebrew, RTL): a React web app and a NestJS API on PostgreSQL, in an Nx monorepo.

## Prerequisites

- **Node.js 26** — the version in [`.nvmrc`](.nvmrc) (`nvm use` if you use nvm)
- **Docker** with Docker Compose (for PostgreSQL)

## Setup

```bash
npm ci                     # install exact dependency versions
cp .env.example .env       # then set your own password in .env
docker compose up -d       # start PostgreSQL 16
npx nx run api:migration-run
npx nx run api:seed       # load the catalog
```

`.env` is git-ignored and never committed. `.env.example` lists every variable.

## Run

In two terminals:

```bash
npx nx serve api           # API on http://localhost:3000/api
npx nx serve web           # web app on http://localhost:4200
```

Open http://localhost:4200 — the page shows **MIXBOX** and "מחובר לשרת ולמסד הנתונים" when the whole chain works. The web dev server forwards `/api` to the API, so both run on one origin.

Health check: `GET http://localhost:3000/api/health` → `200 {"status":"ok","database":"up"}`, or `503` when PostgreSQL is down.

## Database

| Command                                                | What it does                                                           |
| ------------------------------------------------------ | ---------------------------------------------------------------------- |
| `docker compose up -d` / `docker compose down`         | Start / stop PostgreSQL (data is kept in a named volume)               |
| `docker compose ps`                                    | Check that PostgreSQL is `healthy`                                     |
| `npx nx run api:migration-run`                         | Apply pending migrations                                               |
| `npx nx run api:migration-revert`                      | Revert the last migration                                              |
| `npx nx run api:migration-generate --name=AddProducts` | Generate a migration from entity changes                               |
| `npx nx run api:migration-create --name=SeedSomething` | Create an empty migration                                              |
| `npx nx run api:seed`                                  | Load the catalog (categories, products, sizes, images); safe to re-run |

The schema changes only through committed migrations — `synchronize` is off.

## Checks

```bash
npx nx run-many -t lint typecheck test   # everything, both apps
npx nx test api                          # API tests (Jest)
npx nx test web                          # web tests (Vitest)
npm run format                           # Prettier
```

CI runs `nx affected -t lint typecheck test build` on every pull request and on pushes to `develop` and `main`.

## Project layout

```
apps/api      NestJS API (config, database, health)
apps/web      React 19 web app (Vite, Tailwind v4, TanStack Query, Redux Toolkit)
libs/         shared code used by both apps
```

## Workflow

Branch from `develop`, open pull requests into `develop`; `main` only takes release PRs.
