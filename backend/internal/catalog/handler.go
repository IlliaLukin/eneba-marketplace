package catalog

import (
	"context"
	"errors"
	"net/http"
	"strconv"
	"strings"

	"github.com/go-chi/chi/v5"

	"eneba-marketplace/internal/httpx"
)

// Repository defines catalog queries consumed by HTTP handlers.
type Repository interface {
	ListProducts(ctx context.Context, params ListParams) (ListResult, error)
	Search(ctx context.Context, query string, limit int) ([]ProductCard, error)
	GetFilterFacets(ctx context.Context) (FilterFacets, error)
	GetProductBySlug(ctx context.Context, slug string) (ProductDetail, error)
}

// Handler serves catalog, search, and product detail endpoints.
type Handler struct {
	repo Repository
}

// NewHandler creates a catalog Handler.
func NewHandler(repo Repository) *Handler {
	return &Handler{repo: repo}
}

// ListProducts handles GET /api/products.
func (h *Handler) ListProducts(w http.ResponseWriter, r *http.Request) {
	params := parseListParams(r)
	result, err := h.repo.ListProducts(r.Context(), params)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "catalog_error", "failed to load catalog")
		return
	}
	httpx.WriteJSON(w, http.StatusOK, result)
}

// SearchProducts handles GET /api/search?q=...&limit=8.
func (h *Handler) SearchProducts(w http.ResponseWriter, r *http.Request) {
	q := strings.TrimSpace(r.URL.Query().Get("q"))
	limit := parseIntDefault(r.URL.Query().Get("limit"), 8)
	items, err := h.repo.Search(r.Context(), q, limit)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "search_error", "search failed")
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{
		"query": q,
		"items": items,
	})
}

// GetFilters handles GET /api/products/filters.
func (h *Handler) GetFilters(w http.ResponseWriter, r *http.Request) {
	facets, err := h.repo.GetFilterFacets(r.Context())
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "filters_error", "failed to load filters")
		return
	}
	httpx.WriteJSON(w, http.StatusOK, facets)
}

// GetProduct handles GET /api/products/{slug}.
func (h *Handler) GetProduct(w http.ResponseWriter, r *http.Request) {
	slug := chi.URLParam(r, "slug")
	if slug == "" {
		httpx.WriteError(w, http.StatusBadRequest, "invalid_slug", "product slug is required")
		return
	}

	product, err := h.repo.GetProductBySlug(r.Context(), slug)
	if err != nil {
		if errors.Is(err, ErrProductNotFound) {
			httpx.WriteError(w, http.StatusNotFound, "not_found", "product not found")
			return
		}
		httpx.WriteError(w, http.StatusInternalServerError, "product_error", "failed to load product")
		return
	}
	httpx.WriteJSON(w, http.StatusOK, product)
}

func parseListParams(r *http.Request) ListParams {
	q := r.URL.Query()
	return ListParams{
		Query:         strings.TrimSpace(q.Get("q")),
		Platforms:     splitCSV(q.Get("platform")),
		Regions:       splitCSV(q.Get("region")),
		Genres:        splitCSV(q.Get("genre")),
		MinPriceCents: parseEuroToCentsPtr(q.Get("min_price")),
		MaxPriceCents: parseEuroToCentsPtr(q.Get("max_price")),
		InStockOnly:   q.Get("in_stock") == "true",
		Sort:          strings.TrimSpace(q.Get("sort")),
		Page:          parseIntDefault(q.Get("page"), 1),
		Limit:         parseIntDefault(q.Get("limit"), 12),
	}
}

func splitCSV(raw string) []string {
	if strings.TrimSpace(raw) == "" {
		return nil
	}
	var out []string
	for _, part := range strings.Split(raw, ",") {
		if trimmed := strings.TrimSpace(part); trimmed != "" {
			out = append(out, trimmed)
		}
	}
	return out
}

func parseEuroToCentsPtr(raw string) *int {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return nil
	}
	val, err := strconv.ParseFloat(trimmed, 64)
	if err != nil || val < 0 {
		return nil
	}
	cents := int(val * 100)
	return &cents
}

func parseIntDefault(raw string, fallback int) int {
	val, err := strconv.Atoi(strings.TrimSpace(raw))
	if err != nil || val <= 0 {
		return fallback
	}
	return val
}
