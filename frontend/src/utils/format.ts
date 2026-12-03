import {
  CURRENCIES,
  getCurrencyOption,
  type CurrencyCode,
  type LanguageCode,
} from '../i18n/translations';

const CURRENCY_RATES: Record<string, number> = Object.fromEntries(
  CURRENCIES.map((c) => [c.code, c.rateFromEur]),
);

export function convertCents(
  cents: number,
  fromCurrency = 'EUR',
  toCurrency: CurrencyCode = 'EUR',
): number {
  const fromRate = CURRENCY_RATES[fromCurrency.toUpperCase()] ?? 1;
  const toRate = CURRENCY_RATES[toCurrency] ?? 1;
  if (fromRate === toRate) return cents;
  return Math.round((cents / fromRate) * toRate);
}

export function formatPrice(
  cents: number,
  sourceCurrency = 'EUR',
  displayCurrency?: CurrencyCode,
): string {
  const target: CurrencyCode =
    displayCurrency ??
    ((['EUR', 'USD', 'GBP', 'PLN', 'UAH'].includes(sourceCurrency.toUpperCase())
      ? sourceCurrency.toUpperCase()
      : 'EUR') as CurrencyCode);

  const converted = convertCents(cents, sourceCurrency, target);
  const opt = getCurrencyOption(target);
  const amount = (converted / 100).toFixed(2);
  return opt.symbolAfter ? `${amount} ${opt.symbol}` : `${opt.symbol}${amount}`;
}

export function toEurDisplayValue(displayAmount: number, currency: CurrencyCode): number {
  const rate = getCurrencyOption(currency).rateFromEur;
  if (rate <= 0) return displayAmount;
  return displayAmount / rate;
}

export function platformBadgeClasses(platform: string): string {
  switch (platform.toLowerCase()) {
    case 'steam':
      return 'bg-[#1b2838] text-[#66c0f4] border-[#66c0f4]/30';
    case 'playstation':
      return 'bg-[#003791]/70 text-[#9ec5ff] border-[#4c8bf5]/40';
    case 'xbox':
      return 'bg-[#107c10]/60 text-[#9bf00b] border-[#9bf00b]/35';
    case 'nintendo':
      return 'bg-[#e60012]/70 text-white border-[#ff6b78]/40';
    default:
      return 'bg-[#4618ac]/60 text-[#e1d5ff] border-white/20';
  }
}

export function regionBadgeClasses(region: string): string {
  switch (region.toUpperCase()) {
    case 'GLOBAL':
      return 'text-[#23c299]';
    case 'EUROPE':
      return 'text-[#63e3c2]';
    default:
      return 'text-[#fad318]';
  }
}

export function getStoredLanguage(): LanguageCode {
  try {
    const raw = window.localStorage.getItem('eneba_lang');
    if (raw === 'en' || raw === 'lt' || raw === 'de' || raw === 'pl' || raw === 'uk') {
      return raw;
    }
  } catch {
    // Ignore storage access errors.
  }
  return 'en';
}

export function getStoredCurrency(): CurrencyCode {
  try {
    const raw = window.localStorage.getItem('eneba_currency');
    if (raw === 'EUR' || raw === 'USD' || raw === 'GBP' || raw === 'PLN' || raw === 'UAH') {
      return raw;
    }
  } catch {
    // Ignore storage access errors.
  }
  return 'EUR';
}
