# Eneba Marketplace Clone — Design Spec & Master Plan

**Date:** 2026-12-02  
**Assignment:** Eneba Intern Assignment 2027  
**Tech Stack:** React (TypeScript, Vite, Tailwind CSS) + Go (REST API, `chi`, `pgx/v5`) + PostgreSQL (`pg_trgm`)  
**Target Deployment:** Vercel (Frontend) + Render (Go API) + Neon (PostgreSQL Free Tier)

---

## 1. Assignment Requirements & Scope Justification

### Core Principles
- **Quality over breadth:** *"A few features done extensively beat many fitting minimal requirements."*
- **Explainable code:** Clean, modular Go packages and typed React components without framework magic.
- **No hardcoded homepage content:** Every homepage block is fetched from backend services backed by PostgreSQL.
- **Eneba visual fidelity:** Matching `eneba.com` design language across every screen (deep purple palette, yellow CTAs, compact game cards with platform/region badges, pricing & discount callouts).
- **Mandatory Deliverables:**
  1. GitHub repository link(s).
  2. Public live URL on free-tier hosting.
  3. Full AI conversation history exported in `docs/AI_CHAT_HISTORY.md`.

### Intentional Scope Boundaries (Justified Shortcuts)
- **Simulated payment:** Test payment form (card / wallet simulation) generating a deterministic `payment_ref` with zero real money, fulfilling *"Payment can be simulated or use a payment provider's test mode."*
- **Single display currency (`EUR`):** Integer cents (`price_cents`) stored in DB so arithmetic is exact; multi-currency FX rates omitted to keep pricing and checkout logic crystal-clear.
- **Pre-seeded catalog & key pool:** Rich realistic catalog (20–30 products, 5 sellers, multiple offers per product, pre-populated `digital_keys` pool) instead of a seller admin CMS, prioritizing buyer flow depth (fuzzy search, offer comparison, atomic key delivery).

---

## 2. System Architecture

```text
[React + TS SPA (Vercel)]
        │  HTTPS / JSON (REST)
        ▼
[Go REST API (Render)]  ── chi router, CORS, JWT middleware
   ├── internal/homepage   (modular block resolvers per block_type)
   ├── internal/catalog    (filters, sorting, pg_trgm fuzzy search, offers)
   ├── internal/auth       (register, login, bcrypt, HS256 JWT)
   └── internal/checkout   (cart validation, simulated payment, FOR UPDATE key lock)
        │  pgx/v5 pool
        ▼
[PostgreSQL + pg_trgm (Neon)]
```

---

## 3. PostgreSQL Data Model

Extension required: `CREATE EXTENSION IF NOT EXISTS pg_trgm;`

1. **`users`**
   - `id` (`UUID` PK)
   - `email` (`TEXT` UNIQUE NOT NULL)
   - `name` (`TEXT` NOT NULL)
   - `password_hash` (`TEXT` NOT NULL)
   - `created_at` (`TIMESTAMPTZ` NOT NULL DEFAULT now())

2. **`products`**
   - `id` (`UUID` PK)
   - `slug` (`TEXT` UNIQUE NOT NULL)
   - `title` (`TEXT` NOT NULL) — indexed with `GIN (title gin_trgm_ops)`
   - `description` (`TEXT` NOT NULL)
   - `platform` (`TEXT` NOT NULL) — e.g. `Steam`, `PlayStation`, `Xbox`, `Nintendo`, `PC`
   - `region` (`TEXT` NOT NULL) — e.g. `GLOBAL`, `EUROPE`, `US`
   - `drm` (`TEXT` NOT NULL) — e.g. `Steam Key`, `PSN Key`, `Xbox Live`, `Nintendo eShop`
   - `genre` (`TEXT` NOT NULL) — e.g. `Action`, `RPG`, `Sports`, `Indie`, `Gift Card`
   - `cover_url` (`TEXT` NOT NULL)
   - `release_year` (`INT` NOT NULL)
   - `sales_count` (`INT` NOT NULL DEFAULT 0)
   - `created_at` (`TIMESTAMPTZ` NOT NULL DEFAULT now())

3. **`sellers`**
   - `id` (`UUID` PK)
   - `name` (`TEXT` NOT NULL)
   - `slug` (`TEXT` UNIQUE NOT NULL)
   - `rating` (`NUMERIC(3,2)` NOT NULL) — e.g. `4.95`
   - `reviews_count` (`INT` NOT NULL)
   - `verified` (`BOOLEAN` NOT NULL DEFAULT true)

