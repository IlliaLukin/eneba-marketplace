package checkout

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

var (
	ErrValidation              = errors.New("validation error")
	ErrOfferNotFound           = errors.New("offer not found")
	ErrInsufficientStock       = errors.New("insufficient digital key stock")
	ErrInsufficientWalletFunds = errors.New("insufficient wallet balance")
	ErrOrderNotFound           = errors.New("order not found")
)

type stockError struct {
	productTitle string
	available    int
	requested    int
}

func (e stockError) Error() string {
	return fmt.Sprintf("only %d key(s) available for %s (requested %d)", e.available, e.productTitle, e.requested)
}

func (e stockError) Unwrap() error { return ErrInsufficientStock }

type validationError struct{ msg string }

func (e validationError) Error() string { return e.msg }
func (e validationError) Unwrap() error { return ErrValidation }

// Repository defines checkout and order persistence operations.
type Repository interface {
	PlaceOrder(ctx context.Context, userID string, req CheckoutRequest) (Order, error)
	ListOrders(ctx context.Context, userID string) ([]Order, error)
	GetOrder(ctx context.Context, userID, orderID string) (Order, error)
}

// PGStore executes transactional checkout and order queries against PostgreSQL.
type PGStore struct {
	pool *pgxpool.Pool
}

// NewPGStore returns a PostgreSQL-backed checkout store.
func NewPGStore(pool *pgxpool.Pool) *PGStore {
	return &PGStore{pool: pool}
}

type preparedLine struct {
	offerID       string
	productID     string
	sellerID      string
	quantity      int
	unitPrice     int
	productTitle  string
	platform      string
	region        string
	sellerName    string
	lockedKeyIDs  []string
	lockedKeyCode []string
}

