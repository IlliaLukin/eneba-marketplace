package catalog

import (
	"context"
	"errors"
	"fmt"
	"math"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

var ErrProductNotFound = errors.New("product not found")

// Store queries catalog products, offers, facets, and fuzzy search on PostgreSQL.
type Store struct {
	pool *pgxpool.Pool
}

// NewStore returns a PostgreSQL-backed catalog Store.
func NewStore(pool *pgxpool.Pool) *Store {
	return &Store{pool: pool}
}

const productSummaryCTE = `
WITH offer_stats AS (
	SELECT
		o.id AS offer_id,
		o.product_id,
		o.price_cents,
		o.original_price_cents,
		o.currency,
		COUNT(dk.id) FILTER (WHERE dk.status = 'available')::int AS stock_count
	FROM offers o
	LEFT JOIN digital_keys dk ON dk.offer_id = o.id
	WHERE o.is_active = true
	GROUP BY o.id
),
product_pricing AS (
	SELECT DISTINCT ON (os.product_id)
		os.product_id,
		os.price_cents AS min_price_cents,
		os.original_price_cents,
		os.currency,
		CASE
			WHEN os.original_price_cents > 0
			THEN ((os.original_price_cents - os.price_cents) * 100) / os.original_price_cents
			ELSE 0
		END AS discount_pct
	FROM offer_stats os
	ORDER BY os.product_id, (os.stock_count > 0) DESC, os.price_cents ASC
),
product_stock AS (
	SELECT
		os.product_id,
		COUNT(*)::int AS offers_count,
		COALESCE(SUM(os.stock_count), 0)::int AS stock_count
	FROM offer_stats os
	GROUP BY os.product_id
)
`

// ListProducts returns filtered, sorted, and paginated products.
func (s *Store) ListProducts(ctx context.Context, params ListParams) (ListResult, error) {
	if params.Page < 1 {
		params.Page = 1
	}
	if params.Limit < 1 || params.Limit > 48 {
		params.Limit = 12
	}

	whereSQL, whereArgs := buildWhereClause(params)
	orderSQL, orderArgs := buildOrderClause(params, len(whereArgs)+1)

	countQuery := productSummaryCTE + `
		SELECT COUNT(*)
		FROM products p
		JOIN product_pricing pp ON pp.product_id = p.id
		JOIN product_stock ps ON ps.product_id = p.id
	` + whereSQL

	var total int
	if err := s.pool.QueryRow(ctx, countQuery, whereArgs...).Scan(&total); err != nil {
		return ListResult{}, fmt.Errorf("count products: %w", err)
	}

	queryArgs := make([]any, 0, len(whereArgs)+len(orderArgs)+2)
	queryArgs = append(queryArgs, whereArgs...)
	queryArgs = append(queryArgs, orderArgs...)
	limitPos := len(queryArgs) + 1
	offsetPos := len(queryArgs) + 2
	offset := (params.Page - 1) * params.Limit
	queryArgs = append(queryArgs, params.Limit, offset)

	listQuery := productSummaryCTE + fmt.Sprintf(`
		SELECT
			p.id::text, p.slug, p.title, p.platform, p.region, p.drm, p.genre,
			p.cover_url, p.release_year, p.sales_count,
			pp.min_price_cents, pp.original_price_cents, pp.discount_pct, pp.currency,
			ps.offers_count, ps.stock_count, (ps.stock_count > 0) AS in_stock
		FROM products p
		JOIN product_pricing pp ON pp.product_id = p.id
		JOIN product_stock ps ON ps.product_id = p.id
		%s
		%s
		LIMIT $%d OFFSET $%d
	`, whereSQL, orderSQL, limitPos, offsetPos)

	rows, err := s.pool.Query(ctx, listQuery, queryArgs...)
	if err != nil {
		return ListResult{}, fmt.Errorf("list products: %w", err)
	}
	defer rows.Close()

	items := make([]ProductCard, 0, params.Limit)
	for rows.Next() {
		var c ProductCard
		if err := rows.Scan(
			&c.ID, &c.Slug, &c.Title, &c.Platform, &c.Region, &c.DRM, &c.Genre,
			&c.CoverURL, &c.ReleaseYear, &c.SalesCount,
			&c.MinPriceCents, &c.OriginalPriceCents, &c.DiscountPct, &c.Currency,
			&c.OffersCount, &c.StockCount, &c.InStock,
		); err != nil {
			return ListResult{}, fmt.Errorf("scan product card: %w", err)
		}
		items = append(items, c)
	}
	if err := rows.Err(); err != nil {
		return ListResult{}, err
	}

	totalPages := int(math.Ceil(float64(total) / float64(params.Limit)))
	if totalPages == 0 {
		totalPages = 1
	}

	return ListResult{
		Items:      items,
		Total:      total,
		Page:       params.Page,
		Limit:      params.Limit,
		TotalPages: totalPages,
	}, nil
}

// Search performs typo-tolerant and partial-name search using PostgreSQL pg_trgm.
func (s *Store) Search(ctx context.Context, query string, limit int) ([]ProductCard, error) {
	clean := strings.TrimSpace(query)
	if clean == "" {
		return []ProductCard{}, nil
	}
	if limit < 1 || limit > 24 {
		limit = 8
	}

	res, err := s.ListProducts(ctx, ListParams{
		Query: clean,
		Sort:  "relevance",
		Page:  1,
		Limit: limit,
	})
	if err != nil {
		return nil, err
	}
	return res.Items, nil
}

// GetFilterFacets returns available filter values and min/max prices from the catalog.
func (s *Store) GetFilterFacets(ctx context.Context) (FilterFacets, error) {
	facets := FilterFacets{
		Platforms: []string{},
		Regions:   []string{},
		Genres:    []string{},
	}

	loadDistinct := func(col string) ([]string, error) {
		rows, err := s.pool.Query(ctx, fmt.Sprintf(`SELECT DISTINCT %s FROM products ORDER BY %s ASC`, col, col))
		if err != nil {
			return nil, err
		}
		defer rows.Close()
		var out []string
		for rows.Next() {
			var v string
			if err := rows.Scan(&v); err != nil {
				return nil, err
			}
			out = append(out, v)
		}
		return out, rows.Err()
	}

	var err error
	if facets.Platforms, err = loadDistinct("platform"); err != nil {
		return facets, err
	}
	if facets.Regions, err = loadDistinct("region"); err != nil {
		return facets, err
	}
	if facets.Genres, err = loadDistinct("genre"); err != nil {
		return facets, err
	}

	err = s.pool.QueryRow(ctx, `
		SELECT COALESCE(MIN(price_cents), 0), COALESCE(MAX(price_cents), 0)
		FROM offers
		WHERE is_active = true
	`).Scan(&facets.MinPriceCents, &facets.MaxPriceCents)
	if err != nil {
		return facets, err
	}

	return facets, nil
}

// GetProductBySlug fetches product metadata along with all active seller offers.
func (s *Store) GetProductBySlug(ctx context.Context, slug string) (ProductDetail, error) {
	var p ProductDetail
	err := s.pool.QueryRow(ctx, `
		SELECT id::text, slug, title, description, platform, region, drm, genre, cover_url, release_year, sales_count
		FROM products
		WHERE slug = $1
	`, slug).Scan(
		&p.ID, &p.Slug, &p.Title, &p.Description, &p.Platform, &p.Region, &p.DRM, &p.Genre,
		&p.CoverURL, &p.ReleaseYear, &p.SalesCount,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return ProductDetail{}, ErrProductNotFound
		}
		return ProductDetail{}, fmt.Errorf("fetch product %s: %w", slug, err)
	}

	rows, err := s.pool.Query(ctx, `
		SELECT
			o.id::text,
			o.price_cents,
			o.original_price_cents,
			CASE
				WHEN o.original_price_cents > 0
				THEN ((o.original_price_cents - o.price_cents) * 100) / o.original_price_cents
				ELSE 0
			END AS discount_pct,
			o.currency,
			o.edition,
			COUNT(dk.id) FILTER (WHERE dk.status = 'available')::int AS stock_count,
			sel.id::text,
			sel.name,
			sel.slug,
			sel.rating::float8,
			sel.reviews_count,
			sel.verified
		FROM offers o
		JOIN sellers sel ON sel.id = o.seller_id
		LEFT JOIN digital_keys dk ON dk.offer_id = o.id
		WHERE o.product_id = $1::uuid AND o.is_active = true
		GROUP BY o.id, sel.id
		ORDER BY (COUNT(dk.id) FILTER (WHERE dk.status = 'available') > 0) DESC, o.price_cents ASC, sel.rating DESC
	`, p.ID)
	if err != nil {
		return ProductDetail{}, fmt.Errorf("fetch product offers: %w", err)
	}
	defer rows.Close()

	p.Offers = []SellerOffer{}
	for rows.Next() {
		var offer SellerOffer
		if err := rows.Scan(
			&offer.ID, &offer.PriceCents, &offer.OriginalPriceCents, &offer.DiscountPct,
			&offer.Currency, &offer.Edition, &offer.StockCount,
			&offer.Seller.ID, &offer.Seller.Name, &offer.Seller.Slug,
			&offer.Seller.Rating, &offer.Seller.ReviewsCount, &offer.Seller.Verified,
		); err != nil {
			return ProductDetail{}, fmt.Errorf("scan offer: %w", err)
		}
		p.Offers = append(p.Offers, offer)
	}
	if err := rows.Err(); err != nil {
		return ProductDetail{}, err
	}

	return p, nil
}

