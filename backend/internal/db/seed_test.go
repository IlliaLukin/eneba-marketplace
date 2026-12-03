package db

import "testing"

func TestSeedDatasetIntegrity(t *testing.T) {
	if len(defaultProducts) < 20 {
		t.Fatalf("expected at least 20 products, got %d", len(defaultProducts))
	}
	if len(defaultSellers) < 4 {
		t.Fatalf("expected at least 4 sellers, got %d", len(defaultSellers))
	}
	if len(defaultHomepageBlocks) < 4 {
		t.Fatalf("expected at least 4 homepage blocks, got %d", len(defaultHomepageBlocks))
	}

	seenSlugs := make(map[string]bool)
	seenKeys := make(map[string]bool)

	for pIdx, p := range defaultProducts {
		if p.Slug == "" || p.Title == "" || p.Platform == "" || p.Region == "" || p.CoverURL == "" {
			t.Fatalf("product %d missing required fields: %+v", pIdx, p)
		}
		if seenSlugs[p.Slug] {
			t.Fatalf("duplicate product slug: %s", p.Slug)
		}
		seenSlugs[p.Slug] = true

		numOffers := 3 + (pIdx % 2)
		for slot := 0; slot < numOffers; slot++ {
			seller := defaultSellers[(pIdx+slot)%len(defaultSellers)]
			price := offerPriceCents(p.BaseCents, p.Genre, pIdx, slot)
			if price <= 0 || price > p.BaseCents {
				t.Fatalf("invalid offer price %d vs base %d for %s", price, p.BaseCents, p.Slug)
			}
			for k := 0; k < 8; k++ {
				code := generateKeyCode(p.Slug, seller.Slug, k)
				if seenKeys[code] {
					t.Fatalf("duplicate generated digital key: %s", code)
				}
				seenKeys[code] = true
			}
		}
	}
}