// PlaceOrder validates offers, locks digital keys with FOR UPDATE SKIP LOCKED, simulates payment, and records the order.
func (s *PGStore) PlaceOrder(ctx context.Context, userID string, req CheckoutRequest) (Order, error) {
	normalized, method, err := validateAndMergeRequest(req)
	if err != nil {
		return Order{}, err
	}

	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return Order{}, fmt.Errorf("begin checkout tx: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	lines := make([]preparedLine, 0, len(normalized))
	totalCents := 0

	for _, item := range normalized {
		var line preparedLine
		line.offerID = item.OfferID
		line.quantity = item.Quantity

		err := tx.QueryRow(ctx, `
			SELECT
				o.product_id::text,
				o.seller_id::text,
				o.price_cents,
				p.title,
				p.platform,
				p.region,
				sel.name
			FROM offers o
			JOIN products p ON p.id = o.product_id
			JOIN sellers sel ON sel.id = o.seller_id
			WHERE o.id = $1::uuid AND o.is_active = true
		`, item.OfferID).Scan(
			&line.productID,
			&line.sellerID,
			&line.unitPrice,
			&line.productTitle,
			&line.platform,
			&line.region,
			&line.sellerName,
		)
		if err != nil {
			var pgErr *pgconn.PgError
			if errors.Is(err, pgx.ErrNoRows) || (errors.As(err, &pgErr) && pgErr.Code == "22P02") {
				return Order{}, ErrOfferNotFound
			}
			return Order{}, fmt.Errorf("load offer %s: %w", item.OfferID, err)
		}

		keyRows, err := tx.Query(ctx, `
			SELECT id::text, key_code
			FROM digital_keys
			WHERE offer_id = $1::uuid AND status = 'available'
			ORDER BY created_at ASC, id ASC
			FOR UPDATE SKIP LOCKED
			LIMIT $2
		`, item.OfferID, item.Quantity)
		if err != nil {
			return Order{}, fmt.Errorf("lock keys for offer %s: %w", item.OfferID, err)
		}

		for keyRows.Next() {
			var keyID, keyCode string
			if err := keyRows.Scan(&keyID, &keyCode); err != nil {
				keyRows.Close()
				return Order{}, err
			}
			line.lockedKeyIDs = append(line.lockedKeyIDs, keyID)
			line.lockedKeyCode = append(line.lockedKeyCode, keyCode)
		}
		keyRows.Close()
		if err := keyRows.Err(); err != nil {
			return Order{}, err
		}

		if len(line.lockedKeyIDs) < item.Quantity {
			return Order{}, stockError{
				productTitle: line.productTitle,
				available:    len(line.lockedKeyIDs),
				requested:    item.Quantity,
			}
		}

		totalCents += line.unitPrice * item.Quantity
		lines = append(lines, line)
	}

	if method == "wallet" {
		var balanceCents int
		err := tx.QueryRow(ctx, `
			SELECT wallet_balance_cents
			FROM users
			WHERE id = $1::uuid
			FOR UPDATE
		`, userID).Scan(&balanceCents)
		if err != nil {
			return Order{}, fmt.Errorf("lock user wallet: %w", err)
		}
		if balanceCents < totalCents {
			return Order{}, fmt.Errorf("%w: have €%.2f, need €%.2f", ErrInsufficientWalletFunds, float64(balanceCents)/100.0, float64(totalCents)/100.0)
		}
		if _, err := tx.Exec(ctx, `
			UPDATE users
			SET wallet_balance_cents = wallet_balance_cents - $1
			WHERE id = $2::uuid
		`, totalCents, userID); err != nil {
			return Order{}, fmt.Errorf("deduct wallet balance: %w", err)
		}
	}

	paymentRef := generatePaymentRef()
	var order Order
	order.Status = "paid"
	order.TotalCents = totalCents
	order.Currency = "EUR"
	order.PaymentMethod = method
	order.PaymentRef = paymentRef

	err = tx.QueryRow(ctx, `
		INSERT INTO orders (user_id, status, total_cents, currency, payment_method, payment_ref)
		VALUES ($1::uuid, 'paid', $2, 'EUR', $3, $4)
		RETURNING id::text, created_at
	`, userID, totalCents, method, paymentRef).Scan(&order.ID, &order.CreatedAt)
	if err != nil {
		return Order{}, fmt.Errorf("insert order: %w", err)
	}

	if method == "wallet" {
		if _, err := tx.Exec(ctx, `
			INSERT INTO wallet_transactions (user_id, type, amount_cents, description, order_id)
			VALUES ($1::uuid, 'purchase', $2, $3, $4::uuid)
		`, userID, -totalCents, fmt.Sprintf("Order payment (%s)", paymentRef), order.ID); err != nil {
			return Order{}, fmt.Errorf("log wallet purchase: %w", err)
		}
	}

	cashbackCents := (totalCents * 5) / 100
	if cashbackCents > 0 {
		if _, err := tx.Exec(ctx, `
			UPDATE users
			SET wallet_balance_cents = wallet_balance_cents + $1,
				cashback_earned_cents = cashback_earned_cents + $1
			WHERE id = $2::uuid
		`, cashbackCents, userID); err != nil {
			return Order{}, fmt.Errorf("award cashback: %w", err)
		}
		if _, err := tx.Exec(ctx, `
			INSERT INTO wallet_transactions (user_id, type, amount_cents, description, order_id)
			VALUES ($1::uuid, 'cashback', $2, $3, $4::uuid)
		`, userID, cashbackCents, fmt.Sprintf("5%% Cashback reward (%s)", paymentRef), order.ID); err != nil {
			return Order{}, fmt.Errorf("log cashback transaction: %w", err)
		}
	}

	order.Items = make([]OrderItem, 0, len(lines))
	soldAt := time.Now().UTC()

	for _, line := range lines {
		var itemID string
		err := tx.QueryRow(ctx, `
			INSERT INTO order_items (
				order_id, offer_id, product_id, seller_id, quantity, unit_price_cents,
				product_title_snapshot, platform_snapshot, region_snapshot, seller_name_snapshot
			)
			VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5, $6, $7, $8, $9, $10)
			RETURNING id::text
		`, order.ID, line.offerID, line.productID, line.sellerID, line.quantity, line.unitPrice,
			line.productTitle, line.platform, line.region, line.sellerName,
		).Scan(&itemID)
		if err != nil {
			return Order{}, fmt.Errorf("insert order item: %w", err)
		}

		if _, err := tx.Exec(ctx, `
			UPDATE digital_keys
			SET status = 'sold', order_item_id = $1::uuid, sold_at = $2
			WHERE id = ANY($3::uuid[])
		`, itemID, soldAt, line.lockedKeyIDs); err != nil {
			return Order{}, fmt.Errorf("allocate digital keys: %w", err)
		}

		if _, err := tx.Exec(ctx, `
			UPDATE products
			SET sales_count = sales_count + $1
			WHERE id = $2::uuid
		`, line.quantity, line.productID); err != nil {
			return Order{}, fmt.Errorf("increment sales_count: %w", err)
		}

		order.Items = append(order.Items, OrderItem{
			ID:                   itemID,
			OfferID:              line.offerID,
			ProductID:            line.productID,
			SellerID:             line.sellerID,
			Quantity:             line.quantity,
			UnitPriceCents:       line.unitPrice,
			ProductTitleSnapshot: line.productTitle,
			PlatformSnapshot:     line.platform,
			RegionSnapshot:       line.region,
			SellerNameSnapshot:   line.sellerName,
			Keys:                 line.lockedKeyCode,
		})
	}

	if err := tx.Commit(ctx); err != nil {
		return Order{}, fmt.Errorf("commit checkout tx: %w", err)
	}
	return order, nil
}

// ListOrders returns all orders for userID sorted newest-first.
func (s *PGStore) ListOrders(ctx context.Context, userID string) ([]Order, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT id::text, status, total_cents, currency, payment_method, payment_ref, created_at
		FROM orders
		WHERE user_id = $1::uuid
		ORDER BY created_at DESC
	`, userID)
	if err != nil {
		return nil, fmt.Errorf("list orders: %w", err)
	}
	defer rows.Close()

	orders := []Order{}
	for rows.Next() {
		var o Order
		if err := rows.Scan(&o.ID, &o.Status, &o.TotalCents, &o.Currency, &o.PaymentMethod, &o.PaymentRef, &o.CreatedAt); err != nil {
			return nil, err
		}
		orders = append(orders, o)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}

	for i := range orders {
		items, err := s.loadOrderItems(ctx, orders[i].ID)
		if err != nil {
			return nil, err
		}
		orders[i].Items = items
	}
	return orders, nil
}

// GetOrder fetches a single order owned by userID.
func (s *PGStore) GetOrder(ctx context.Context, userID, orderID string) (Order, error) {
	var o Order
	err := s.pool.QueryRow(ctx, `
		SELECT id::text, status, total_cents, currency, payment_method, payment_ref, created_at
		FROM orders
		WHERE id = $1::uuid AND user_id = $2::uuid
	`, orderID, userID).Scan(&o.ID, &o.Status, &o.TotalCents, &o.Currency, &o.PaymentMethod, &o.PaymentRef, &o.CreatedAt)
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.Is(err, pgx.ErrNoRows) || (errors.As(err, &pgErr) && pgErr.Code == "22P02") {
			return Order{}, ErrOrderNotFound
		}
		return Order{}, fmt.Errorf("get order: %w", err)
	}

	items, err := s.loadOrderItems(ctx, o.ID)
	if err != nil {
		return Order{}, err
	}
	o.Items = items
	return o, nil
}

func (s *PGStore) loadOrderItems(ctx context.Context, orderID string) ([]OrderItem, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT
			oi.id::text,
			oi.offer_id::text,
			oi.product_id::text,
			oi.seller_id::text,
			oi.quantity,
			oi.unit_price_cents,
			oi.product_title_snapshot,
			oi.platform_snapshot,
			oi.region_snapshot,
			oi.seller_name_snapshot,
			COALESCE(array_agg(dk.key_code ORDER BY dk.sold_at ASC, dk.id ASC) FILTER (WHERE dk.key_code IS NOT NULL), '{}')
		FROM order_items oi
		LEFT JOIN digital_keys dk ON dk.order_item_id = oi.id
		WHERE oi.order_id = $1::uuid
		GROUP BY oi.id
		ORDER BY oi.id ASC
	`, orderID)
	if err != nil {
		return nil, fmt.Errorf("load order items: %w", err)
	}
	defer rows.Close()

	items := []OrderItem{}
	for rows.Next() {
		var item OrderItem
		if err := rows.Scan(
			&item.ID, &item.OfferID, &item.ProductID, &item.SellerID, &item.Quantity, &item.UnitPriceCents,
			&item.ProductTitleSnapshot, &item.PlatformSnapshot, &item.RegionSnapshot, &item.SellerNameSnapshot,
			&item.Keys,
		); err != nil {
			return nil, err
		}
		items = append(items, item)
	}
	return items, rows.Err()
}

