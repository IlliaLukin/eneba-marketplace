import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { CartProvider, useCart } from './CartContext';

function CartHarness() {
  const { items, totalCount, totalCents, addItem, updateQuantity, removeItem, clearCart } = useCart();

  return (
    <div>
      <span data-testid="count">{totalCount}</span>
      <span data-testid="total">{totalCents}</span>
      <button
        type="button"
        onClick={() =>
          addItem(
            {
              offerId: 'offer-1',
              productId: 'prod-1',
              productSlug: 'elden-ring-steam-global',
              productTitle: 'Elden Ring',
              coverUrl: '',
              platform: 'Steam',
              region: 'GLOBAL',
              drm: 'Steam Key',
              edition: 'Standard',
              sellerName: 'PixelVault',
              unitPriceCents: 2499,
              originalPriceCents: 5999,
              currency: 'EUR',
              maxStock: 3,
            },
            1,
          )
        }
      >
        Add Elden Ring
      </button>
      {items.map((i) => (
        <div key={i.offerId}>
          <span>{i.productTitle}</span>
          <button type="button" onClick={() => updateQuantity(i.offerId, i.quantity + 1)}>
            Inc
          </button>
          <button type="button" onClick={() => removeItem(i.offerId)}>
            Remove
          </button>
        </div>
      ))}
      <button type="button" onClick={clearCart}>
        Clear
      </button>
    </div>
  );
}

describe('CartContext', () => {
  it('adds items, respects maxStock, updates totals, and removes/clears', async () => {
    const user = userEvent.setup();
    render(
      <CartProvider>
        <CartHarness />
      </CartProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Add Elden Ring' }));
    expect(screen.getByTestId('count')).toHaveTextContent('1');
    expect(screen.getByTestId('total')).toHaveTextContent('2499');

    await user.click(screen.getByRole('button', { name: 'Inc' }));
    await user.click(screen.getByRole('button', { name: 'Inc' }));
    await user.click(screen.getByRole('button', { name: 'Inc' })); // clamped to maxStock = 3
    expect(screen.getByTestId('count')).toHaveTextContent('3');
    expect(screen.getByTestId('total')).toHaveTextContent('7497');

    await user.click(screen.getByRole('button', { name: 'Remove' }));
    expect(screen.getByTestId('count')).toHaveTextContent('0');

    await user.click(screen.getByRole('button', { name: 'Add Elden Ring' }));
    await user.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.getByTestId('count')).toHaveTextContent('0');
  });
});
