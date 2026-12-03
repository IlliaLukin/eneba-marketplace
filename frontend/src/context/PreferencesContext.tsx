import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  translate,
  type CurrencyCode,
  type LanguageCode,
  type TranslationKey,
} from '../i18n/translations';
import { formatPrice, getStoredCurrency, getStoredLanguage } from '../utils/format';
import { PreferencesContext } from './preferencesStore';

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<LanguageCode>(() => getStoredLanguage());
  const [currency, setCurrencyState] = useState<CurrencyCode>(() => getStoredCurrency());

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = useCallback((lang: LanguageCode) => {
    setLanguageState(lang);
    try {
      window.localStorage.setItem('eneba_lang', lang);
    } catch {
      // Ignore storage access errors.
    }
  }, []);

  const setCurrency = useCallback((curr: CurrencyCode) => {
    setCurrencyState(curr);
    try {
      window.localStorage.setItem('eneba_currency', curr);
    } catch {
      // Ignore storage access errors.
    }
  }, []);

  const t = useCallback((key: TranslationKey) => translate(language, key), [language]);

  const formatMoney = useCallback(
    (cents: number, sourceCurrency = 'EUR') => formatPrice(cents, sourceCurrency, currency),
    [currency],
  );

  const value = useMemo(
    () => ({
      language,
      currency,
      setLanguage,
      setCurrency,
      t,
      formatMoney,
    }),
    [language, currency, setLanguage, setCurrency, t, formatMoney],
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}