func validateAndMergeRequest(req CheckoutRequest) ([]CartItemInput, string, error) {
	if len(req.Items) == 0 {
		return nil, "", validationError{msg: "cart cannot be empty"}
	}

	method := strings.ToLower(strings.TrimSpace(req.PaymentMethod))
	switch method {
	case "card", "wallet", "paypal_test":
	default:
		return nil, "", validationError{msg: "payment_method must be card, wallet, or paypal_test"}
	}

	merged := make([]CartItemInput, 0, len(req.Items))
	indexByOffer := make(map[string]int, len(req.Items))

	for _, item := range req.Items {
		offerID := strings.TrimSpace(item.OfferID)
		if offerID == "" {
			return nil, "", validationError{msg: "offer_id is required"}
		}
		if item.Quantity < 1 || item.Quantity > 10 {
			return nil, "", validationError{msg: "quantity must be between 1 and 10"}
		}
		if idx, exists := indexByOffer[offerID]; exists {
			if merged[idx].Quantity+item.Quantity > 10 {
				return nil, "", validationError{msg: "quantity per offer cannot exceed 10"}
			}
			merged[idx].Quantity += item.Quantity
		} else {
			indexByOffer[offerID] = len(merged)
			merged = append(merged, CartItemInput{OfferID: offerID, Quantity: item.Quantity})
		}
	}

	return merged, method, nil
}

func generatePaymentRef() string {
	b := make([]byte, 5)
	_, _ = rand.Read(b)
	return "SIM-" + strings.ToUpper(hex.EncodeToString(b))
}
