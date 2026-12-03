# Part 2: Go Backend Services & REST API Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement the complete Go REST API for Eneba Marketplace: modular homepage block services, catalog filters & `pg_trgm` fuzzy search, multi-seller product offers, JWT authentication, and atomic transactional checkout with digital key delivery.

**Architecture:** Domain-oriented packages under `backend/internal/`: `httpx` (JSON response/error helpers), `auth` (bcrypt + HS256 JWT + middleware), `catalog` (queries, facets, trigram search, offers), `homepage` (registry of independent `BlockResolver` services), and `checkout` (atomic `FOR UPDATE SKIP LOCKED` key allocation + order history). Wired cleanly in `internal/httpserver/server.go`.

**Tech Stack:** Go 1.23+, `chi/v5`, `pgx/v5/pgxpool`, `golang.org/x/crypto/bcrypt`, PostgreSQL `pg_trgm`.

## Global Constraints
- All prices in integer cents (`EUR`).
- Every protected endpoint requires a valid Bearer JWT and enforces ownership on order reads.
- Checkout never trusts client-submitted prices and allocates keys inside a serializable/locked PostgreSQL transaction.
- Homepage blocks are resolved dynamically by per-block backend services with zero hardcoded frontend content.

---

### Task 1: Shared HTTP JSON Helpers (`internal/httpx`)
- Create `backend/internal/httpx/json.go` and `backend/internal/httpx/json_test.go`.
- Helpers: `WriteJSON(w, status, data)`, `WriteError(w, status, code, message)`, `DecodeJSON(r, dst)`.

### Task 2: Authentication (`internal/auth`)
- Create `backend/internal/auth/jwt.go` (HS256 sign/verify with stdlib `crypto/hmac`) and `jwt_test.go`.
- Create `backend/internal/auth/service.go` (`Register`, `Login`, `GetByID` with `bcrypt`).
- Create `backend/internal/auth/handler.go` (`POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, and `RequireAuth` middleware + context helpers).
- Test password hashing, JWT roundtrip, expired/tampered token rejection, and middleware behavior.

### Task 3: Catalog, Filters, Multi-Seller Offers & Fuzzy Search (`internal/catalog`)
- Create `backend/internal/catalog/models.go` (`ProductCard`, `ProductDetail`, `SellerOffer`, `FilterFacets`, `ListParams`).
- Create `backend/internal/catalog/store.go` (PostgreSQL queries using `pg_trgm` similarity + `word_similarity` + `ILIKE`, dynamic filters, sorting, facets, product detail + offers).
- Create `backend/internal/catalog/handler.go` (`GET /api/products`, `GET /api/products/filters`, `GET /api/search`, `GET /api/products/{slug}`).
- Test filter parsing, sorting mapping, and fuzzy search query building + live Neon search accuracy for typos (`cybrepnk`, `eldring`, `witchr`).

### Task 4: Modular Homepage Block Services (`internal/homepage`)
- Create `backend/internal/homepage/models.go` and `backend/internal/homepage/resolvers.go`:
  - `BlockResolver` interface
  - `HeroBannerResolver` (`hero_banner`)
  - `BestSellersResolver` (`best_sellers`)
  - `DealsResolver` (`deals`)
  - `PlatformSpotlightResolver` (`platform_spotlight`)
- Create `backend/internal/homepage/handler.go` (`GET /api/homepage`).
- Test block registry dispatch and JSON output shape.

### Task 5: Transactional Checkout & Digital Key Delivery (`internal/checkout`)
- Create `backend/internal/checkout/models.go`, `store.go`, `handler.go`.
- `POST /api/checkout`: validates cart items, locks `digital_keys` via `FOR UPDATE SKIP LOCKED`, checks stock (`409 Conflict` if short), records simulated payment, creates `orders` + `order_items` snapshots, marks keys `sold`, increments `products.sales_count`.
- `GET /api/orders` & `GET /api/orders/{id}`: scoped to authenticated `user_id`.
- Test request validation, insufficient stock handling, and checkout response structure.

### Task 6: Wire Routes & End-to-End API Verification
- Update `internal/httpserver/server.go` and `cmd/api/main.go`.
- Run `go test -v ./...` and verify every endpoint live against Neon PostgreSQL.
