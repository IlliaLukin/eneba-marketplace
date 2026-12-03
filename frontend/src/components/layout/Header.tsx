import { ShoppingCart, Store, User as UserIcon } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { usePreferences } from '../../context/preferencesStore';
import { AccountMenu } from './AccountMenu';
import { LanguageCurrencySwitcher } from './LanguageCurrencySwitcher';
import { SearchBar } from './SearchBar';

const PLATFORM_LINKS = ['Steam', 'PlayStation', 'Xbox', 'Nintendo'];

export function Header() {
  const { user, logout } = useAuth();
  const { totalCount, openCart } = useCart();
  const { t } = usePreferences();

  return (
    <header className="sticky top-0 z-40 border-b border-white/15 bg-[#4618ac] shadow-[0_6px_25px_rgba(12,3,36,0.45)]">
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-3 px-5 py-3 lg:flex-nowrap lg:gap-4">
        <div className="flex shrink-0 items-center gap-4">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-gradient-to-br from-[#fad318] to-[#23c299] font-display text-lg font-black text-[#190740] shadow">
              E
            </span>
            <span className="font-display text-2xl font-extrabold tracking-tight text-white">
              eneba
            </span>
          </Link>

          <NavLink
            to="/store"
            className={({ isActive }) =>
              `hidden items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-bold transition md:inline-flex ${
                isActive ? 'bg-[#190740]/80 text-[#fad318]' : 'text-white/90 hover:bg-white/10'
              }`
            }
          >
            <Store className="h-4 w-4" />
            {t('nav.store')}
          </NavLink>
        </div>

        <div className="order-3 w-full min-w-0 lg:order-2 lg:w-auto lg:flex-1 lg:px-2">
          <SearchBar />
        </div>

        <div className="order-2 flex shrink-0 items-center gap-2 lg:order-3">
          <LanguageCurrencySwitcher align="right" />

          <button
            type="button"
            onClick={openCart}
            aria-label="Open shopping cart"
            className="relative inline-flex items-center gap-2 rounded-md border border-white/20 bg-[#190740]/65 px-3 py-2 text-sm font-bold text-white transition hover:border-[#fad318]"
          >
            <ShoppingCart className="h-4.5 w-4.5 text-[#fad318]" />
            <span className="hidden sm:inline">{t('nav.cart')}</span>
            {totalCount > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#fad318] px-1.5 text-[11px] font-extrabold text-[#190740]">
                {totalCount}
              </span>
            )}
          </button>

          {user ? (
            <AccountMenu user={user} onLogout={logout} />
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 rounded-md border border-white/25 px-3 py-2 text-sm font-bold text-white transition hover:bg-white/10"
              >
                <UserIcon className="h-4 w-4" />
                <span>{t('nav.login')}</span>
              </Link>
              <Link
                to="/register"
                className="hidden rounded-md bg-[#fad318] px-3.5 py-2 text-sm font-extrabold text-[#190740] transition hover:bg-[#ffe047] sm:inline-flex"
              >
                {t('nav.register')}
              </Link>
            </div>
          )}
        </div>
      </div>

      <nav className="border-t border-white/10 bg-[#351183]/90">
        <div className="mx-auto flex max-w-[1240px] items-center gap-1 overflow-x-auto px-5 py-1.5 text-xs font-semibold text-[#dcd8e6]">
          <Link to="/store" className="shrink-0 rounded-md px-2.5 py-1 transition hover:bg-[#190740]/70 hover:text-[#fad318]">
            {t('nav.allProducts')}
          </Link>
          {PLATFORM_LINKS.map((platform) => (
            <Link
              key={platform}
              to={`/store?platform=${encodeURIComponent(platform)}`}
              className="shrink-0 rounded-md px-2.5 py-1 transition hover:bg-[#190740]/70 hover:text-[#fad318]"
            >
              {platform}
            </Link>
          ))}
          <Link
            to="/store?genre=Gift%20Card"
            className="shrink-0 rounded-md px-2.5 py-1 transition hover:bg-[#190740]/70 hover:text-[#fad318]"
          >
            {t('nav.giftCards')}
          </Link>
          <Link
            to="/store?sort=discount_desc"
            className="shrink-0 rounded-md px-2.5 py-1 font-bold text-[#84e916] transition hover:bg-[#190740]/70"
          >
            {t('nav.topDeals')}
          </Link>
        </div>
      </nav>
    </header>
  );
}
