# Eneba Marketplace Clone (Intern Assignment 2027)

A full-stack digital game keys & gift cards marketplace modeled after **eneba.com**, built with **React (TypeScript)**, **Go (REST API)**, and **PostgreSQL (`pg_trgm`)**.

## Live Demo

- **Storefront (Vercel):** https://eneba-marketplace-pi.vercel.app/
- **Backend API (Render):** https://eneba-marketplace-api-utx6.onrender.com/health
- **AI Chat History:** [docs/AI_CHAT_HISTORY.md](./docs/AI_CHAT_HISTORY.md)

---

## Architecture Overview

```text
React + TypeScript SPA (Vite / Vercel)
        │  HTTPS REST JSON
        ▼
Go REST API (chi / pgx/v5 / Render)
  ├── internal/homepage  → Independent BlockResolver service per homepage block
  ├── internal/catalog   → Dynamic filters, sorting, pg_trgm typo-tolerant search, multi-seller offers
  ├── internal/auth      → bcrypt password hashing + HS256 JWT auth middleware
  └── internal/checkout  → Atomic FOR UPDATE SKIP LOCKED key allocation + simulated payment
        │
        ▼
PostgreSQL 16+ with pg_trgm (Neon / Docker Compose)
```

---

## Implemented Features

1. **Dynamic Homepage (`/`):**
   - Assembled from configurable `homepage_blocks` rows in PostgreSQL.
   - Each block type (`hero_banner`, `best_sellers`, `deals`, `platform_spotlight`) is resolved by its own backend service in `backend/internal/homepage/resolvers.go` — nothing is hardcoded on the frontend.
2. **Store Catalog (`/store`):**
   - Browse all seeded marketplace products with multi-select filters (`platform`, `region`, `genre`), price range (`min_price`, `max_price`), stock filter, sorting (`popular`, `price_asc`, `price_desc`, `discount_desc`, `newest`), pagination, and URL query-param synchronization.
3. **Smart First-Letter Prefix & Typo-Tolerant Search (`/api/search` & Header `SearchBar`):**
   - Available from every page via the sticky header with debounced live autocomplete starting from the **very first character** (`1+` chars), highlighting matched prefix letters and supporting full keyboard navigation (`ArrowDown`, `ArrowUp`, `Enter`, `Escape`).
   - Prioritizes exact title-start and word-start prefixes before substring matches, combined with PostgreSQL `pg_trgm` GIN index (`word_similarity` + `similarity`) to handle typos (`cybrepnk` → `Cyberpunk 2077`, `eldring` → `Elden Ring`, `witchr` → `The Witcher 3`) and partial names.
4. **Product Page & Multi-Seller Offers (`/product/:slug`):**
   - Full product details (platform, region, DRM, genre, release year) plus all competing seller offers sorted by availability and lowest price, showing seller verification, rating, review count, edition, and real key stock count.
5. **Authentication (`/login`, `/register`):**
   - Account registration and login with `bcrypt` + HS256 JWT.
   - Guests can browse, search, and build a cart; `/checkout`, `/orders`, and `/orders/:id` require authentication and redirect smoothly back after sign-in.
6. **Checkout & Digital Key Delivery (`/checkout`, `/orders/:id`, `/orders`):**
   - Simulated test payment methods (`card`, `wallet`, `paypal_test`) with no real money.
   - Server recalculates prices from DB and allocates unique keys from `digital_keys` inside a PostgreSQL transaction using `SELECT ... FOR UPDATE SKIP LOCKED`, preventing double-allocation under concurrency.
   - Immediate digital key reveal with copy-to-clipboard and persistent order history snapshots.
7. **Eneba Styling:**
   - Consistent `eneba.com` palette (`#4618AC`, `#1F0A4E`, `#2A125C`, `#130833`, `#FAD318`, `#00E5B0`), typography, vertical cover cards, discount pills, and seller offer comparison layout across every screen.

---

## Scope Decisions & Justified Shortcuts

- **Simulated Payment (`card` / `wallet` / `paypal_test`) instead of external Stripe redirect:** Explicitly permitted by the spec (*"Payment can be simulated or use a payment provider's test mode"*), keeping the focus on transactional key locking, price integrity, and instant key reveal.
- **Single currency (`EUR` stored as integer `price_cents`):** Prevents floating-point rounding bugs and keeps price filtering/checkout calculations straightforward.
- **Pre-seeded catalog & key pool (`backend/internal/db/seed.go`):** Ships 24 realistic products across Steam, PlayStation, Xbox, Nintendo, PC, and Gift Cards, 5 verified sellers, competing offers, and 8 unique digital keys per offer instead of an admin CMS, prioritizing depth in the core buyer journey.
- **Custom HS256 JWT (`backend/internal/auth/jwt.go`):** Implemented cleanly using Go stdlib `crypto/hmac` + `crypto/sha256` so authentication logic is compact, transparent, and easy to explain.

---

## Local Development

### Prerequisites
- Go `1.23+`
- Node.js `20+`
- PostgreSQL 16+ (either local via `docker compose up -d` or a Neon `DATABASE_URL`)

### 1. Database & Backend
```bash
# Optional: start local PostgreSQL
docker compose up -d

cd backend
cp .env.example .env   # Edit DATABASE_URL if using Neon
go run ./cmd/api
```
On startup, the backend automatically applies embedded SQL migrations (`001_init.sql`) and seeds the database idempotently when `SEED_ON_START=true`.

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`. Vite proxies `/api` and `/health` requests to `http://localhost:8080`.

---

## Running Tests

```bash
# Backend unit & handler tests
cd backend && go test -v ./...

# Frontend lint, tests, and production build
cd frontend && npm run lint && npm run test && npm run build
```

---

## Free-Tier Deployment Guide

1. **PostgreSQL (Neon):** Create a free Neon project (`aws-eu-central-1`) and copy the `DATABASE_URL` (`sslmode=require`).
2. **Backend (Render):** Deploy `backend/` using `render.yaml` / `backend/Dockerfile` as a Free Web Service. Set `DATABASE_URL`, `JWT_SECRET`, `SEED_ON_START=true`, and `CORS_ORIGIN=https://<your-vercel-app>.vercel.app`.
3. **Frontend (Vercel):** Import the repo into Vercel with Root Directory `frontend/`, set `VITE_API_URL=https://<your-render-api>.onrender.com`, and deploy (`frontend/vercel.json` handles SPA routing).
