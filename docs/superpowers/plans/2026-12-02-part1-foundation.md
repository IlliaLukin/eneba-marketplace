# Part 1: Foundation, PostgreSQL Schema & Seeder Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Initialize the repository foundation, Neon PostgreSQL schema migrations (`pg_trgm` enabled), idempotent marketplace seeder, and base Go HTTP server with `/health`.

**Architecture:** Clean Go backend under `backend/` using `chi/v5` for routing, `pgx/v5/pgxpool` for PostgreSQL access, embedded SQL migrations (`//go:embed`), and an idempotent seed runner invoked safely at startup or via CLI flag (`--seed`). Local development uses Neon PostgreSQL via `backend/.env` (`DATABASE_URL`), while `docker-compose.yml` provides an optional local PostgreSQL container for reproducibility.

**Tech Stack:** Go 1.23+, `github.com/go-chi/chi/v5`, `github.com/jackc/pgx/v5`, `github.com/joho/godotenv`, PostgreSQL 16+ (`pg_trgm`).

## Global Constraints
- Explainable, idiomatic Go without heavy ORMs or reflection magic.
- Prices stored strictly in integer `price_cents` (`EUR`).
- `backend/.env` must never be committed to Git (listed in `.gitignore`).
- All migrations and seed operations must be idempotent (`CREATE TABLE IF NOT EXISTS`, `ON CONFLICT DO NOTHING` / deterministic slugs).

---

### Task 1: Repository Hygiene & Local Docker Compose

**Files:**
- Create: `.gitignore`
- Create: `docker-compose.yml`
- Create: `backend/.env.example`

- [ ] **Step 1: Create `.gitignore`**

```gitignore
# Environments & Secrets
.env
*.env
!.env.example
backend/.env
frontend/.env

# Go
backend/bin/
backend/*.exe
backend/tmp/

# Node / Frontend
node_modules/
frontend/dist/
frontend/.vite/

# OS / Editor
.DS_Store
Thumbs.db
*.log
```

- [ ] **Step 2: Create `docker-compose.yml` for optional local PostgreSQL**

```yaml
services:
  postgres:
    image: postgres:16-alpine
    container_name: eneba_postgres
    environment:
      POSTGRES_USER: eneba
      POSTGRES_PASSWORD: eneba_dev_password
      POSTGRES_DB: eneba_marketplace
    ports:
      - "5432:5432"
    volumes:
      - eneba_pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U eneba -d eneba_marketplace"]
      interval: 5s
      timeout: 3s
      retries: 5

volumes:
  eneba_pgdata:
```

- [ ] **Step 3: Create `backend/.env.example`**

```env
PORT=8080
DATABASE_URL=postgresql://eneba:eneba_dev_password@localhost:5432/eneba_marketplace?sslmode=disable
JWT_SECRET=replace-with-long-random-secret
CORS_ORIGIN=http://localhost:5173
```

---

### Task 2: Go Module & Config Package (`internal/config`)

**Files:**
- Create: `backend/go.mod`
- Create: `backend/internal/config/config.go`
- Test: `backend/internal/config/config_test.go`

- [ ] **Step 1: Write failing test `backend/internal/config/config_test.go`**

```go
package config

import "testing"

func TestLoadFromEnvDefaults(t *testing.T) {
	t.Setenv("DATABASE_URL", "postgresql://user:pass@localhost:5432/db")
	t.Setenv("PORT", "")
	t.Setenv("JWT_SECRET", "")
	t.Setenv("CORS_ORIGIN", "")

	cfg, err := Load()
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if cfg.Port != "8080" {
		t.Fatalf("expected default port 8080, got %q", cfg.Port)
	}
	if cfg.CORSOrigin != "http://localhost:5173" {
		t.Fatalf("expected default CORS origin, got %q", cfg.CORSOrigin)
	}
}

func TestLoadRequiresDatabaseURL(t *testing.T) {
	t.Setenv("DATABASE_URL", "")
	if _, err := Load(); err == nil {
		t.Fatal("expected error when DATABASE_URL is missing")
	}
}
```

- [ ] **Step 2: Run test to verify it fails**
Run: `cd backend; go test ./internal/config/...`
Expected: FAIL (missing package/files).

