import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { LanguageCurrencySwitcher } from '../components/layout/LanguageCurrencySwitcher';
import { PreferencesProvider } from './PreferencesContext';
import { usePreferences } from './preferencesStore';

function PriceAndTextProbe() {
  const { language, currency, t, formatMoney } = usePreferences();
  return (
    <div>
      <span data-testid="lang">{language}</span>
      <span data-testid="curr">{currency}</span>
      <span data-testid="store-label">{t('nav.store')}</span>
      <span data-testid="price-label">{formatMoney(1000, 'EUR')}</span>
      <LanguageCurrencySwitcher />
    </div>
  );
}

describe('PreferencesProvider and LanguageCurrencySwitcher', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('switches across Lithuanian, German, Polish, Ukrainian, English and currencies', async () => {
    const user = userEvent.setup();
    render(
      <PreferencesProvider>
        <PriceAndTextProbe />
      </PreferencesProvider>,
    );

    expect(screen.getByTestId('store-label')).toHaveTextContent('Store');
    expect(screen.getByTestId('price-label')).toHaveTextContent('€10.00');

    await user.click(screen.getByRole('button', { name: /language & currency/i }));

    await user.click(screen.getByRole('button', { name: /lietuvių/i }));
    expect(screen.getByTestId('lang')).toHaveTextContent('lt');
    expect(screen.getByTestId('store-label')).toHaveTextContent('Parduotuvė');

    await user.click(screen.getByRole('button', { name: /deutsch/i }));
    expect(screen.getByTestId('store-label')).toHaveTextContent('Shop');

    await user.click(screen.getByRole('button', { name: /polski/i }));
    expect(screen.getByTestId('store-label')).toHaveTextContent('Sklep');

    await user.click(screen.getByRole('button', { name: /українська/i }));
    expect(screen.getByTestId('store-label')).toHaveTextContent('Магазин');

    await user.click(screen.getByRole('button', { name: /USD/i }));
    expect(screen.getByTestId('curr')).toHaveTextContent('USD');
    expect(screen.getByTestId('price-label')).toHaveTextContent('$10.80');

    await user.click(screen.getByRole('button', { name: /PLN/i }));
    expect(screen.getByTestId('price-label')).toHaveTextContent('43.00 zł');

    await user.click(screen.getByRole('button', { name: /UAH/i }));
    expect(screen.getByTestId('price-label')).toHaveTextContent('445.00 ₴');
  });
});
