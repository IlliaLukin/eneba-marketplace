package wallet

import (
	"context"
	"errors"
	"time"

	"eneba-marketplace/internal/auth"
)

var (
	ErrInvalidAmount = errors.New("top-up amount must be between €5.00 and €500.00")
	ErrUserNotFound  = errors.New("user not found")
)

const (
	MinTopUpCents = 500
	MaxTopUpCents = 50000
)

// Transaction represents a single balance change in wallet_transactions.
type Transaction struct {
	ID          string    `json:"id"`
	Type        string    `json:"type"`
	AmountCents int       `json:"amount_cents"`
	Description string    `json:"description"`
	OrderID     *string   `json:"order_id,omitempty"`
	CreatedAt   time.Time `json:"created_at"`
}

// Stats summarizes a user's order and digital key activity.
type Stats struct {
	OrdersCount int `json:"orders_count"`
	KeysCount   int `json:"keys_count"`
}

// RecentOrder is a lightweight summary shown in the Profile Overview.
type RecentOrder struct {
	ID            string    `json:"id"`
	Status        string    `json:"status"`
	TotalCents    int       `json:"total_cents"`
	Currency      string    `json:"currency"`
	PaymentMethod string    `json:"payment_method"`
	PaymentRef    string    `json:"payment_ref"`
	ItemsCount    int       `json:"items_count"`
	CreatedAt     time.Time `json:"created_at"`
}

// Overview aggregates profile, wallet balance, stats, recent orders, and wallet transactions.
type Overview struct {
	User         auth.User     `json:"user"`
	Stats        Stats         `json:"stats"`
	RecentOrders []RecentOrder `json:"recent_orders"`
	Transactions []Transaction `json:"transactions"`
}

// TopUpRequest carries the requested top-up amount in base EUR cents.
type TopUpRequest struct {
	AmountCents int `json:"amount_cents"`
}

// TopUpResult returns the updated wallet balance and the created transaction record.
type TopUpResult struct {
	WalletBalanceCents int         `json:"wallet_balance_cents"`
	Transaction        Transaction `json:"transaction"`
}

// Repository defines persistence operations for profile overview and wallet top-up.
type Repository interface {
	GetOverview(ctx context.Context, userID string) (Overview, error)
	TopUp(ctx context.Context, userID string, amountCents int) (TopUpResult, error)
}
