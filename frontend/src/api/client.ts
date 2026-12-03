import type {
  AccountOverviewResponse,
  AuthResponse,
  CatalogListResponse,
  FilterFacets,
  HomepageBlock,
  Order,
  PaymentMethod,
  ProductCard,
  ProductDetail,
  TopUpResponse,
  User,
} from './types';

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') ?? '';
export const TOKEN_STORAGE_KEY = 'eneba_auth_token';

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE}${path}`, { ...init, headers });
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;

  if (!response.ok) {
    throw new ApiError(
      response.status,
      data?.code ?? 'request_failed',
      data?.error ?? `Request failed with status ${response.status}`,
    );
  }

  return data as T;
}

export interface ProductQueryParams {
  q?: string;
  platform?: string[];
  region?: string[];
  genre?: string[];
  minPrice?: string;
  maxPrice?: string;
  inStock?: boolean;
  sort?: string;
  page?: number;
  limit?: number;
}

export const api = {
  getHomepage(): Promise<{ blocks: HomepageBlock[] }> {
    return request('/api/homepage');
  },

  getFilterFacets(): Promise<FilterFacets> {
    return request('/api/products/filters');
  },

  listProducts(params: ProductQueryParams = {}, signal?: AbortSignal): Promise<CatalogListResponse> {
    const sp = new URLSearchParams();
    if (params.q) sp.set('q', params.q);
    if (params.platform?.length) sp.set('platform', params.platform.join(','));
    if (params.region?.length) sp.set('region', params.region.join(','));
    if (params.genre?.length) sp.set('genre', params.genre.join(','));
    if (params.minPrice) sp.set('min_price', params.minPrice);
    if (params.maxPrice) sp.set('max_price', params.maxPrice);
    if (params.inStock) sp.set('in_stock', 'true');
    if (params.sort) sp.set('sort', params.sort);
    if (params.page) sp.set('page', String(params.page));
    if (params.limit) sp.set('limit', String(params.limit));
    const qs = sp.toString();
    return request(`/api/products${qs ? `?${qs}` : ''}`, { signal });
  },

  search(query: string, limit = 8, signal?: AbortSignal): Promise<{ query: string; items: ProductCard[] }> {
    const sp = new URLSearchParams({ q: query, limit: String(limit) });
    return request(`/api/search?${sp.toString()}`, { signal });
  },

  getProduct(slug: string): Promise<ProductDetail> {
    return request(`/api/products/${encodeURIComponent(slug)}`);
  },

  register(payload: { email: string; name: string; password: string }): Promise<AuthResponse> {
    return request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }): Promise<AuthResponse> {
    return request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  me(): Promise<{ user: User }> {
    return request('/api/auth/me');
  },

  checkout(payload: {
    items: Array<{ offer_id: string; quantity: number }>;
    payment_method: PaymentMethod;
  }): Promise<{ order: Order }> {
    return request('/api/checkout', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  listOrders(): Promise<{ orders: Order[] }> {
    return request('/api/orders');
  },

  getOrder(id: string): Promise<{ order: Order }> {
    return request(`/api/orders/${encodeURIComponent(id)}`);
  },

  getAccountOverview(): Promise<AccountOverviewResponse> {
    return request('/api/account/overview');
  },

  topUpWallet(amountCents: number): Promise<TopUpResponse> {
    return request('/api/account/wallet/topup', {
      method: 'POST',
      body: JSON.stringify({ amount_cents: amountCents }),
    });
  },
};
