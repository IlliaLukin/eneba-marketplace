package auth

import (
	"errors"
	"strings"
	"testing"
	"time"
)

func TestTokenManagerRoundTrip(t *testing.T) {
	tm := NewTokenManager("super-secret-key")
	token, err := tm.Sign("user-123", "buyer@example.com", time.Hour)
	if err != nil {
		t.Fatalf("sign token: %v", err)
	}

	claims, err := tm.Verify(token)
	if err != nil {
		t.Fatalf("verify token: %v", err)
	}
	if claims.Sub != "user-123" || claims.Email != "buyer@example.com" {
		t.Fatalf("unexpected claims: %+v", claims)
	}
}

func TestTokenManagerRejectsTamperedAndExpired(t *testing.T) {
	now := time.Unix(1700000000, 0).UTC()
	tm := &TokenManager{
		secret: []byte("super-secret-key"),
		nowFn:  func() time.Time { return now },
	}

	token, err := tm.Sign("user-123", "buyer@example.com", 5*time.Minute)
	if err != nil {
		t.Fatalf("sign token: %v", err)
	}

	// Tamper payload character.
	parts := strings.Split(token, ".")
	tampered := parts[0] + "." + parts[1] + "x." + parts[2]
	if _, err := tm.Verify(tampered); !errors.Is(err, ErrInvalidToken) {
		t.Fatalf("expected ErrInvalidToken for tampered token, got %v", err)
	}

	// Advance clock past expiration.
	now = now.Add(10 * time.Minute)
	if _, err := tm.Verify(token); !errors.Is(err, ErrExpiredToken) {
		t.Fatalf("expected ErrExpiredToken for expired token, got %v", err)
	}
}
