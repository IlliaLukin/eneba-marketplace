package checkout

import (
	"bytes"
	"context"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"eneba-marketplace/internal/auth"
)

type stubCheckoutRepo struct {
	err error
}

func (s stubCheckoutRepo) PlaceOrder(ctx context.Context, userID string, req CheckoutRequest) (Order, error) {
	if s.err != nil {
		return Order{}, s.err
	}
	return Order{
		ID:            "ord-1",
		Status:        "paid",
		TotalCents:    2499,
		Currency:      "EUR",
		PaymentMethod: req.PaymentMethod,
		PaymentRef:    "SIM-12345",
		CreatedAt:     time.Now(),
		Items:         []OrderItem{},
	}, nil
}

func (s stubCheckoutRepo) ListOrders(ctx context.Context, userID string) ([]Order, error) {
	return []Order{}, nil
}

func (s stubCheckoutRepo) GetOrder(ctx context.Context, userID, orderID string) (Order, error) {
	return Order{}, ErrOrderNotFound
}

func TestValidateAndMergeRequest(t *testing.T) {
	items, method, err := validateAndMergeRequest(CheckoutRequest{
		Items: []CartItemInput{
			{OfferID: "offer-1", Quantity: 2},
			{OfferID: "offer-1", Quantity: 3},
		},
		PaymentMethod: "CARD",
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if method != "card" || len(items) != 1 || items[0].Quantity != 5 {
		t.Fatalf("unexpected merged result: method=%q items=%+v", method, items)
	}

	if _, _, err := validateAndMergeRequest(CheckoutRequest{PaymentMethod: "card"}); err == nil {
		t.Fatal("expected error for empty cart")
	}
	if _, _, err := validateAndMergeRequest(CheckoutRequest{
		Items:         []CartItemInput{{OfferID: "offer-1", Quantity: 1}},
		PaymentMethod: "crypto",
	}); err == nil {
		t.Fatal("expected error for unsupported payment method")
	}
}

func TestCheckoutHandlerMapsStockConflictAndAuth(t *testing.T) {
	tokens := auth.NewTokenManager("secret")
	authH := auth.NewHandler(nil, tokens)

	// Without token -> 401
	h := NewHandler(stubCheckoutRepo{})
	unauthReq := httptest.NewRequest(http.MethodPost, "/api/checkout", bytes.NewBufferString(`{"items":[{"offer_id":"o1","quantity":1}],"payment_method":"card"}`))
	unauthRec := httptest.NewRecorder()
	authH.RequireAuth(http.HandlerFunc(h.Checkout)).ServeHTTP(unauthRec, unauthReq)
	if unauthRec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401, got %d", unauthRec.Code)
	}

	// Stock conflict -> 409
	token, _ := tokens.Sign("user-1", "u@example.com", time.Hour)
	conflictH := NewHandler(stubCheckoutRepo{err: stockError{productTitle: "Elden Ring", available: 1, requested: 3}})
	req := httptest.NewRequest(http.MethodPost, "/api/checkout", bytes.NewBufferString(`{"items":[{"offer_id":"o1","quantity":3}],"payment_method":"card"}`))
	req.Header.Set("Authorization", "Bearer "+token)
	rec := httptest.NewRecorder()
	authH.RequireAuth(http.HandlerFunc(conflictH.Checkout)).ServeHTTP(rec, req)
	if rec.Code != http.StatusConflict {
		t.Fatalf("expected 409 on insufficient stock, got %d: %s", rec.Code, rec.Body.String())
	}

	// Wallet balance conflict -> 409
	walletConflictH := NewHandler(stubCheckoutRepo{err: ErrInsufficientWalletFunds})
	wReq := httptest.NewRequest(http.MethodPost, "/api/checkout", bytes.NewBufferString(`{"items":[{"offer_id":"o1","quantity":1}],"payment_method":"wallet"}`))
	wReq.Header.Set("Authorization", "Bearer "+token)
	wRec := httptest.NewRecorder()
	authH.RequireAuth(http.HandlerFunc(walletConflictH.Checkout)).ServeHTTP(wRec, wReq)
	if wRec.Code != http.StatusConflict {
		t.Fatalf("expected 409 on insufficient wallet funds, got %d: %s", wRec.Code, wRec.Body.String())
	}
}
