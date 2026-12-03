package catalog

// ProductCard summarizes a marketplace product with its lowest active offer price.
type ProductCard struct {
	ID                 string `json:"id"`
	Slug               string `json:"slug"`
	Title              string `json:"title"`
	Platform           string `json:"platform"`
	Region             string `json:"region"`
	DRM                string `json:"drm"`
	Genre              string `json:"genre"`
	CoverURL           string `json:"cover_url"`
	ReleaseYear        int    `json:"release_year"`
	SalesCount         int    `json:"sales_count"`
	MinPriceCents      int    `json:"min_price_cents"`
	OriginalPriceCents int    `json:"original_price_cents"`
	DiscountPct        int    `json:"discount_pct"`
	Currency           string `json:"currency"`
	OffersCount        int    `json:"offers_count"`
	StockCount         int    `json:"stock_count"`
	InStock            bool   `json:"in_stock"`
}

// SellerInfo describes a marketplace seller attached to an offer.
type SellerInfo struct {
	ID           string  `json:"id"`
	Name         string  `json:"name"`
	Slug         string  `json:"slug"`
	Rating       float64 `json:"rating"`
	ReviewsCount int     `json:"reviews_count"`
	Verified     bool    `json:"verified"`
}

// SellerOffer represents one seller's listing for a product.
type SellerOffer struct {
	ID                 string     `json:"id"`
	PriceCents         int        `json:"price_cents"`
	OriginalPriceCents int        `json:"original_price_cents"`
	DiscountPct        int        `json:"discount_pct"`
	Currency           string     `json:"currency"`
	Edition            string     `json:"edition"`
	StockCount         int        `json:"stock_count"`
	Seller             SellerInfo `json:"seller"`
}

// ProductDetail contains full product metadata and competing seller offers.
type ProductDetail struct {
	ID          string        `json:"id"`
	Slug        string        `json:"slug"`
	Title       string        `json:"title"`
	Description string        `json:"description"`
	Platform    string        `json:"platform"`
	Region      string        `json:"region"`
	DRM         string        `json:"drm"`
	Genre       string        `json:"genre"`
	CoverURL    string        `json:"cover_url"`
	ReleaseYear int           `json:"release_year"`
	SalesCount  int           `json:"sales_count"`
	Offers      []SellerOffer `json:"offers"`
}

// FilterFacets exposes available filter values derived from the database.
type FilterFacets struct {
	Platforms     []string `json:"platforms"`
	Regions       []string `json:"regions"`
	Genres        []string `json:"genres"`
	MinPriceCents int      `json:"min_price_cents"`
	MaxPriceCents int      `json:"max_price_cents"`
}

// ListParams defines catalog filtering, sorting, and pagination parameters.
type ListParams struct {
	Query         string
	Platforms     []string
	Regions       []string
	Genres        []string
	MinPriceCents *int
	MaxPriceCents *int
	InStockOnly   bool
	Sort          string
	Page          int
	Limit         int
}

// ListResult wraps paginated catalog results.
type ListResult struct {
	Items      []ProductCard `json:"items"`
	Total      int           `json:"total"`
	Page       int           `json:"page"`
	Limit      int           `json:"limit"`
	TotalPages int           `json:"total_pages"`
}
