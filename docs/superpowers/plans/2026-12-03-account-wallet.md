# Account Menu, Profile Overview & Transactional Test Wallet Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an Eneba-inspired Account Dropdown Menu, a `/account` Profile Overview page, and a transactional PostgreSQL Test Wallet supporting top-up, wallet checkout payments (`FOR UPDATE`), and 5% cashback rewards.

**Architecture:** Extend `users` with `wallet_balance_cents` and `cashback_earned_cents` plus a `wallet_transactions` ledger via migration `002_wallet.sql`, expose `/api/account/overview` and `/api/account/wallet/topup` in a new `internal/wallet` Go package, integrate wallet deduction + 5% cashback into `internal/checkout`, and build `AccountMenu` + `AccountPage` + updated `CheckoutPage` on the React frontend with 5-language i18n and multi-currency formatting.

**Tech Stack:** Go 1.24 (`chi`, `pgx/v5`), PostgreSQL 16 (Neon), React 19 + TypeScript + Tailwind CSS v4 + Vitest + React Testing Library.

## Global Constraints

- Base currency in PostgreSQL is integer `EUR` cents (`price_cents`, `wallet_balance_cents`, `cashback_earned_cents`).
- Top-up bounds: `500 <= amount_cents <= 50000` (€5.00 to €500.00).
- Cashback rate: 5% (`(total_cents * 5) / 100`) awarded on every paid order.
- Wallet checkout locks the `users` row with `SELECT wallet_balance_cents FROM users WHERE id = $1::uuid FOR UPDATE` and returns `409 Conflict` (`insufficient_wallet_balance`) if balance is below `total_cents`.
- All frontend labels support `en`, `lt`, `de`, `pl`, `uk` and all monetary values format via `formatMoney(...)`.

---

### Task 1: Database Migration `002_wallet.sql` & Auth User Balance Fields

**Files:**
- Create: `backend/internal/db/migrations/002_wallet.sql`
- Modify: `backend/internal/auth/service.go`
- Test: `backend/internal/auth/handler_test.go`, `backend/internal/db/migrate_test.go`

**Interfaces:**
- Produces: `auth.User{ID, Email, Name, WalletBalanceCents, CashbackEarnedCents, CreatedAt}` and `wallet_transactions` table.

- [ ] **Step 1: Add migration `002_wallet.sql`**

```sql
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS wallet_balance_cents INT NOT NULL DEFAULT 0 CHECK (wallet_balance_cents >= 0),
    ADD COLUMN IF NOT EXISTS cashback_earned_cents INT NOT NULL DEFAULT 0 CHECK (cashback_earned_cents >= 0);

CREATE TABLE IF NOT EXISTS wallet_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('topup', 'purchase', 'cashback')),
    amount_cents INT NOT NULL,
    description TEXT NOT NULL,
    order_id UUID NULL REFERENCES orders(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_wallet_tx_user_created ON wallet_transactions (user_id, created_at DESC);
```

- [ ] **Step 2: Update `auth.User` and `PGStore` SQL queries in `backend/internal/auth/service.go`**

```go
type User struct {
	ID                  string    `json:"id"`
	Email               string    `json:"email"`
	Name                string    `json:"name"`
	WalletBalanceCents  int       `json:"wallet_balance_cents"`
	CashbackEarnedCents int       `json:"cashback_earned_cents"`
	CreatedAt           time.Time `json:"created_at"`
}
```
Update `CreateUser`, `FindByEmail`, and `FindByID` queries to select and scan `wallet_balance_cents, cashback_earned_cents`.

- [ ] **Step 3: Run backend auth & db tests**

Run: `cd backend && go test -count=1 ./internal/auth ./internal/db`
Expected: PASS.

---

### Task 2: Transactional `internal/wallet` Package (Overview & Top-Up)

**Files:**
- Create: `backend/internal/wallet/models.go`
- Create: `backend/internal/wallet/store.go`
- Create: `backend/internal/wallet/handler.go`
- Create: `backend/internal/wallet/handler_test.go`

**Interfaces:**
- Consumes: `auth.User`, `auth.UserIDFromContext`, `httpx`.
- Produces: `wallet.NewPGStore(pool)`, `wallet.NewHandler(repo)`, `GET /api/account/overview`, `POST /api/account/wallet/topup`.

- [ ] **Step 1: Define models and repository interface (`models.go`)**

`Transaction`, `Stats`, `RecentOrder`, `Overview`, `TopUpRequest`, `TopUpResult`, plus `ErrInvalidAmount` and `ErrUserNotFound`.

- [ ] **Step 2: Write unit tests for validation, auth, and HTTP handlers (`handler_test.go`)**

Test:
1. `GET /api/account/overview` returns `401` without JWT and `200` with overview JSON when authenticated.
2. `POST /api/account/wallet/topup` rejects `< 500` or `> 50000` with `400 Bad Request` and returns `200` with updated balance + transaction on valid amount (e.g. `2500`).

- [ ] **Step 3: Implement `PGStore` and `Handler` (`store.go`, `handler.go`)**

`TopUp` executes inside `pool.Begin(ctx)`:
1. `UPDATE users SET wallet_balance_cents = wallet_balance_cents + $1 WHERE id = $2::uuid RETURNING wallet_balance_cents`
2. `INSERT INTO wallet_transactions (user_id, type, amount_cents, description) VALUES ($1::uuid, 'topup', $2, $3) RETURNING id::text, created_at`
3. `tx.Commit(ctx)`

