<div align="center">

<img src="apps/web/public/brand/logo.svg" alt="MIXBOX logo" height="72" />

# MIXBOX

**Mix your night.** A full-stack e-commerce store for party boxes: tell it what kind of night you're planning and how many people are coming, and it builds a complete box of drinks, snacks, games and party essentials, priced with a bundle discount.

![React](https://img.shields.io/badge/React_19-20232A?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![NestJS](https://img.shields.io/badge/NestJS-E0234E?logo=nestjs&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_v4-06B6D4?logo=tailwindcss&logoColor=white)
![Nx](https://img.shields.io/badge/Nx_monorepo-143055?logo=nx&logoColor=white)
![CI](https://github.com/nadavnavaro-collab/Mix-Box/actions/workflows/ci.yml/badge.svg)

</div>

> Demo project. The store UI is in Hebrew (RTL). Checkout, payment and delivery are simulated: no real payments or sales.

## Screenshots

<img src="docs/screenshots/home.jpg" alt="Home page" />

| Build Your Box: pick the night and the group size | The generated box with live bundle pricing |
| --- | --- |
| <img src="docs/screenshots/build-your-box.png" alt="Build Your Box questionnaire" /> | <img src="docs/screenshots/box.png" alt="Generated beer pong box for 12 with a 15% discount" /> |

| Shop with search, categories and sizes | Cart with the box discount |
| --- | --- |
| <img src="docs/screenshots/shop.png" alt="Shop page" /> | <img src="docs/screenshots/cart.png" alt="Cart" /> |

<p align="center"><img src="docs/screenshots/mobile.jpg" alt="Mobile home page" width="280" /></p>

## Features

**Three ways to get a box**

- **Ready-made boxes sized to your group.** There are no S / M / L sizes. Each box is a recipe with quantity rules (per person, per group of N, or fixed), and its contents are recalculated live as you change the number of guests.
- **Build Your Box questionnaire.** Answer two questions (event type and group size) and a rule-based recommendation engine picks the box, sizes it and explains why.
- **AI box search.** Describe your night in free text ("beer pong for 12 on Thursday") and Google Gemini turns it into a structured intent that the same engine uses to build the box. Personal details are stripped before the text is sent, and usage is rate-limited per day and per minute.
- **Build from scratch** in the shared box editor: add, remove and swap products, change sizes and quantities, and see the price update instantly.

**Smart pricing and inventory**

- **Tiered bundle discount** (10% / 12% / 15%) on full boxes, with a price floor so that a bigger box never costs less than a smaller one.
- **Packaging engine** that turns required amounts into whole packages and picks the cheapest mix of sizes in stock.
- **Out-of-stock substitution:** when an item runs short, the box takes what is left and fills the rest with the cheapest similar product, shows a notice and offers one-click alternatives.
- **Per-variant stock** that is checked on every cart change and deducted atomically at order time, so stock never goes negative and two customers can't both buy the last unit.
- **Free-delivery threshold** and pickup or home delivery chosen at checkout.

**Store essentials**

- Product catalog with search, filters and pagination
- Guest cart that merges into the account cart on sign-in
- Sign-up and login with Supabase Auth: HTTP-only refresh cookie, role-based guards, same-origin checks and rate limiting
- Checkout with idempotent order placement and order history
- 18+ age gate enforced on the server (catalog, boxes, cart and checkout), not only in the UI

## Tech stack

| Layer    | Technologies                                                                  |
| -------- | ----------------------------------------------------------------------------- |
| Frontend | React 19, Vite, Tailwind CSS v4, TanStack Query, Redux Toolkit, React Router  |
| Backend  | NestJS 11, TypeORM, PostgreSQL 16, class-validator, Helmet, Throttler         |
| Auth     | Supabase Auth, JWT verification with `jose`                                   |
| AI       | Google Gemini (`@google/genai`)                                               |
| Shared   | Typed API contracts and pricing logic shared by both apps (`libs/`)           |
| Quality  | Jest, Vitest, Testing Library, Supertest, ESLint, Prettier, GitHub Actions CI |
| Tooling  | Nx monorepo, Docker Compose                                                   |

## Architecture

```
apps/web         React app: one folder per feature (catalog, cart, box-editor, checkout...)
apps/api         NestJS API: one module per domain (boxes, cart, orders, auth, box-search...)
libs/contracts   request and response types shared by the web app and the API
libs/pricing     discount and delivery rules, the same code on both sides
```

Prices, discounts and stock are always recalculated and validated on the server. The web app displays them, and never decides them.

## Testing

Around 200 test files: unit tests for the pricing and box engines, React component tests, and integration tests that run the API against a real PostgreSQL database. CI runs lint, typecheck, tests and build on every push and pull request.

```bash
npx nx run-many -t lint typecheck test   # everything, both apps
npx nx test api                          # API tests (Jest)
npx nx test web                          # web tests (Vitest)
```

## Getting started

### Prerequisites

- **Node.js**: the version in [`.nvmrc`](.nvmrc) (`nvm use` if you use nvm)
- **Docker** with Docker Compose (for PostgreSQL)
- A free [Supabase](https://supabase.com) project for auth, and optionally a [Google AI Studio](https://aistudio.google.com) key for the AI search

### Setup

```bash
npm ci                       # install exact dependency versions
cp .env.example .env         # then fill in your own values
docker compose up -d         # start PostgreSQL 16
npx nx run api:migration-run
npx nx run api:seed          # load the catalog and boxes
```

`.env` is git-ignored. `.env.example` lists and explains every variable.

### Run

In two terminals:

```bash
npx nx serve api             # API on http://localhost:3000/api
npx nx serve web             # web app on http://localhost:4200
```

The web dev server forwards `/api` to the API, so both run on one origin.
Health check: `GET http://localhost:3000/api/health` returns `200 {"status":"ok","database":"up"}`.

### Database commands

| Command                                                | What it does                                                 |
| ------------------------------------------------------ | ------------------------------------------------------------ |
| `docker compose up -d` / `docker compose down`         | Start / stop PostgreSQL (data is kept in a named volume)     |
| `npx nx run api:migration-run`                         | Apply pending migrations                                     |
| `npx nx run api:migration-revert`                      | Revert the last migration                                    |
| `npx nx run api:migration-generate --name=AddProducts` | Generate a migration from entity changes                     |
| `npx nx run api:seed`                                  | Load the catalog (categories, products, sizes, images, boxes) |

The schema changes only through committed migrations (`synchronize` is off).

## License

[MIT](LICENSE)