func escapeILIKE(raw string) string {
	replacer := strings.NewReplacer(
		`\`, `\\`,
		`%`, `\%`,
		`_`, `\_`,
	)
	return replacer.Replace(raw)
}

func buildWhereClause(params ListParams) (string, []any) {
	var clauses []string
	var args []any

	if q := strings.TrimSpace(params.Query); q != "" {
		escaped := escapeILIKE(q)
		args = append(args, escaped)
		escIdx := len(args)

		if len([]rune(q)) == 1 {
			// Single-character search focuses on title-start and word-start prefixes.
			clauses = append(clauses, fmt.Sprintf(`(
				p.title ILIKE $%d || '%%' ESCAPE '\'
				OR p.title ILIKE '%% ' || $%d || '%%' ESCAPE '\'
				OR p.title ILIKE '%%-' || $%d || '%%' ESCAPE '\'
				OR p.title ILIKE '%%:' || $%d || '%%' ESCAPE '\'
			)`, escIdx, escIdx, escIdx, escIdx))
		} else {
			args = append(args, q)
			rawIdx := len(args)
			clauses = append(clauses, fmt.Sprintf(`(
				p.title ILIKE '%%' || $%d || '%%' ESCAPE '\'
				OR word_similarity($%d, p.title) >= 0.28
				OR similarity($%d, p.title) >= 0.16
			)`, escIdx, rawIdx, rawIdx))
		}
	}

	if len(params.Platforms) > 0 {
		args = append(args, params.Platforms)
		clauses = append(clauses, fmt.Sprintf(`p.platform = ANY($%d)`, len(args)))
	}
	if len(params.Regions) > 0 {
		args = append(args, params.Regions)
		clauses = append(clauses, fmt.Sprintf(`p.region = ANY($%d)`, len(args)))
	}
	if len(params.Genres) > 0 {
		args = append(args, params.Genres)
		clauses = append(clauses, fmt.Sprintf(`p.genre = ANY($%d)`, len(args)))
	}
	if params.MinPriceCents != nil {
		args = append(args, *params.MinPriceCents)
		clauses = append(clauses, fmt.Sprintf(`pp.min_price_cents >= $%d`, len(args)))
	}
	if params.MaxPriceCents != nil {
		args = append(args, *params.MaxPriceCents)
		clauses = append(clauses, fmt.Sprintf(`pp.min_price_cents <= $%d`, len(args)))
	}
	if params.InStockOnly {
		clauses = append(clauses, `ps.stock_count > 0`)
	}

	if len(clauses) == 0 {
		return "", args
	}
	return "WHERE " + strings.Join(clauses, " AND "), args
}

func buildOrderClause(params ListParams, nextArgIdx int) (string, []any) {
	q := strings.TrimSpace(params.Query)
	if (params.Sort == "" || params.Sort == "relevance") && q != "" {
		escaped := escapeILIKE(q)
		escIdx := nextArgIdx
		rawIdx := nextArgIdx + 1
		return fmt.Sprintf(`ORDER BY (
			CASE
				WHEN p.title ILIKE $%d || '%%' ESCAPE '\' THEN 5.0
				WHEN p.title ILIKE '%% ' || $%d || '%%' ESCAPE '\'
					OR p.title ILIKE '%%-' || $%d || '%%' ESCAPE '\'
					OR p.title ILIKE '%%:' || $%d || '%%' ESCAPE '\' THEN 3.5
				WHEN p.title ILIKE '%%' || $%d || '%%' ESCAPE '\' THEN 2.0
				ELSE 0.0
			END
			+ word_similarity($%d, p.title) * 2.0
			+ similarity($%d, p.title)
		) DESC, p.sales_count DESC`, escIdx, escIdx, escIdx, escIdx, escIdx, rawIdx, rawIdx), []any{escaped, q}
	}

	switch params.Sort {
	case "price_asc":
		return "ORDER BY pp.min_price_cents ASC, p.sales_count DESC", nil
	case "price_desc":
		return "ORDER BY pp.min_price_cents DESC, p.sales_count DESC", nil
	case "discount_desc":
		return "ORDER BY pp.discount_pct DESC, p.sales_count DESC", nil
	case "newest":
		return "ORDER BY p.release_year DESC, p.sales_count DESC", nil
	default:
		return "ORDER BY p.sales_count DESC, pp.min_price_cents ASC", nil
	}
}
