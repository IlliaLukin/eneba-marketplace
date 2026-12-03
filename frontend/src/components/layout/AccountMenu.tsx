import {
  ChevronDown,
  LogOut,
  Package,
  RotateCcw,
  ShieldCheck,
  User as UserIcon,
  Wallet,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { User } from '../../api/types';
import { usePreferences } from '../../context/preferencesStore';

interface AccountMenuProps {
  user: User;
  onLogout: () => void;
}

export function AccountMenu({ user, onLogout }: AccountMenuProps) {
  const { t, formatMoney } = usePreferences();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, []);

  const initials = user.name.trim().slice(0, 2).toUpperCase() || 'U';
  const balanceText = formatMoney(user.wallet_balance_cents ?? 0, 'EUR');
  const cashbackText = formatMoney(user.cashback_earned_cents ?? 0, 'EUR');

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Account menu"
        className="inline-flex items-center gap-2 rounded-md border border-white/20 bg-[#190740]/75 px-2.5 py-1.5 text-sm font-bold text-white transition hover:border-[#fad318]"
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#fad318] to-[#23c299] font-display text-xs font-black text-[#190740]">
          {initials}
        </span>
        <span className="hidden max-w-[110px] truncate md:inline">{user.name}</span>
        <span className="rounded bg-[#23c299]/15 px-1.5 py-0.5 text-xs font-extrabold text-[#23c299]">
          {balanceText}
        </span>
        <ChevronDown className={`h-3.5 w-3.5 text-[#b8add6] transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-2 w-72 overflow-hidden rounded-lg border border-white/15 bg-[#190740] shadow-[0_22px_55px_rgba(0,0,0,0.8)]"
        >
          <div className="border-b border-white/10 bg-[#2c0f69] p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#fad318] to-[#23c299] font-display text-base font-black text-[#190740] shadow">
                {initials}
              </div>
              <div className="min-w-0">
                <p className="truncate font-display text-sm font-extrabold text-white">{user.name}</p>
                <p className="truncate text-xs text-[#b8add6]">{user.email}</p>
                <span className="mt-1 inline-flex items-center gap-1 rounded bg-[#23c299]/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#23c299]">
                  <ShieldCheck className="h-3 w-3" />
                  {t('account.verifiedBuyer')}
                </span>
              </div>
            </div>
          </div>

          <div className="py-1.5 text-sm">
            <Link
              to="/account"
              onClick={() => setOpen(false)}
              className="flex items-center gap-3 px-4 py-2.5 font-semibold text-[#dcd8e6] transition hover:bg-[#2c0f69] hover:text-[#fad318]"
            >
              <UserIcon className="h-4 w-4 text-[#b8add6]" />
              <span>{t('account.menuOverview')}</span>
            </Link>

            <Link
              to="/account#wallet"
              onClick={() => setOpen(false)}
              className="flex items-center justify-between px-4 py-2.5 font-semibold text-[#dcd8e6] transition hover:bg-[#2c0f69] hover:text-[#fad318]"
            >
              <span className="flex items-center gap-3">
                <Wallet className="h-4 w-4 text-[#23c299]" />
                <span>{t('account.menuBalance')}</span>
              </span>
              <span className="font-display text-xs font-extrabold text-[#23c299]">{balanceText}</span>
            </Link>

            <Link
              to="/account#wallet"
              onClick={() => setOpen(false)}
              className="flex items-center justify-between px-4 py-2.5 font-semibold text-[#dcd8e6] transition hover:bg-[#2c0f69] hover:text-[#fad318]"
            >
              <span className="flex items-center gap-3">
                <RotateCcw className="h-4 w-4 text-[#84e916]" />
                <span>{t('account.menuCashback')}</span>
              </span>
              <span className="font-display text-xs font-extrabold text-[#84e916]">{cashbackText}</span>
            </Link>

            <Link
              to="/orders"
              onClick={() => setOpen(false)}
              className="flex items-center gap-3 px-4 py-2.5 font-semibold text-[#dcd8e6] transition hover:bg-[#2c0f69] hover:text-[#fad318]"
            >
              <Package className="h-4 w-4 text-[#fad318]" />
              <span>{t('account.menuOrders')}</span>
            </Link>
          </div>

          <div className="border-t border-white/10 p-1.5">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onLogout();
              }}
              className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-semibold text-rose-300 transition hover:bg-rose-500/15 hover:text-rose-200"
            >
              <LogOut className="h-4 w-4" />
              <span>{t('account.menuLogout')}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
