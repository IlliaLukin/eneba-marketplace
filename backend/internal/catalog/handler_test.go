package catalog

import (
	"context"
	"net/http"
	"net/http/httptest"
	"reflect"
	"testing"

	"github.com/go-chi/chi/v5"
)

type stubRepo struct {
	lastParams ListParams
}

func (s *stubRepo) ListProducts(ctx context.Context, params ListParams) (ListResult, error) {
	s.lastParams = params
	return ListResult{Items: []ProductCard{}, Total: 0, Page: params.Page, Limit: params.Limit, TotalPages: 1}, nil
}

func (s *stubRepo) Search(ctx context.Context, query string, limit int) ([]ProductCard, error) {
	return []ProductCard{{Slug: "elden-ring-steam-global", Title: "Elden Ring"}}, nil
}

func (s *stubRepo) GetFilterFacets(ctx context.Context) (FilterFacets, error) {
	return FilterFacets{Platforms: []string{"Steam"}, Regions: []string{"GLOBAL"}, Genres: []string{"RPG"}}, nil
}

func (s *stubRepo) GetProductBySlug(ctx context.Context, slug string) (ProductDetail, error) {
	if slug == "missing" {
		return ProductDetail{}, ErrProductNotFound
	}
	return ProductDetail{Slug: slug, Title: "Elden Ring", Offers: []SellerOffer{}}, nil
}

func TestParseListParamsAndHandlers(t *testing.T) {
	repo := &stubRepo{}
	h := NewHandler(repo)

	req := httptest.NewRequest(http.MethodGet, "/api/products?q=elden&platform=Steam,PC&region=GLOBAL&min_price=10&max_price=45.5&in_stock=true&sort=price_asc&page=2&limit=24", nil)
	rec := httptest.NewRecorder()
	h.ListProducts(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", rec.Code)
	}
	if repo.lastParams.Query != "elden" {
		t.Fatalf("expected query elden, got %q", repo.lastParams.Query)
	}
	if !reflect.DeepEqual(repo.lastParams.Platforms, []string{"Steam", "PC"}) {
		t.Fatalf("unexpected platforms: %+v", repo.lastParams.Platforms)
	}
	if repo.lastParams.MinPriceCents == nil || *repo.lastParams.MinPriceCents != 1000 {
		t.Fatalf("expected min_price_cents=1000, got %v", repo.lastParams.MinPriceCents)
	}
	if repo.lastParams.MaxPriceCents == nil || *repo.lastParams.MaxPriceCents != 4550 {
		t.Fatalf("expected max_price_cents=4550, got %v", repo.lastParams.MaxPriceCents)
	}
	if !repo.lastParams.InStockOnly || repo.lastParams.Page != 2 || repo.lastParams.Limit != 24 {
		t.Fatalf("unexpected params: %+v", repo.lastParams)
	}
}

func TestGetProductNotFound(t *testing.T) {
	h := NewHandler(&stubRepo{})
	r := chi.NewRouter()
	r.Get("/api/products/{slug}", h.GetProduct)

	req := httptest.NewRequest(http.MethodGet, "/api/products/missing", nil)
	rec := httptest.NewRecorder()
	r.ServeHTTP(rec, req)
	if rec.Code != http.StatusNotFound {
		t.Fatalf("expected 404, got %d", rec.Code)
	}
}