- [ ] **Step 4: Run wallet tests**

Run: `cd backend && go test -v ./internal/wallet`
Expected: PASS.

---

### Task 3: Wallet Checkout Deduction & 5% Cashback in `internal/checkout` + Router Wiring

**Files:**
- Modify: `backend/internal/checkout/store.go`
- Modify: `backend/internal/checkout/handler.go`
- Modify: `backend/internal/checkout/handler_test.go`
- Modify: `backend/internal/httpserver/server.go`
- Modify: `backend/cmd/api/main.go`

**Interfaces:**
- Consumes: `wallet_balance_cents`, `cashback_earned_cents`, `wallet_transactions`, `wallet.Handler`.
- Produces: `ErrInsufficientWalletBalance` -> `409 Conflict` (`insufficient_wallet_balance`), mounted `/api/account/overview` and `/api/account/wallet/topup`.

- [ ] **Step 1: Add `ErrInsufficientWalletBalance` and test `409` mapping in `handler_test.go`**
- [ ] **Step 2: Update `PlaceOrder` in `checkout/store.go`**
  - When `method == "wallet"`, lock user row (`SELECT wallet_balance_cents FROM users WHERE id = $1::uuid FOR UPDATE`), reject if `< totalCents`, deduct `totalCents`, insert `'purchase'` ledger row after order creation.
  - On any paid order, award `cashbackCents := (totalCents * 5) / 100` when `> 0`: increment `wallet_balance_cents` and `cashback_earned_cents`, insert `'cashback'` ledger row.
- [ ] **Step 3: Mount `wallet.Handler` in `httpserver/server.go` and `cmd/api/main.go`**
- [ ] **Step 4: Run full Go test suite & build binary**

Run: `cd backend && go test -count=1 ./... && go build -o bin/api.exe ./cmd/api`
Expected: All packages pass and binary compiles.

---

### Task 4: Frontend API Types, `AuthContext.refreshUser()`, and 5-Language i18n Keys

**Files:**
- Modify: `frontend/src/api/types.ts`
- Modify: `frontend/src/api/client.ts`
- Modify: `frontend/src/context/AuthContext.tsx`
- Modify: `frontend/src/i18n/translations.ts`

- [ ] **Step 1: Extend `User` and add `WalletTransaction`, `AccountOverviewResponse`, `TopUpResponse` in `types.ts`**
- [ ] **Step 2: Add `api.getAccountOverview()` and `api.topUpWallet(amountCents)` in `client.ts`**
- [ ] **Step 3: Expose `refreshUser()` in `AuthContext.tsx`**
- [ ] **Step 4: Add account, wallet, cashback, and top-up translations for all 5 languages (`en`, `lt`, `de`, `pl`, `uk`) in `translations.ts`**

---

### Task 5: `AccountMenu` in Header, `/account` Profile Overview Page & `CheckoutPage` Integration

**Files:**
- Create: `frontend/src/components/layout/AccountMenu.tsx`
- Create: `frontend/src/components/layout/AccountMenu.test.tsx`
- Create: `frontend/src/pages/AccountPage.tsx`
- Modify: `frontend/src/components/layout/Header.tsx`
- Modify: `frontend/src/pages/CheckoutPage.tsx`
- Modify: `frontend/src/App.tsx`

- [ ] **Step 1: Write `AccountMenu.test.tsx`** (asserts avatar/balance trigger, dropdown open, balance & cashback display, links to `/account` and `/orders`, and logout callback)
- [ ] **Step 2: Implement `AccountMenu.tsx` and wire into `Header.tsx`**
- [ ] **Step 3: Implement `AccountPage.tsx` (`/account`) and add protected route in `App.tsx`**
  - Profile card + stats (`Orders`, `Keys Owned`, `Cashback Earned`)
  - Test Wallet panel (`+€10`, `+€25`, `+€50`, `+€100` quick top-up + custom EUR amount + instant `refreshUser()`)
  - Wallet Transaction Ledger (`topup`, `purchase`, `cashback`)
  - Recent Orders preview with link to `/orders`
- [ ] **Step 4: Update `CheckoutPage.tsx`**
  - Show live wallet balance on `Eneba Test Wallet`, warn with quick link to `/account#wallet` when insufficient, and call `refreshUser()` after order completion.
- [ ] **Step 5: Run frontend lint, tests, and production build**

Run: `cd frontend && npm.cmd run lint && npm.cmd run test && npm.cmd run build`
Expected: `0` errors, all tests pass, clean Vite build.

---

### Task 6: Restart Backend Daemon & End-to-End Browser Verification

- [ ] **Step 1: Restart `backend/bin/api.exe` so `002_wallet.sql` applies on Neon**
- [ ] **Step 2: Verify end-to-end in real browser (`http://localhost:5173/`)**:
  - Open Account Menu in Header
  - Visit `/account` Profile Overview
  - Top up Test Wallet (`+€50`) and verify balance & ledger update
  - Checkout a game using `Eneba Test Wallet`, confirm deduction + 5% cashback reward + key delivery + updated header balance!
