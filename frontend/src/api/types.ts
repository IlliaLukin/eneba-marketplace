export interface ProductCard {
  id: string;
  slug: string;
  title: string;
  platform: string;
  region: string;
  drm: string;
  genre: string;
  cover_url: string;
  release_year: number;
  sales_count: number;
  min_price_cents: number;
  original_price_cents: number;
  discount_pct: number;
  currency: string;
  offers_count: number;
  stock_count: number;
  in_stock: boolean;
}

export interface SellerInfo {
  id: string;
  name: string;
  slug: string;
  rating: number;
  reviews_count: number;
  verified: boolean;
}

export interface SellerOffer {
  id: string;
  price_cents: number;
  original_price_cents: number;
  discount_pct: number;
  currency: string;
  edition: string;
  stock_count: number;
  seller: SellerInfo;
}

export interface ProductDetail {
  id: string;
  slug: string;
  title: string;
  description: string;
  platform: string;
  region: string;
  drm: string;
  genre: string;
  cover_url: string;
  release_year: number;
  sales_count: number;
  offers: SellerOffer[];
}

export interface FilterFacets {
  platforms: string[];
  regions: string[];
  genres: string[];
  min_price_cents: number;
  max_price_cents: number;
}

export interface CatalogListResponse {
  items: ProductCard[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}

export interface HeroSlide {
  slug: string;
  badge: string;
  headline: string;
  cta: string;
  title: string;
  platform: string;
  region: string;
  cover_url: string;
  min_price_cents: number;
  original_price_cents: number;
  discount_pct: number;
  currency: string;
}

export interface CategoryTile {
  key: string;
  label: string;
  icon: string;
  href: string;
  count: number;
}

export type HomepageBlock =
  | {
      key: string;
      type: 'hero_banner';
      title: string;
      subtitle: string;
      sort_order: number;
      data: { slides: HeroSlide[] };
    }
  | {
      key: string;
      type: 'category_strip' | 'categories_grid';
      title: string;
      subtitle: string;
      sort_order: number;
      data: { items: CategoryTile[] };
    }
  | {
      key: string;
      type: 'best_sellers' | 'deals';
      title: string;
      subtitle: string;
      sort_order: number;
      data: { items: ProductCard[] };
    }
  | {
      key: string;
      type: 'platform_spotlight';
      title: string;
      subtitle: string;
      sort_order: number;
      data: { platform: string; items: ProductCard[] };
    }
  | {
      key: string;
      type: 'genre_spotlight';
      title: string;
      subtitle: string;
      sort_order: number;
      data: { genre: string; items: ProductCard[] };
    };

export interface User {
  id: string;
  email: string;
  name: string;
  wallet_balance_cents: number;
  cashback_earned_cents: number;
  created_at: string;
}

export interface WalletTransaction {
  id: string;
  type: 'topup' | 'purchase' | 'cashback';
  amount_cents: number;
  description: string;
  order_id?: string | null;
  created_at: string;
}

export interface AccountStats {
  orders_count: number;
  keys_count: number;
}

export interface RecentOrderSummary {
  id: string;
  status: string;
  total_cents: number;
  currency: string;
  payment_method: string;
  payment_ref: string;
  items_count: number;
  created_at: string;
}

export interface AccountOverviewResponse {
  user: User;
  stats: AccountStats;
  recent_orders: RecentOrderSummary[];
  transactions: WalletTransaction[];
}

export interface TopUpResponse {
  wallet_balance_cents: number;
  transaction: WalletTransaction;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export type PaymentMethod = 'card' | 'wallet' | 'paypal_test';

export interface OrderItem {
  id: string;
  offer_id: string;
  product_id: string;
  seller_id: string;
  quantity: number;
  unit_price_cents: number;
  product_title: string;
  platform: string;
  region: string;
  seller_name: string;
  keys: string[];
}

export interface Order {
  id: string;
  status: string;
  total_cents: number;
  currency: string;
  payment_method: string;
  payment_ref: string;
  created_at: string;
  items: OrderItem[];
}

export interface CartItem {
  offerId: string;
  productId: string;
  productSlug: string;
  productTitle: string;
  coverUrl: string;
  platform: string;
  region: string;
  drm: string;
  edition: string;
  sellerName: string;
  unitPriceCents: number;
  originalPriceCents: number;
  currency: string;
  quantity: number;
  maxStock: number;
}
