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
