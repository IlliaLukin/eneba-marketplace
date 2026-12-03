import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { SellerOffer } from '../../api/types';
import { OfferRow } from './OfferRow';

const sampleOffer: SellerOffer = {
  id: 'offer-1',
  price_cents: 2499,
  original_price_cents: 5999,
  discount_pct: 58,
  currency: 'EUR',
  edition: 'Standard',
  stock_count: 8,
  seller: {
    id: 'sel-1',
    name: 'PixelVault',
    slug: 'pixelvault',
    rating: 4.96,
    reviews_count: 18420,
    verified: true,
  },
};

describe('OfferRow', () => {
  it('displays seller details and triggers cart/buy handlers', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn();
    const onBuy = vi.fn();

    render(<OfferRow offer={sampleOffer} isCheapest onAddToCart={onAdd} onBuyNow={onBuy} />);

    expect(screen.getByText('PixelVault')).toBeInTheDocument();
    expect(screen.getByText('Best price')).toBeInTheDocument();
    expect(screen.getByText('€24.99')).toBeInTheDocument();
    expect(screen.getByText('8 keys ready')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /add to cart/i }));
    expect(onAdd).toHaveBeenCalledWith(sampleOffer);

    await user.click(screen.getByRole('button', { name: /buy now/i }));
    expect(onBuy).toHaveBeenCalledWith(sampleOffer);
  });

  it('disables actions when offer is sold out', () => {
    render(
      <OfferRow
        offer={{ ...sampleOffer, stock_count: 0 }}
        onAddToCart={vi.fn()}
        onBuyNow={vi.fn()}
      />,
    );

    expect(screen.getByText('Sold out')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /add to cart/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /buy now/i })).toBeDisabled();
  });
});
