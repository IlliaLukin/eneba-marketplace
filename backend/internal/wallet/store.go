package wallet

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"eneba-marketplace/internal/auth"
)

// PGStore implements Repository against PostgreSQL.
type PGStore struct {
	pool *pgxpool.Pool
}

// NewPGStore creates a PostgreSQL-backed wallet repository.
func NewPGStore(pool *pgxpool.Pool) *PGStore {
	return &PGStore{pool: pool}
}

// GetOverview loads the authenticated user's profile, stats, recent orders, and wallet ledger.
func (s *PGStore) GetOverview(ctx context.Context, userID string) (Overview, error) {
	var user auth.User
	err := s.pool.QueryRow(ctx, `
		SELECT id::text, email, name, wallet_balance_cents, cashback_earned_cents, created_at
		FROM users
		WHERE id = $1::uuid
	`, userID).Scan(
		&user.ID, &user.Email, &user.Name,
		&user.WalletBalanceCents, &user.CashbackEarnedCents, &user.CreatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Overview{}, ErrUserNotFound
		}
		return Overview{}, fmt.Errorf("load user overview: %w", err)
	}

	var stats Stats
	err = s.pool.QueryRow(ctx, `
		SELECT
			COUNT(DISTINCT o.id)::int,
			COALESCE(SUM(oi.quantity), 0)::int
		FROM orders o
		LEFT JOIN order_items oi ON oi.order_id = o.id
		WHERE o.user_id = $1::uuid AND o.status = 'paid'
	`, userID).Scan(&stats.OrdersCount, &stats.KeysCount)
	if err != nil {
		return Overview{}, fmt.Errorf("load user stats: %w", err)
	}

	orderRows, err := s.pool.Query(ctx, `
		SELECT
			o.id::text,
			o.status,
			o.total_cents,
			o.currency,
			o.payment_method,
			o.payment_ref,
			COALESCE(SUM(oi.quantity), 0)::int AS items_count,
			o.created_at
		FROM orders o
		LEFT JOIN order_items oi ON oi.order_id = o.id
		WHERE o.user_id = $1::uuid
		GROUP BY o.id
		ORDER BY o.created_at DESC
		LIMIT 3
	`, userID)
	if err != nil {
		return Overview{}, fmt.Errorf("load recent orders: %w", err)
	}
	defer orderRows.Close()

	recentOrders := []RecentOrder{}
	for orderRows.Next() {
		var ro RecentOrder
		if err := orderRows.Scan(
			&ro.ID, &ro.Status, &ro.TotalCents, &ro.Currency,
			&ro.PaymentMethod, &ro.PaymentRef, &ro.ItemsCount, &ro.CreatedAt,
		); err != nil {
			return Overview{}, err
		}
		recentOrders = append(recentOrders, ro)
	}
	if err := orderRows.Err(); err != nil {
		return Overview{}, err
	}

	txRows, err := s.pool.Query(ctx, `
		SELECT id::text, type, amount_cents, description, order_id::text, created_at
		FROM wallet_transactions
		WHERE user_id = $1::uuid
		ORDER BY created_at DESC
		LIMIT 15
	`, userID)
	if err != nil {
		return Overview{}, fmt.Errorf("load wallet transactions: %w", err)
	}
	defer txRows.Close()

	transactions := []Transaction{}
	for txRows.Next() {
		var t Transaction
		if err := txRows.Scan(&t.ID, &t.Type, &t.AmountCents, &t.Description, &t.OrderID, &t.CreatedAt); err != nil {
			return Overview{}, err
		}
		transactions = append(transactions, t)
	}
	if err := txRows.Err(); err != nil {
		return Overview{}, err
	}

	return Overview{
		User:         user,
		Stats:        stats,
		RecentOrders: recentOrders,
		Transactions: transactions,
	}, nil
}

// TopUp atomically credits test funds to the user's wallet and logs the transaction.
func (s *PGStore) TopUp(ctx context.Context, userID string, amountCents int) (TopUpResult, error) {
	if amountCents < MinTopUpCents || amountCents > MaxTopUpCents {
		return TopUpResult{}, ErrInvalidAmount
	}

	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return TopUpResult{}, fmt.Errorf("begin topup tx: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	var newBalance int
	err = tx.QueryRow(ctx, `
		UPDATE users
		SET wallet_balance_cents = wallet_balance_cents + $1
		WHERE id = $2::uuid
		RETURNING wallet_balance_cents
	`, amountCents, userID).Scan(&newBalance)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return TopUpResult{}, ErrUserNotFound
		}
		return TopUpResult{}, fmt.Errorf("credit wallet balance: %w", err)
	}

	desc := fmt.Sprintf("Test wallet top-up (+€%.2f)", float64(amountCents)/100.0)
	var rec Transaction
	rec.Type = "topup"
	rec.AmountCents = amountCents
	rec.Description = desc

	err = tx.QueryRow(ctx, `
		INSERT INTO wallet_transactions (user_id, type, amount_cents, description)
		VALUES ($1::uuid, 'topup', $2, $3)
		RETURNING id::text, created_at
	`, userID, amountCents, desc).Scan(&rec.ID, &rec.CreatedAt)
	if err != nil {
		return TopUpResult{}, fmt.Errorf("insert wallet transaction: %w", err)
	}

	if err := tx.Commit(ctx); err != nil {
		return TopUpResult{}, fmt.Errorf("commit topup tx: %w", err)
	}

	return TopUpResult{
		WalletBalanceCents: newBalance,
		Transaction:        rec,
	}, nil
}
