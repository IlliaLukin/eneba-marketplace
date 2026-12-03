import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { User } from '../../api/types';
import { AccountMenu } from './AccountMenu';

const sampleUser: User = {
  id: 'u-1',
  email: 'alex@example.com',
  name: 'Alex',
  wallet_balance_cents: 4250,
  cashback_earned_cents: 325,
  created_at: '2026-12-01T10:00:00Z',
};

describe('AccountMenu', () => {
  it('opens dropdown, shows wallet balance & cashback, links to profile/orders, and triggers logout', async () => {
    const user = userEvent.setup();
    const onLogout = vi.fn();

    render(
      <MemoryRouter>
        <AccountMenu user={sampleUser} onLogout={onLogout} />
      </MemoryRouter>,
    );

    const trigger = screen.getByRole('button', { name: /account menu/i });
    expect(trigger).toHaveTextContent('€42.50');

    await user.click(trigger);

    expect(screen.getByText('alex@example.com')).toBeInTheDocument();
    expect(screen.getByText('€3.25')).toBeInTheDocument();

    const overviewLink = screen.getByRole('link', { name: /profile overview/i });
    expect(overviewLink).toHaveAttribute('href', '/account');

    const ordersLink = screen.getByRole('link', { name: /orders & keys/i });
    expect(ordersLink).toHaveAttribute('href', '/orders');

    await user.click(screen.getByRole('button', { name: /log out/i }));
    expect(onLogout).toHaveBeenCalledTimes(1);
  });
});
