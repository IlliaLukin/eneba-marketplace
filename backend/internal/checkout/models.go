package checkout

import "time"

// CartItemInput represents one offer line submitted at checkout.
type CartItemInput struct {
	OfferID  string `json:"offer_id"`
	Quantity int    `json:"quantity"`
}

// CheckoutRequest is the payload for POST /api/checkout.
type CheckoutRequest struct {
	Items         []CartItemInput `json:"items"`
	PaymentMethod string          `json:"payment_method"`
}

// OrderItem represents a purchased line item with snapshots and delivered digital keys.
type OrderItem struct {
	ID                   string   `json:"id"`
	OfferID              string   `json:"offer_id"`
	ProductID            string   `json:"product_id"`
	SellerID             string   `json:"seller_id"`
	Quantity             int      `json:"quantity"`
	UnitPriceCents       int      `json:"unit_price_cents"`
	ProductTitleSnapshot string   `json:"product_title"`
	PlatformSnapshot     string   `json:"platform"`
	RegionSnapshot       string   `json:"region"`
	SellerNameSnapshot   string   `json:"seller_name"`
	Keys                 []string `json:"keys"`
}

// Order represents a completed order with purchased items and keys.
type Order struct {
	ID            string      `json:"id"`
	Status        string      `json:"status"`
	TotalCents    int         `json:"total_cents"`
	Currency      string      `json:"currency"`
	PaymentMethod string      `json:"payment_method"`
	PaymentRef    string      `json:"payment_ref"`
	CreatedAt     time.Time   `json:"created_at"`
	Items         []OrderItem `json:"items"`
}
