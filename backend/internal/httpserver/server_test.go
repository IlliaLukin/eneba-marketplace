package httpserver

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
)

type mockPinger struct {
	err error
}

func (m mockPinger) Ping(ctx context.Context) error {
	return m.err
}

func TestHealthEndpoint(t *testing.T) {
	t.Run("returns 200 when db is healthy", func(t *testing.T) {
		router := NewRouter("http://localhost:5173", Dependencies{Pinger: mockPinger{err: nil}})
		req := httptest.NewRequest(http.MethodGet, "/health", nil)
		rec := httptest.NewRecorder()

		router.ServeHTTP(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("expected 200, got %d", rec.Code)
		}
	})

	t.Run("returns 503 when db fails", func(t *testing.T) {
		router := NewRouter("http://localhost:5173", Dependencies{Pinger: mockPinger{err: errors.New("down")}})
		req := httptest.NewRequest(http.MethodGet, "/health", nil)
		rec := httptest.NewRecorder()

		router.ServeHTTP(rec, req)
		if rec.Code != http.StatusServiceUnavailable {
			t.Fatalf("expected 503, got %d", rec.Code)
		}
	})

	t.Run("sets CORS headers for allowed origin", func(t *testing.T) {
		router := NewRouter("http://localhost:5173", Dependencies{Pinger: mockPinger{err: nil}})
		req := httptest.NewRequest(http.MethodOptions, "/health", nil)
		req.Header.Set("Origin", "http://localhost:5173")
		req.Header.Set("Access-Control-Request-Method", "GET")
		rec := httptest.NewRecorder()

		router.ServeHTTP(rec, req)
		if got := rec.Header().Get("Access-Control-Allow-Origin"); got != "http://localhost:5173" {
			t.Fatalf("expected CORS origin header, got %q", got)
		}
	})
}
