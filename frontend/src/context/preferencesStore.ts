import { createContext, useContext } from 'react';
import {
  translate,
  type CurrencyCode,
  type LanguageCode,
  type TranslationKey,
} from '../i18n/translations';
import { formatPrice } from '../utils/format';

export interface PreferencesContextValue {
  language: LanguageCode;
  currency: CurrencyCode;
  setLanguage: (lang: LanguageCode) => void;
  setCurrency: (curr: CurrencyCode) => void;
  t: (key: TranslationKey) => string;
  formatMoney: (cents: number, sourceCurrency?: string) => string;
}

const defaultValue: PreferencesContextValue = {
  language: 'en',
  currency: 'EUR',
  setLanguage: () => {},
  setCurrency: () => {},
  t: (key) => translate('en', key),
  formatMoney: (cents, sourceCurrency = 'EUR') => formatPrice(cents, sourceCurrency, 'EUR'),
};

export const PreferencesContext = createContext<PreferencesContextValue>(defaultValue);

export function usePreferences(): PreferencesContextValue {
  return useContext(PreferencesContext);
}