4. **`offers`**
   - `id` (`UUID` PK)
   - `product_id` (`UUID` FK -> `products.id` ON DELETE CASCADE)
   - `seller_id` (`UUID` FK -> `sellers.id` ON DELETE CASCADE)
   - `price_cents` (`INT` NOT NULL)
   - `original_price_cents` (`INT` NOT NULL)
   - `currency` (`TEXT` NOT NULL DEFAULT 'EUR')
   - `edition` (`TEXT` NOT NULL DEFAULT 'Standard')
   - `is_active` (`BOOLEAN` NOT NULL DEFAULT true)
   - `created_at` (`TIMESTAMPTZ` NOT NULL DEFAULT now())

5. **`digital_keys`**
   - `id` (`UUID` PK)
   - `offer_id` (`UUID` FK -> `offers.id` ON DELETE CASCADE)
   - `key_code` (`TEXT` UNIQUE NOT NULL)
   - `status` (`TEXT` NOT NULL CHECK (status IN ('available', 'sold')))
   - `order_item_id` (`UUID` NULL)
   - `sold_at` (`TIMESTAMPTZ` NULL)
   - `created_at` (`TIMESTAMPTZ` NOT NULL DEFAULT now())
   - Stock count for an offer is computed from `status = 'available'`.

6. **`homepage_blocks`**
   - `id` (`UUID` PK)
   - `block_key` (`TEXT` UNIQUE NOT NULL)
   - `block_type` (`TEXT` NOT NULL) — `hero_banner`, `best_sellers`, `deals`, `platform_spotlight`
   - `title` (`TEXT` NOT NULL)
   - `subtitle` (`TEXT` NOT NULL DEFAULT '')
   - `sort_order` (`INT` NOT NULL)
   - `config_json` (`JSONB` NOT NULL DEFAULT '{}'::jsonb)
   - `is_active` (`BOOLEAN` NOT NULL DEFAULT true)

7. **`orders`**
   - `id` (`UUID` PK)
   - `user_id` (`UUID` FK -> `users.id` ON DELETE RESTRICT)
   - `status` (`TEXT` NOT NULL CHECK (status IN ('paid', 'failed')))
   - `total_cents` (`INT` NOT NULL)
   - `currency` (`TEXT` NOT NULL DEFAULT 'EUR')
   - `payment_method` (`TEXT` NOT NULL)
   - `payment_ref` (`TEXT` NOT NULL)
   - `created_at` (`TIMESTAMPTZ` NOT NULL DEFAULT now())

8. **`order_items`**
   - `id` (`UUID` PK)
   - `order_id` (`UUID` FK -> `orders.id` ON DELETE CASCADE)
   - `offer_id` (`UUID` FK -> `offers.id` ON DELETE RESTRICT)
   - `product_id` (`UUID` NOT NULL)
   - `seller_id` (`UUID` NOT NULL)
   - `quantity` (`INT` NOT NULL)
   - `unit_price_cents` (`INT` NOT NULL)
   - `product_title_snapshot` (`TEXT` NOT NULL)
   - `platform_snapshot` (`TEXT` NOT NULL)
   - `region_snapshot` (`TEXT` NOT NULL)
   - `seller_name_snapshot` (`TEXT` NOT NULL)

---

## 4. REST API Contract

- `GET /health` — DB connectivity check (`200 OK`).
- `GET /api/homepage` — Executes each active `homepage_blocks` row through its dedicated backend service resolver and returns ordered typed block payloads (`hero_banner`, `best_sellers`, `deals`, `platform_spotlight`).
- `GET /api/products` — Catalog listing with query params:
  - `q` (optional fuzzy search), `platform`, `region`, `genre`, `min_price`, `max_price`, `in_stock`, `sort` (`popular`, `price_asc`, `price_desc`, `discount_desc`, `newest`), `page`, `limit`.
- `GET /api/products/filters` — Dynamic filter facets (available platforms, regions, genres, min/max price bounds) computed from DB.
- `GET /api/search?q=...&limit=8` — Global header autocomplete endpoint using `pg_trgm` (`word_similarity` + `similarity` + `ILIKE`) to tolerate typos and partial names.
- `GET /api/products/{slug}` — Single product metadata + all active seller offers (sorted by lowest price, including seller rating, reviews count, discount %, and available key count).
- `POST /api/auth/register` — Creates user (`bcrypt`), returns `{ token, user }`.
- `POST /api/auth/login` — Verifies credentials, returns `{ token, user }`.
- `GET /api/auth/me` *(Protected)* — Returns current user profile.
- `POST /api/checkout` *(Protected)* — Request: `{ items: [{ offer_id, quantity }], payment_method }`. Runs atomic PostgreSQL transaction: validates offers, locks available `digital_keys` via `SELECT ... FOR UPDATE SKIP LOCKED`, marks keys `sold`, creates `orders` + `order_items`, increments `products.sales_count`, returns full order with revealed `keys[]`. Returns `409 Conflict` if stock is insufficient.
- `GET /api/orders` *(Protected)* — Authenticated user's order history with item snapshots and purchased keys.
- `GET /api/orders/{id}` *(Protected)* — Single order detail (strictly scoped to `user_id = currentUser.ID`).

