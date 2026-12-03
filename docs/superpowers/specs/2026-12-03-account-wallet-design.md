# Account Menu, Profile Overview & Transactional Test Wallet — Design Spec

**Date:** 2026-12-03  
**Project:** Eneba Marketplace Clone (Intern Assignment 2027)  
**Scope:** Account dropdown menu in sticky Header, `/account` Profile Overview page, PostgreSQL-backed test wallet with top-up, wallet checkout deduction, 5% cashback rewards, and wallet transaction ledger.

---

## 1. Goals & Scope Boundaries

- **Account Menu (`AccountMenu`):** Replace the separate `My Keys` and `Log out` header buttons with an Eneba-inspired account menu trigger (avatar + display name + live wallet balance badge) opening a sleek dropdown with:
  - Header summary: avatar, name, email, and buyer stats (`X orders • Y keys`)
  - Links: `Profile Overview` (`/account`), `Wallet & Balance` (`/account#wallet` showing live converted balance), `Cashback` (showing converted total cashback earned), `Orders & Keys` (`/orders`), and `Log out`.
- **Profile Overview (`/account`):** Dedicated protected page showing user identity, account stats (`Total Orders`, `Digital Keys Owned`, `Cashback Earned`), interactive **Test Wallet** panel (quick top-up buttons `+€10`, `+€25`, `+€50`, `+€100` and custom amount), recent **Wallet Transactions** (`topup`, `purchase`, `cashback`), and recent orders preview.
- **Transactional Integrity:** Wallet payments (`payment_method = "wallet"`) lock the `users` row inside the checkout transaction (`SELECT ... FOR UPDATE`), reject insufficient funds with `409 Conflict`, deduct `total_cents`, and record a negative `purchase` entry in `wallet_transactions`. Every paid order awards **5% cashback** (`(total_cents * 5) / 100`) credited to `wallet_balance_cents` and `cashback_earned_cents`.
- **Intentional Exclusions (YAGNI):** No Enebium gamification points, no KYC/real payment gateway, no wishlist/favorites.

---

## 2. Database Schema (`backend/internal/db/migrations/002_wallet.sql`)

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

---

## 3. Backend REST API (`backend/`)

### Updated Auth User Payload (`internal/auth`)
- `User` struct includes `WalletBalanceCents int` (`json:"wallet_balance_cents"`) and `CashbackEarnedCents int` (`json:"cashback_earned_cents"`).
- Returned consistently by `POST /api/auth/register`, `POST /api/auth/login`, and `GET /api/auth/me`.

### New Account & Wallet Package (`internal/wallet`)
- `GET /api/account/overview` *(Protected)*:
  - Returns `{ user, stats: { orders_count, keys_count }, recent_orders, transactions }` (up to 3 recent orders + 15 recent wallet transactions).
- `POST /api/account/wallet/topup` *(Protected)*:
  - Request: `{ amount_cents: int }` (validated: `500 <= amount_cents <= 50000`, i.e., €5.00 – €500.00).
  - Runs inside PostgreSQL transaction: increments `users.wallet_balance_cents`, inserts a `topup` row into `wallet_transactions`, returns `{ wallet_balance_cents, transaction }`.

### Updated Checkout Transaction (`internal/checkout`)
- `PlaceOrder`:
  1. When `payment_method == "wallet"`:
     - Locks user row via `SELECT wallet_balance_cents FROM users WHERE id = $1::uuid FOR UPDATE`.
     - If `wallet_balance_cents < totalCents`, rolls back and returns `ErrInsufficientWalletBalance` -> HTTP `409 Conflict`.
     - Deducts `totalCents` from `users.wallet_balance_cents` and inserts `('purchase', -totalCents, 'Order payment ...', orderID)` into `wallet_transactions`.
  2. For all successful paid orders (`card`, `wallet`, `paypal_test`):
     - Computes `cashbackCents := (totalCents * 5) / 100`.
     - If `cashbackCents > 0`, updates `users.wallet_balance_cents += cashbackCents` and `users.cashback_earned_cents += cashbackCents`, and inserts `('cashback', cashbackCents, '5% Cashback reward ...', orderID)` into `wallet_transactions`.

---

## 4. Frontend Architecture (`frontend/`)

- **API Types & Client (`src/api/types.ts`, `src/api/client.ts`):**
  - Extend `User` with `wallet_balance_cents` and `cashback_earned_cents`.
  - Add `WalletTransaction`, `AccountOverviewResponse`, `TopUpResponse`.
  - Add `api.getAccountOverview()` and `api.topUpWallet(amountCents)`.
- **AuthContext (`src/context/AuthContext.tsx`):**
  - Expose `refreshUser()` so Checkout and Top-Up immediately sync the header wallet balance badge and user profile state.
- **AccountMenu (`src/components/layout/AccountMenu.tsx`):**
  - Replaces separate `My Keys` and `Log out` buttons in `Header.tsx`.
  - Accessible dropdown with keyboard `Escape` + outside-click closing.
- **ProfilePage (`src/pages/AccountPage.tsx` at `/account`):**
  - Protected via `<ProtectedRoute>`.
  - Profile header card + stats (`Orders`, `Keys Owned`, `Cashback Earned`).
  - Test Wallet section with preset quick top-up buttons (`€10`, `€25`, `€50`, `€100`) and custom EUR top-up form, plus transaction ledger table.
  - Recent orders list with link to `/orders`.
- **CheckoutPage (`src/pages/CheckoutPage.tsx`):**
  - Displays live wallet balance on the `Eneba Test Wallet` option.
  - Shows insufficient balance warning + quick link to top up on `/account#wallet` (or disables `wallet` submit cleanly if insufficient, while backend also enforces `409`).
  - Calls `refreshUser()` after successful checkout so the new balance and 5% cashback appear immediately in the header.
- **i18n & Multi-Currency:**
  - All new strings added across all 5 languages (`en`, `lt`, `de`, `pl`, `uk`) in `src/i18n/translations.ts`, and all monetary amounts formatted with `formatMoney(...)`.

---

## 5. Testing & Verification

- **Go Backend:**
  - `wallet` handler & service validation tests (`httptest`, invalid amount, top-up success, overview response).
  - `checkout` tests verifying `ErrInsufficientWalletBalance` -> `409 Conflict`, wallet deduction + cashback calculation.
  - Full `go test -count=1 ./...` pass.
- **Frontend:**
  - `AccountMenu` component test (opens dropdown, displays balance, links to `/account` and `/orders`, triggers logout).
  - `npm.cmd run lint`, `npm.cmd run test`, `npm.cmd run build`.
- **Browser End-to-End Check:**
  - Register/sign in -> open Account Menu -> open `/account` -> top up wallet -> checkout with `Eneba Test Wallet` -> verify balance deducted + 5% cashback credited + transaction history updated!
