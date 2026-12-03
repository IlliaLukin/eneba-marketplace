import { ShieldCheck, Sparkles, Zap } from 'lucide-react';
import { Link } from 'react-router-dom';
import { usePreferences } from '../../context/preferencesStore';
import { CURRENCIES, LANGUAGES, type CurrencyCode, type LanguageCode } from '../../i18n/translations';

export function Footer() {
  const { language, currency, setLanguage, setCurrency, t } = usePreferences();

  return (
    <footer className="mt-16 border-t border-white/10 bg-[#140633] text-sm text-[#b8add6]">
      <div className="mx-auto grid max-w-[1240px] gap-8 px-5 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-gradient-to-br from-[#fad318] to-[#23c299] font-display text-sm font-black text-[#190740]">
              E
            </span>
            <span className="font-display text-lg font-extrabold text-white">eneba</span>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-[#b8add6]/90">
            {t('footer.tagline')}
          </p>
        </div>

        <div className="space-y-2">
          <h3 className="font-display text-xs font-extrabold uppercase tracking-wider text-white">{t('footer.marketplace')}</h3>
          <ul className="space-y-1.5 text-xs">
            <li>
              <Link to="/" className="hover:text-[#fad318]">{t('footer.homepage')}</Link>
            </li>
            <li>
              <Link to="/store" className="hover:text-[#fad318]">{t('footer.browseAll')}</Link>
            </li>
            <li>
              <Link to="/store?sort=discount_desc" className="hover:text-[#fad318]">{t('nav.topDeals')}</Link>
            </li>
            <li>
              <Link to="/store?genre=Gift%20Card" className="hover:text-[#fad318]">{t('nav.giftCards')}</Link>
            </li>
          </ul>
        </div>

        <div className="space-y-2">
          <h3 className="font-display text-xs font-extrabold uppercase tracking-wider text-white">{t('footer.account')}</h3>
          <ul className="space-y-1.5 text-xs">
            <li>
              <Link to="/orders" className="hover:text-[#fad318]">{t('footer.myOrders')}</Link>
            </li>
            <li>
              <Link to="/login" className="hover:text-[#fad318]">{t('nav.login')}</Link>
            </li>
            <li>
              <Link to="/register" className="hover:text-[#fad318]">{t('nav.register')}</Link>
            </li>
          </ul>
        </div>

        <div className="space-y-2.5 text-xs">
          <h3 className="font-display text-xs font-extrabold uppercase tracking-wider text-white">{t('footer.guarantees')}</h3>
          <p className="flex items-center gap-2">
            <Zap className="h-4 w-4 shrink-0 text-[#fad318]" /> {t('footer.guarantee1')}
          </p>
          <p className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#23c299]" /> {t('footer.guarantee2')}
          </p>
          <p className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 shrink-0 text-[#fad318]" /> {t('footer.guarantee3')}
          </p>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-3 px-5 py-4 text-xs text-[#9385b2]">
          <span>Eneba Marketplace Clone • Go + PostgreSQL (pg_trgm) + React</span>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label={t('nav.language')}
              value={language}
              onChange={(e) => setLanguage(e.target.value as LanguageCode)}
              className="rounded border border-white/15 bg-[#190740] px-2.5 py-1 text-xs font-semibold text-white outline-none focus:border-[#fad318]"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
            <select
              aria-label={t('nav.currency')}
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="rounded border border-white/15 bg-[#190740] px-2.5 py-1 text-xs font-semibold text-[#fad318] outline-none focus:border-[#fad318]"
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} ({c.symbol})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </footer>
  );
}
