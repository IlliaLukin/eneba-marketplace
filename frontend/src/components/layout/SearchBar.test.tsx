import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../api/client';
import type { ProductCard } from '../../api/types';
import { SearchBar } from './SearchBar';

vi.mock('../../api/client', () => ({
  api: {
    search: vi.fn(),
  },
}));

const mockSearch = vi.mocked(api.search);

const sampleSuggestions: ProductCard[] = [
  {
    id: 'p1',
    slug: 'elden-ring-steam-global',
    title: 'Elden Ring',
    platform: 'Steam',
    region: 'GLOBAL',
    drm: 'Steam Key',
    genre: 'RPG',
    cover_url: 'https://example.com/elden.jpg',
    release_year: 2022,
    sales_count: 1890,
    min_price_cents: 2279,
    original_price_cents: 5999,
    discount_pct: 62,
    currency: 'EUR',
    offers_count: 4,
    stock_count: 32,
    in_stock: true,
  },
  {
    id: 'p2',
    slug: 'skyrim-special-edition-steam-global',
    title: 'The Elder Scrolls V: Skyrim Special Edition',
    platform: 'Steam',
    region: 'GLOBAL',
    drm: 'Steam Key',
    genre: 'RPG',
    cover_url: 'https://example.com/skyrim.jpg',
    release_year: 2016,
    sales_count: 2340,
    min_price_cents: 1439,
    original_price_cents: 3999,
    discount_pct: 64,
    currency: 'EUR',
    offers_count: 4,
    stock_count: 32,
    in_stock: true,
  },
];

function renderSearchBar() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<SearchBar />} />
        <Route path="/product/:slug" element={<div>Product Detail Route</div>} />
        <Route path="/store" element={<div>Store Results Route</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('SearchBar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('triggers prefix suggestions from the very first letter and highlights matched characters', async () => {
    mockSearch.mockResolvedValueOnce({ query: 'e', items: sampleSuggestions });
    renderSearchBar();

    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: 'e' } });

    await waitFor(() => {
      expect(mockSearch).toHaveBeenCalledWith('e', 6, expect.any(AbortSignal));
      expect(screen.getByRole('listbox')).toBeInTheDocument();
    });

    const marks = screen.getAllByText((_, el) => el?.tagName.toLowerCase() === 'mark');
    expect(marks[0]).toHaveTextContent('E');
  });

  it('navigates suggestions with ArrowDown/ArrowUp and opens selected product on Enter', async () => {
    mockSearch.mockResolvedValueOnce({ query: 'el', items: sampleSuggestions });
    renderSearchBar();

    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: 'el' } });

    await waitFor(() => {
      expect(screen.getAllByRole('option')).toHaveLength(2);
    });

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(screen.getAllByRole('option')[1]).toHaveAttribute('aria-selected', 'true');

    fireEvent.keyDown(input, { key: 'Enter' });

    await waitFor(() => {
      expect(screen.getByText('Product Detail Route')).toBeInTheDocument();
    });
  });

  it('closes dropdown on Escape and submits unhighlighted query to /store', async () => {
    mockSearch.mockResolvedValueOnce({ query: 'cyb', items: sampleSuggestions });
    renderSearchBar();

    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: 'cyb' } });

    await waitFor(() => {
      expect(screen.getByRole('listbox')).toBeInTheDocument();
    });

    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

    fireEvent.submit(input.closest('form')!);
    await waitFor(() => {
      expect(screen.getByText('Store Results Route')).toBeInTheDocument();
    });
  });
});
