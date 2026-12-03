package homepage

import "encoding/json"

// BlockRecord represents a configured homepage block row from PostgreSQL.
type BlockRecord struct {
	Key        string          `json:"key"`
	Type       string          `json:"type"`
	Title      string          `json:"title"`
	Subtitle   string          `json:"subtitle"`
	SortOrder  int             `json:"sort_order"`
	ConfigJSON json.RawMessage `json:"-"`
}

// RenderedBlock is the unified envelope returned by GET /api/homepage.
type RenderedBlock struct {
	Key       string `json:"key"`
	Type      string `json:"type"`
	Title     string `json:"title"`
	Subtitle  string `json:"subtitle"`
	SortOrder int    `json:"sort_order"`
	Data      any    `json:"data"`
}

// HeroSlide combines editorial banner metadata with live product pricing from DB.
type HeroSlide struct {
	Slug               string `json:"slug"`
	Badge              string `json:"badge"`
	Headline           string `json:"headline"`
	CTA                string `json:"cta"`
	Title              string `json:"title"`
	Platform           string `json:"platform"`
	Region             string `json:"region"`
	CoverURL           string `json:"cover_url"`
	MinPriceCents      int    `json:"min_price_cents"`
	OriginalPriceCents int    `json:"original_price_cents"`
	DiscountPct        int    `json:"discount_pct"`
	Currency           string `json:"currency"`
}

// CategoryTile represents a quick-navigation or category tile hydrated with live catalog counts.
type CategoryTile struct {
	Key   string `json:"key"`
	Label string `json:"label"`
	Icon  string `json:"icon"`
	Href  string `json:"href"`
	Count int    `json:"count"`
}
