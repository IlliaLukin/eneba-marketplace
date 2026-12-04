package httpserver

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/cors"

	"eneba-marketplace/internal/auth"
	"eneba-marketplace/internal/catalog"
	"eneba-marketplace/internal/checkout"
	"eneba-marketplace/internal/homepage"
	"eneba-marketplace/internal/wallet"
)

// DBPinger checks database availability for health probes.
type DBPinger interface {
	Ping(ctx context.Context) error
}

// Dependencies holds HTTP handlers mounted on the API router.
type Dependencies struct {
	Pinger   DBPinger
	Auth     *auth.Handler
	Catalog  *catalog.Handler
	Homepage *homepage.Handler
	Checkout *checkout.Handler
	Wallet   *wallet.Handler
}

// NewRouter builds the root HTTP handler with middleware and API routes.
func NewRouter(corsOrigin string, deps Dependencies) http.Handler {
	r := chi.NewRouter()

	r.Use(middleware.RequestID)
	r.Use(middleware.RealIP)
	r.Use(middleware.Logger)
	r.Use(middleware.Recoverer)
	r.Use(middleware.Timeout(30 * time.Second))

	origins := parseOrigins(corsOrigin)
	r.Use(cors.Handler(cors.Options{
		AllowedOrigins:   origins,
		AllowedMethods:   []string{"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Accept", "Authorization", "Content-Type"},
		ExposedHeaders:   []string{"Link"},
		AllowCredentials: true,
		MaxAge:           300,
	}))

	r.Get("/", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		_ = json.NewEncoder(w).Encode(map[string]any{
			"service": "eneba-marketplace-api",
			"status":  "ok",
			"endpoints": []string{
				"/health",
				"/api/homepage",
				"/api/products",
				"/api/products/filters",
				"/api/search",
			},
		})
	})

	r.Get("/health", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 3*time.Second)
		defer cancel()

		w.Header().Set("Content-Type", "application/json")
		if deps.Pinger == nil {
			w.WriteHeader(http.StatusServiceUnavailable)
			_ = json.NewEncoder(w).Encode(map[string]string{"status": "unhealthy", "error": "database not configured"})
			return
		}
		if err := deps.Pinger.Ping(ctx); err != nil {
			w.WriteHeader(http.StatusServiceUnavailable)
			_ = json.NewEncoder(w).Encode(map[string]string{"status": "unhealthy", "error": "database unreachable"})
			return
		}

		w.WriteHeader(http.StatusOK)
		_ = json.NewEncoder(w).Encode(map[string]string{"status": "ok"})
	})

	r.Route("/api", func(api chi.Router) {
		if deps.Homepage != nil {
			api.Get("/homepage", deps.Homepage.GetHomepage)
		}
		if deps.Catalog != nil {
			api.Get("/search", deps.Catalog.SearchProducts)
			api.Get("/products", deps.Catalog.ListProducts)
			api.Get("/products/filters", deps.Catalog.GetFilters)
			api.Get("/products/{slug}", deps.Catalog.GetProduct)
		}
		if deps.Auth != nil {
			api.Post("/auth/register", deps.Auth.Register)
			api.Post("/auth/login", deps.Auth.Login)

			api.Group(func(protected chi.Router) {
				protected.Use(deps.Auth.RequireAuth)
				protected.Get("/auth/me", deps.Auth.Me)
				if deps.Checkout != nil {
					protected.Post("/checkout", deps.Checkout.Checkout)
					protected.Get("/orders", deps.Checkout.ListOrders)
					protected.Get("/orders/{id}", deps.Checkout.GetOrder)
				}
				if deps.Wallet != nil {
					protected.Get("/account/overview", deps.Wallet.GetOverview)
					protected.Post("/account/wallet/topup", deps.Wallet.TopUp)
				}
			})
		}
	})

	return r
}

func parseOrigins(raw string) []string {
	var out []string
	for _, part := range strings.Split(raw, ",") {
		trimmed := strings.TrimSpace(part)
		if trimmed != "" {
			out = append(out, trimmed)
		}
	}
	if len(out) == 0 {
		return []string{"http://localhost:5173"}
	}
	return out
}