- [ ] **Step 3: Implement `backend/internal/config/config.go`**
Load `.env` via `godotenv.Load()` (ignoring missing file in production), validate `DATABASE_URL`, default `PORT=8080`, `CORS_ORIGIN=http://localhost:5173`, `JWT_SECRET=dev-secret-change-me`.

- [ ] **Step 4: Run test to verify it passes**
Run: `cd backend; go test -v ./internal/config/...`
Expected: PASS.

---

### Task 3: PostgreSQL Schema Migration & Embedded Runner (`internal/db`)

**Files:**
- Create: `backend/internal/db/migrations/001_init.sql`
- Create: `backend/internal/db/migrate.go`
- Create: `backend/internal/db/pool.go`
- Test: `backend/internal/db/migrate_test.go`

- [ ] **Step 1: Write `001_init.sql`** with `pgcrypto`, `pg_trgm`, all 8 tables (`users`, `products`, `sellers`, `offers`, `digital_keys`, `homepage_blocks`, `orders`, `order_items`), `GIN (title gin_trgm_ops)`, and foreign keys/indexes.
- [ ] **Step 2: Write `backend/internal/db/migrate.go`** using `//go:embed migrations/*.sql` and a `schema_migrations` tracking table so migrations run once and idempotently.
- [ ] **Step 3: Write `backend/internal/db/migrate_test.go`** verifying migration files embed cleanly and SQL syntax/order checks pass.
- [ ] **Step 4: Run tests**
Run: `cd backend; go test -v ./internal/db/...`

---

### Task 4: Idempotent Rich Marketplace Seeder (`internal/db/seed.go`)

**Files:**
- Create: `backend/internal/db/seed.go`
- Test: `backend/internal/db/seed_test.go`

- [ ] **Step 1: Write unit tests for deterministic key generation & seed data integrity** (`backend/internal/db/seed_test.go`):
  - Every seeded product has non-empty slug, title, platform, region, cover_url.
  - Every product has >= 2 seller offers with `price_cents <= original_price_cents`.
  - Every digital key code is unique across the seed dataset.
- [ ] **Step 2: Implement `Seed(ctx context.Context, pool *pgxpool.Pool) error`** in `backend/internal/db/seed.go`:
  - Inserts 5 verified sellers (`PixelVault`, `NordicKeys`, `InstantLoot`, `GameForge EU`, `KeyMaster Pro`).
  - Inserts 24 products across `Steam`, `PlayStation`, `Xbox`, `Nintendo`, `PC`, and `Gift Card` with realistic covers/descriptions/regions (`GLOBAL`, `EUROPE`, `US`).
  - Inserts 2–4 offers per product with realistic discounts and 6–12 unique `digital_keys` per offer (`XXXX-XXXX-XXXX-XXXX` / platform-appropriate format).
  - Inserts 4 `homepage_blocks` (`hero_banner`, `best_sellers`, `deals`, `platform_spotlight`) with `config_json`.
  - Guarded so running `Seed` twice skips or upserts cleanly without duplicating rows.
- [ ] **Step 3: Run seed tests**
Run: `cd backend; go test -v ./internal/db/...`

---

### Task 5: Base HTTP Server & Live Neon Verification (`cmd/api/main.go`)

**Files:**
- Create: `backend/cmd/api/main.go`
- Create: `backend/internal/httpserver/server.go`
- Test: `backend/internal/httpserver/server_test.go`

- [ ] **Step 1: Write failing test `backend/internal/httpserver/server_test.go`** verifying `/health` returns `200` when DB ping succeeds and `503` when DB ping fails, plus CORS headers.
- [ ] **Step 2: Implement `internal/httpserver/server.go`** with `chi` router, request logging, recovery, CORS middleware, and `/health` handler.
- [ ] **Step 3: Implement `backend/cmd/api/main.go`** connecting `pgxpool`, running `db.Migrate`, optionally running `db.Seed` (`SEED_ON_START=true` or `--seed`), and starting HTTP server with graceful shutdown.
- [ ] **Step 4: Run all Go tests, seed live Neon DB, and verify `/health` locally**
Run: `cd backend; go test ./...` and `go run ./cmd/api --seed-only` and `Invoke-RestMethod http://localhost:8080/health`.