---

## 5. Eneba Visual Design Reference (`eneba.com`)

Applied consistently across every route:
- **Color Tokens:**
  - App background: `#1F0A4E` / `#130833`
  - Surface / Header / Cards: `#2A125C`, `#361775`, `#4618AC`
  - Primary CTA (Yellow): `#FAD318` (hover `#FFE047`, text `#130833`)
  - Discount / Cashback Accent: `#00E5B0` / `#23C29F`
  - Text primary: `#FFFFFF`, secondary: `#B9A6E2`
  - Borders: `rgba(255, 255, 255, 0.12)`
- **Key Components:**
  - Sticky header with Eneba-style brand mark, global search input with live typo-tolerant dropdown, `Store` link, Cart button with live badge, Auth / User menu.
  - Vertical product cards: tall cover image, platform/DRM strip, title, region tag (`GLOBAL` / `EUROPE` / `US`), `"From €XX.XX"`, strikethrough original price + discount pill.
  - Multi-seller offer rows on product page: seller avatar/badge, rating star + review count, edition/delivery tag (`Instant delivery`), price, and yellow `Add to cart` / `Buy now` CTA.

---

## 6. Five-Part Execution Roadmap

### Part 1: Foundation, PostgreSQL Schema & Seeder
- Initialize monorepo structure (`backend/`, `frontend/`, `docs/`) and `.gitignore`.
- Set up Go toolchain locally and connect Neon PostgreSQL (plus `docker-compose.yml` for local reproducibility).
- Write SQL migrations for all 8 tables + `pg_trgm` GIN index.
- Build idempotent Go seeder (~24 games/gift cards, 5 sellers, multiple offers per product, 5–15 unique digital keys per offer, 4+ `homepage_blocks`).
- Implement `cmd/api/main.go` with config, DB pool, CORS, and `GET /health`.

### Part 2: Go Backend Services & REST API
- Implement modular `homepage` block services (`GET /api/homepage`).
- Implement `catalog` filters, sorting, `pg_trgm` fuzzy search (`GET /api/products`, `GET /api/search`), and product+offers detail (`GET /api/products/{slug}`).
- Implement `auth` (`register`, `login`, `me`, JWT middleware).
- Implement transactional `checkout` + `orders` (`POST /api/checkout`, `GET /api/orders`, `GET /api/orders/{id}`).
- Verify endpoints via `httptest` integration/unit tests and `curl`/Invoke-RestMethod.

### Part 3: Eneba Design System & Frontend Shell (`React + TS`)
- Scaffold Vite + React + TypeScript + Tailwind CSS with Eneba theme tokens.
- Build typed API client and Auth + Cart React contexts (`localStorage` cart + JWT persistence).
- Build sticky Header with live global Search dropdown, Cart Drawer, and Footer.
- Build reusable UI primitives (`ProductCard`, `OfferRow`, `Badge`, `Skeleton`, `ProtectedRoute`).

### Part 4: User Flows (End-to-End Frontend)
- `Homepage` (`/`): dynamic block renderer driven 100% by `/api/homepage`.
- `Store` (`/store`): filter sidebar, sorting, URL query param sync, pagination.
- `ProductPage` (`/product/:slug`): product info + featured offer + multi-seller comparison list.
- `Auth` (`/login`, `/register`): registration, sign in, post-login redirect back to `/checkout`.
- `Checkout` (`/checkout`) & `Orders` (`/orders`, `/orders/:id`): simulated payment form, order confirmation with digital key reveal + copy-to-clipboard, and order history.

### Part 5: Testing, Free-Tier Deployment & Submission Deliverables
- Backend tests (fuzzy search, concurrent checkout key locking, auth guards) + Frontend component tests (Vitest + RTL).
- Deploy Neon DB, Render Go Web Service, Vercel Frontend; run full live smoke test of the entire user journey.
- Write `README.md` (architecture explanation, scope & shortcuts justification, local run guide).
- Export full AI conversation history into `docs/AI_CHAT_HISTORY.md` and verify all 3 deliverables before submission.
