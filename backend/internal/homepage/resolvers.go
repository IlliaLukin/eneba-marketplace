package homepage

import (
	"context"
	"encoding/json"
	"fmt"
	"net/url"

	"github.com/jackc/pgx/v5/pgxpool"

	"eneba-marketplace/internal/catalog"
)

// BlockResolver fetches dynamic content for a specific homepage block type.
type BlockResolver interface {
	Resolve(ctx context.Context, block BlockRecord) (any, error)
}

// CatalogReader defines the catalog queries needed by homepage services.
type CatalogReader interface {
	ListProducts(ctx context.Context, params catalog.ListParams) (catalog.ListResult, error)
	GetProductBySlug(ctx context.Context, slug string) (catalog.ProductDetail, error)
	GetFilterFacets(ctx context.Context) (catalog.FilterFacets, error)
}

// BlockStore loads active block configurations from PostgreSQL.
type BlockStore interface {
	ListActiveBlocks(ctx context.Context) ([]BlockRecord, error)
}

// PGBlockStore reads homepage_blocks from PostgreSQL.
type PGBlockStore struct {
	pool *pgxpool.Pool
}

// NewPGBlockStore creates a PostgreSQL-backed homepage block store.
func NewPGBlockStore(pool *pgxpool.Pool) *PGBlockStore {
	return &PGBlockStore{pool: pool}
}

