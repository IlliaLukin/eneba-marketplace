package wallet

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"eneba-marketplace/internal/auth"
)

type stubWalletRepo struct {
	balance int
}

func (s *stubWalletRepo) GetOverview(ctx context.Context, userID string) (Overview, error) {
	return Overview{
		User: auth.User{
			ID:                  userID,
			Email:               "alex@example.com",
			Name:                "Alex",
			WalletBalanceCents:  s.balance,
			CashbackEarnedCents: 150,
			CreatedAt:           time.Now(),
		},
		Stats:        Stats{OrdersCount: 2, KeysCount: 3},
		RecentOrders: []RecentOrder{},
		Transactions: []Transaction{
			{ID: "tx-1", Type: "topup", AmountCents: s.balance, Description: "Test top-up", CreatedAt: time.Now()},
		},
	}, nil
}

func (s *stubWalletRepo) TopUp(ctx context.Context, userID string, amountCents int) (TopUpResult, error) {
	if amountCents < MinTopUpCents || amountCents > MaxTopUpCents {
		return TopUpResult{}, ErrInvalidAmount
	}
	s.balance += amountCents
	return TopUpResult{
		WalletBalanceCents: s.balance,
		Transaction: Transaction{
			ID:          "tx-new",
			Type:        "topup",
			AmountCents: amountCents,
			Description: "Test wallet top-up",
			CreatedAt:   time.Now(),
		},
	}, nil
}

func TestWalletEndpoints(t *testing.T) {
	tokens := auth.NewTokenManager("secret")
	authH := auth.NewHandler(nil, tokens)
	repo := &stubWalletRepo{balance: 1000}
	h := NewHandler(repo)

	// 1. Unauthenticated overview returns 401
	unauthReq := httptest.NewRequest(http.MethodGet, "/api/account/overview", nil)
	unauthRec := httptest.NewRecorder()
	authH.RequireAuth(http.HandlerFunc(h.GetOverview)).ServeHTTP(unauthRec, unauthReq)
	if unauthRec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401, got %d", unauthRec.Code)
	}

	token, _ := tokens.Sign("user-1", "alex@example.com", time.Hour)

	// 2. Invalid top-up amount returns 400
	badReq := httptest.NewRequest(http.MethodPost, "/api/account/wallet/topup", bytes.NewBufferString(`{"amount_cents":100}`))
	badReq.Header.Set("Authorization", "Bearer "+token)
	badRec := httptest.NewRecorder()
	authH.RequireAuth(http.HandlerFunc(h.TopUp)).ServeHTTP(badRec, badReq)
	if badRec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 on small top-up, got %d", badRec.Code)
	}

	// 3. Valid top-up returns 200 and updates balance
	topUpReq := httptest.NewRequest(http.MethodPost, "/api/account/wallet/topup", bytes.NewBufferString(`{"amount_cents":2500}`))
	topUpReq.Header.Set("Authorization", "Bearer "+token)
	topUpRec := httptest.NewRecorder()
	authH.RequireAuth(http.HandlerFunc(h.TopUp)).ServeHTTP(topUpRec, topUpReq)
	if topUpRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on top-up, got %d: %s", topUpRec.Code, topUpRec.Body.String())
	}

	var topUpBody TopUpResult
	if err := json.Unmarshal(topUpRec.Body.Bytes(), &topUpBody); err != nil {
		t.Fatalf("decode top-up: %v", err)
	}
	if topUpBody.WalletBalanceCents != 3500 {
		t.Fatalf("expected balance 3500, got %d", topUpBody.WalletBalanceCents)
	}

	// 4. Overview returns updated balance & stats
	ovReq := httptest.NewRequest(http.MethodGet, "/api/account/overview", nil)
	ovReq.Header.Set("Authorization", "Bearer "+token)
	ovRec := httptest.NewRecorder()
	authH.RequireAuth(http.HandlerFunc(h.GetOverview)).ServeHTTP(ovRec, ovReq)
	if ovRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on overview, got %d", ovRec.Code)
	}

	var ovBody Overview
	if err := json.Unmarshal(ovRec.Body.Bytes(), &ovBody); err != nil {
		t.Fatalf("decode overview: %v", err)
	}
	if ovBody.User.WalletBalanceCents != 3500 || ovBody.Stats.OrdersCount != 2 {
		t.Fatalf("unexpected overview: %+v", ovBody)
	}
}
