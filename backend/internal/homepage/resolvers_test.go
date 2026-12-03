package homepage

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"eneba-marketplace/internal/catalog"
)

type stubBlockStore struct {
	records []BlockRecord
}

func (s stubBlockStore) ListActiveBlocks(ctx context.Context) ([]BlockRecord, error) {
	return s.records, nil
}

type stubCatalog struct{}

func (stubCatalog) ListProducts(ctx context.Context, params catalog.ListParams) (catalog.ListResult, error) {
	return catalog.ListResult{
		Total: 6,
		Items: []catalog.ProductCard{
			{Slug: "elden-ring-steam-global", Title: "Elden Ring", MinPriceCents: 2499, DiscountPct: 58},
		},
	}, nil
}

func (stubCatalog) GetFilterFacets(ctx context.Context) (catalog.FilterFacets, error) {
	return catalog.FilterFacets{
		Platforms: []string{"Steam", "Xbox"},
		Regions:   []string{"GLOBAL", "EUROPE"},
		Genres:    []string{"RPG", "Action", "Gift Card"},
	}, nil
}

func (stubCatalog) GetProductBySlug(ctx context.Context, slug string) (catalog.ProductDetail, error) {
	return catalog.ProductDetail{
		Slug:     slug,
		Title:    "Elden Ring",
		Platform: "Steam",
		Region:   "GLOBAL",
		CoverURL: "https://example.com/cover.jpg",
		Offers: []catalog.SellerOffer{
			{PriceCents: 2499, OriginalPriceCents: 5999, DiscountPct: 58, Currency: "EUR"},
		},
	}, nil
}

func TestAssemblerDispatchesEachBlockType(t *testing.T) {
	blocks := []BlockRecord{
		{Key: "hero", Type: "hero_banner", Title: "Featured", SortOrder: 1, ConfigJSON: json.RawMessage(`{"slides":[{"slug":"elden-ring-steam-global","badge":"HOT","headline":"Play Now","cta":"Buy"}]}`)},
		{Key: "strip", Type: "category_strip", Title: "Quick Links", SortOrder: 2, ConfigJSON: json.RawMessage(`{"items":[{"key":"steam","label":"Steam","icon":"steam","href":"/store?platform=Steam","platform":"Steam"}]}`)},
		{Key: "best", Type: "best_sellers", Title: "Best Sellers", SortOrder: 3, ConfigJSON: json.RawMessage(`{"limit":4}`)},
		{Key: "deals", Type: "deals", Title: "Deals", SortOrder: 4, ConfigJSON: json.RawMessage(`{"limit":4,"min_discount_pct":30}`)},
		{Key: "steam", Type: "platform_spotlight", Title: "Steam", SortOrder: 5, ConfigJSON: json.RawMessage(`{"platform":"Steam","limit":4}`)},
		{Key: "gifts", Type: "genre_spotlight", Title: "Gift Cards", SortOrder: 6, ConfigJSON: json.RawMessage(`{"genre":"Gift Card","limit":4}`)},
		{Key: "cats", Type: "categories_grid", Title: "Categories", SortOrder: 7, ConfigJSON: json.RawMessage(`{}`)},
	}

	asm := NewAssembler(stubBlockStore{records: blocks}, stubCatalog{})
	h := NewHandler(asm)

	req := httptest.NewRequest(http.MethodGet, "/api/homepage", nil)
	rec := httptest.NewRecorder()
	h.GetHomepage(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", rec.Code)
	}

	var resp struct {
		Blocks []RenderedBlock `json:"blocks"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &resp); err != nil {
		t.Fatalf("decode response: %v", err)
	}
	if len(resp.Blocks) != 7 {
		t.Fatalf("expected 7 rendered blocks, got %d", len(resp.Blocks))
	}
}
