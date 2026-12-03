import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { ProductCard as ProductCardModel } from '../../api/types';
import { ProductCard } from './ProductCard';

const sampleProduct: ProductCardModel = {
  id: 'prod-1',
  slug: 'cyberpunk-2077-steam-global',
  title: 'Cyberpunk 2077',
  platform: 'Steam',
  region: 'GLOBAL',
  drm: 'Steam Key',
  genre: 'RPG',
  cover_url: 'https://example.com/cp2077.jpg',
  release_year: 2020,
  sales_count: 1540,
  min_price_cents: 2699,
  original_price_cents: 5999,
  discount_pct: 55,
  currency: 'EUR',
  offers_count: 3,
  stock_count: 24,
  in_stock: true,
};

describe('ProductCard', () => {
  it('renders product pricing, discount, region, and links to product page', () => {
    render(
      <MemoryRouter>
        <ProductCard product={sampleProduct} />
      </MemoryRouter>,
    );

    expect(screen.getByText('Cyberpunk 2077')).toBeInTheDocument();
    expect(screen.getByText('€26.99')).toBeInTheDocument();
    expect(screen.getByText('€59.99')).toBeInTheDocument();
    expect(screen.getByText('-55%')).toBeInTheDocument();
    expect(screen.getByText('GLOBAL')).toBeInTheDocument();
    expect(screen.getByText('3 offers')).toBeInTheDocument();

    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '/product/cyberpunk-2077-steam-global');
  });

  it('shows Out of stock badge when stock is zero', () => {
    render(
      <MemoryRouter>
        <ProductCard product={{ ...sampleProduct, in_stock: false, stock_count: 0 }} />
      </MemoryRouter>,
    );

    expect(screen.getByText('Out of stock')).toBeInTheDocument();
  });
});