func (s *PGBlockStore) ListActiveBlocks(ctx context.Context) ([]BlockRecord, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT block_key, block_type, title, subtitle, sort_order, config_json
		FROM homepage_blocks
		WHERE is_active = true
		ORDER BY sort_order ASC
	`)
	if err != nil {
		return nil, fmt.Errorf("query homepage_blocks: %w", err)
	}
	defer rows.Close()

	var blocks []BlockRecord
	for rows.Next() {
		var b BlockRecord
		if err := rows.Scan(&b.Key, &b.Type, &b.Title, &b.Subtitle, &b.SortOrder, &b.ConfigJSON); err != nil {
			return nil, fmt.Errorf("scan homepage_block: %w", err)
		}
		blocks = append(blocks, b)
	}
	return blocks, rows.Err()
}

// HeroBannerService resolves hero slides hydrated with live product prices.
type HeroBannerService struct {
	catalog CatalogReader
}

func (s *HeroBannerService) Resolve(ctx context.Context, block BlockRecord) (any, error) {
	var cfg struct {
		Slides []struct {
			Slug     string `json:"slug"`
			Badge    string `json:"badge"`
			Headline string `json:"headline"`
			CTA      string `json:"cta"`
		} `json:"slides"`
	}
	if len(block.ConfigJSON) > 0 {
		if err := json.Unmarshal(block.ConfigJSON, &cfg); err != nil {
			return nil, fmt.Errorf("parse hero_banner config: %w", err)
		}
	}

	slides := make([]HeroSlide, 0, len(cfg.Slides))
	for _, sl := range cfg.Slides {
		detail, err := s.catalog.GetProductBySlug(ctx, sl.Slug)
		if err != nil || len(detail.Offers) == 0 {
			continue
		}
		best := detail.Offers[0]
		slides = append(slides, HeroSlide{
			Slug:               detail.Slug,
			Badge:              sl.Badge,
			Headline:           sl.Headline,
			CTA:                sl.CTA,
			Title:              detail.Title,
			Platform:           detail.Platform,
			Region:             detail.Region,
			CoverURL:           detail.CoverURL,
			MinPriceCents:      best.PriceCents,
			OriginalPriceCents: best.OriginalPriceCents,
			DiscountPct:        best.DiscountPct,
			Currency:           best.Currency,
		})
	}
	return map[string]any{"slides": slides}, nil
}

// BestSellersService resolves top-selling marketplace products.
type BestSellersService struct {
	catalog CatalogReader
}

func (s *BestSellersService) Resolve(ctx context.Context, block BlockRecord) (any, error) {
	limit := parseLimit(block.ConfigJSON, 8)
	res, err := s.catalog.ListProducts(ctx, catalog.ListParams{
		InStockOnly: true,
		Sort:        "popular",
		Page:        1,
		Limit:       limit,
	})
	if err != nil {
		return nil, err
	}
	return map[string]any{"items": res.Items}, nil
}

// DealsService resolves highest-discount marketplace deals.
type DealsService struct {
	catalog CatalogReader
}

func (s *DealsService) Resolve(ctx context.Context, block BlockRecord) (any, error) {
	var cfg struct {
		Limit          int `json:"limit"`
		MinDiscountPct int `json:"min_discount_pct"`
	}
	_ = json.Unmarshal(block.ConfigJSON, &cfg)
	if cfg.Limit <= 0 {
		cfg.Limit = 8
	}

	res, err := s.catalog.ListProducts(ctx, catalog.ListParams{
		InStockOnly: true,
		Sort:        "discount_desc",
		Page:        1,
		Limit:       cfg.Limit,
	})
	if err != nil {
		return nil, err
	}

	items := res.Items
	if cfg.MinDiscountPct > 0 {
		filtered := make([]catalog.ProductCard, 0, len(items))
		for _, item := range items {
			if item.DiscountPct >= cfg.MinDiscountPct {
				filtered = append(filtered, item)
			}
		}
		if len(filtered) > 0 {
			items = filtered
		}
	}
	return map[string]any{"items": items}, nil
}

// PlatformSpotlightService resolves top products for a configured platform.
type PlatformSpotlightService struct {
	catalog CatalogReader
}

func (s *PlatformSpotlightService) Resolve(ctx context.Context, block BlockRecord) (any, error) {
	var cfg struct {
		Platform string `json:"platform"`
		Limit    int    `json:"limit"`
	}
	_ = json.Unmarshal(block.ConfigJSON, &cfg)
	if cfg.Limit <= 0 {
		cfg.Limit = 8
	}

	var platforms []string
	if cfg.Platform != "" {
		platforms = []string{cfg.Platform}
	}

	res, err := s.catalog.ListProducts(ctx, catalog.ListParams{
		Platforms:   platforms,
		InStockOnly: true,
		Sort:        "popular",
		Page:        1,
		Limit:       cfg.Limit,
	})
	if err != nil {
		return nil, err
	}
	return map[string]any{
		"platform": cfg.Platform,
		"items":    res.Items,
	}, nil
}

// GenreSpotlightService resolves top products for a configured genre (e.g., Gift Card).
type GenreSpotlightService struct {
	catalog CatalogReader
}

func (s *GenreSpotlightService) Resolve(ctx context.Context, block BlockRecord) (any, error) {
	var cfg struct {
		Genre string `json:"genre"`
		Limit int    `json:"limit"`
	}
	_ = json.Unmarshal(block.ConfigJSON, &cfg)
	if cfg.Limit <= 0 {
		cfg.Limit = 8
	}

	var genres []string
	if cfg.Genre != "" {
		genres = []string{cfg.Genre}
	}

	res, err := s.catalog.ListProducts(ctx, catalog.ListParams{
		Genres:      genres,
		InStockOnly: true,
		Sort:        "popular",
		Page:        1,
		Limit:       cfg.Limit,
	})
	if err != nil {
		return nil, err
	}
	return map[string]any{
		"genre": cfg.Genre,
		"items": res.Items,
	}, nil
}

// CategoryStripService resolves quick-access platform/deal links with live product counts.
type CategoryStripService struct {
	catalog CatalogReader
}

func (s *CategoryStripService) Resolve(ctx context.Context, block BlockRecord) (any, error) {
	var cfg struct {
		Items []struct {
			Key      string `json:"key"`
			Label    string `json:"label"`
			Icon     string `json:"icon"`
			Href     string `json:"href"`
			Platform string `json:"platform"`
			Genre    string `json:"genre"`
		} `json:"items"`
	}
	if len(block.ConfigJSON) > 0 {
		if err := json.Unmarshal(block.ConfigJSON, &cfg); err != nil {
			return nil, fmt.Errorf("parse category_strip config: %w", err)
		}
	}

	tiles := make([]CategoryTile, 0, len(cfg.Items))
	for _, item := range cfg.Items {
		params := catalog.ListParams{Page: 1, Limit: 1}
		if item.Platform != "" {
			params.Platforms = []string{item.Platform}
		}
		if item.Genre != "" {
			params.Genres = []string{item.Genre}
		}
		res, err := s.catalog.ListProducts(ctx, params)
		if err != nil {
			return nil, err
		}
		tiles = append(tiles, CategoryTile{
			Key:   item.Key,
			Label: item.Label,
			Icon:  item.Icon,
			Href:  item.Href,
			Count: res.Total,
		})
	}
	return map[string]any{"items": tiles}, nil
}

// CategoriesGridService resolves all active catalog genres with live item counts.
type CategoriesGridService struct {
	catalog CatalogReader
}

func (s *CategoriesGridService) Resolve(ctx context.Context, block BlockRecord) (any, error) {
	facets, err := s.catalog.GetFilterFacets(ctx)
	if err != nil {
		return nil, err
	}

	tiles := make([]CategoryTile, 0, len(facets.Genres))
	for _, genre := range facets.Genres {
		res, err := s.catalog.ListProducts(ctx, catalog.ListParams{
			Genres: []string{genre},
			Page:   1,
			Limit:  1,
		})
		if err != nil {
			return nil, err
		}
		tiles = append(tiles, CategoryTile{
			Key:   genre,
			Label: genre,
			Icon:  genre,
			Href:  "/store?genre=" + url.QueryEscape(genre),
			Count: res.Total,
		})
	}
	return map[string]any{"items": tiles}, nil
}

// Assembler coordinates loading active blocks and resolving each through its own service.
type Assembler struct {
	blocks    BlockStore
	resolvers map[string]BlockResolver
}

// NewAssembler builds an Assembler wired with all supported block resolver services.
func NewAssembler(blocks BlockStore, cat CatalogReader) *Assembler {
	return &Assembler{
		blocks: blocks,
		resolvers: map[string]BlockResolver{
			"hero_banner":        &HeroBannerService{catalog: cat},
			"category_strip":     &CategoryStripService{catalog: cat},
			"best_sellers":       &BestSellersService{catalog: cat},
			"deals":              &DealsService{catalog: cat},
			"platform_spotlight": &PlatformSpotlightService{catalog: cat},
			"genre_spotlight":    &GenreSpotlightService{catalog: cat},
			"categories_grid":    &CategoriesGridService{catalog: cat},
		},
	}
}

// Assemble loads active homepage blocks and populates each via its registered service.
func (a *Assembler) Assemble(ctx context.Context) ([]RenderedBlock, error) {
	records, err := a.blocks.ListActiveBlocks(ctx)
	if err != nil {
		return nil, err
	}

	out := make([]RenderedBlock, 0, len(records))
	for _, rec := range records {
		resolver, ok := a.resolvers[rec.Type]
		if !ok {
			continue
		}
		data, err := resolver.Resolve(ctx, rec)
		if err != nil {
			return nil, fmt.Errorf("resolve block %s (%s): %w", rec.Key, rec.Type, err)
		}
		out = append(out, RenderedBlock{
			Key:       rec.Key,
			Type:      rec.Type,
			Title:     rec.Title,
			Subtitle:  rec.Subtitle,
			SortOrder: rec.SortOrder,
			Data:      data,
		})
	}
	return out, nil
}

func parseLimit(raw json.RawMessage, fallback int) int {
	var cfg struct {
		Limit int `json:"limit"`
	}
	if len(raw) > 0 && json.Unmarshal(raw, &cfg) == nil && cfg.Limit > 0 {
		return cfg.Limit
	}
	return fallback
}
