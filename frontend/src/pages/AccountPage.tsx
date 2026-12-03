import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  KeyRound,
  Package,
  PlusCircle,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, api } from '../api/client';
import type { AccountOverviewResponse } from '../api/types';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/preferencesStore';
import { formatPrice } from '../utils/format';

const QUICK_TOPUP_CENTS = [1000, 2500, 5000, 10000];

export function AccountPage() {
  const { refreshUser } = useAuth();
  const { currency, t, formatMoney } = usePreferences();

  const [overview, setOverview] = useState<AccountOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [customEur, setCustomEur] = useState('25');
  const [toppingUp, setToppingUp] = useState(false);
  const [topUpFeedback, setTopUpFeedback] = useState<string | null>(null);
  const [topUpError, setTopUpError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getAccountOverview()
      .then((res) => {
        if (active) {
          setOverview(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load profile overview');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleTopUp = async (amountCents: number) => {
    setTopUpError(null);
    setTopUpFeedback(null);
    setToppingUp(true);
    try {
      const res = await api.topUpWallet(amountCents);
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              user: { ...prev.user, wallet_balance_cents: res.wallet_balance_cents },
              transactions: [res.transaction, ...prev.transactions].slice(0, 15),
            }
          : prev,
      );
      await refreshUser();
      setTopUpFeedback(t('account.topUpSuccess'));
    } catch (err) {
      setTopUpError(err instanceof ApiError ? err.message : 'Top-up failed');
    } finally {
      setToppingUp(false);
    }
  };

  const handleCustomSubmit = (e: FormEvent) => {
    e.preventDefault();
    const eur = Number.parseFloat(customEur);
    if (Number.isNaN(eur)) {
      setTopUpError('Please enter a valid EUR amount between 5 and 500');
      return;
    }
    void handleTopUp(Math.round(eur * 100));
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-[1240px] space-y-6 px-5 py-8">
        <div className="h-36 animate-pulse rounded-lg bg-[#190740]" />
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="h-72 animate-pulse rounded-lg bg-[#190740]" />
          <div className="h-72 animate-pulse rounded-lg bg-[#190740]" />
        </div>
      </div>
    );
  }

  if (error || !overview) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-16 text-center">
        <div className="rounded-lg border border-rose-500/40 bg-[#190740] p-8">
          <p className="font-display text-lg font-bold text-white">{error ?? 'Failed to load profile'}</p>
        </div>
      </div>
    );
  }

  const { user, stats, recent_orders, transactions } = overview;
  const initials = user.name.trim().slice(0, 2).toUpperCase() || 'U';
  const joinedDate = new Date(user.created_at).toLocaleDateString();

  return (
    <div className="mx-auto max-w-[1240px] space-y-8 px-5 py-8">
      <section className="rounded-xl border border-white/15 bg-gradient-to-r from-[#2c0f69] via-[#190740] to-[#190740] p-6 shadow-xl sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#fad318] to-[#23c299] font-display text-2xl font-black text-[#190740] shadow-lg">
              {initials}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">{user.name}</h1>
                <span className="inline-flex items-center gap-1 rounded bg-[#23c299]/15 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#23c299]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {t('account.verifiedBuyer')}
                </span>
              </div>
              <p className="mt-0.5 text-sm text-[#dcd8e6]">{user.email}</p>
              <p className="mt-1 text-xs text-[#b8add6]">
                {t('account.memberSince')}: {joinedDate}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 sm:gap-4">
            <StatPill icon={<Package className="h-4 w-4 text-[#fad318]" />} label={t('account.statsOrders')} value={String(stats.orders_count)} />
            <StatPill icon={<KeyRound className="h-4 w-4 text-[#23c299]" />} label={t('account.statsKeys')} value={String(stats.keys_count)} />
            <StatPill icon={<RotateCcw className="h-4 w-4 text-[#84e916]" />} label={t('account.statsCashback')} value={formatMoney(user.cashback_earned_cents, 'EUR')} />
          </div>
        </div>
      </section>

      <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
        <section id="wallet" className="space-y-6 rounded-xl border border-white/15 bg-[#190740] p-6 shadow-xl">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-5">
            <div>
              <div className="flex items-center gap-2">
                <Wallet className="h-5 w-5 text-[#23c299]" />
                <h2 className="font-display text-xl font-extrabold text-white">{t('account.walletTitle')}</h2>
              </div>
              <p className="mt-1 text-xs text-[#b8add6]">{t('account.walletSubtitle')}</p>
            </div>

            <div className="text-left sm:text-right">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[#b8add6]">
                {t('account.availableBalance')}
              </span>
              <span className="font-display text-3xl font-black text-[#23c299]">
                {formatMoney(user.wallet_balance_cents, 'EUR')}
              </span>
              {currency !== 'EUR' && (
                <span className="block text-[11px] text-[#b8add6]">
                  ({formatPrice(user.wallet_balance_cents, 'EUR', 'EUR')} EUR)
                </span>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-[#b8add6]">
              {t('account.quickTopUp')}
            </p>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {QUICK_TOPUP_CENTS.map((cents) => (
                <button
                  key={cents}
                  type="button"
                  disabled={toppingUp}
                  onClick={() => handleTopUp(cents)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-md border border-white/20 bg-[#2c0f69] px-3 py-2.5 font-display text-sm font-extrabold text-white transition hover:border-[#fad318] hover:text-[#fad318] disabled:opacity-45"
                >
                  <PlusCircle className="h-4 w-4 text-[#23c299]" />
                  <span>+{formatMoney(cents, 'EUR')}</span>
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleCustomSubmit} className="flex flex-wrap items-end gap-3 border-t border-white/10 pt-5">
            <div className="min-w-[180px] flex-1">
              <label htmlFor="custom-topup-eur" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#b8add6]">
                {t('account.customAmount')}
              </label>
              <input
                id="custom-topup-eur"
                type="number"
                min="5"
                max="500"
                step="1"
                value={customEur}
                onChange={(e) => setCustomEur(e.target.value)}
                className="w-full rounded-md border border-white/20 bg-[#2c0f69] px-3.5 py-2.5 text-sm font-bold text-white outline-none focus:border-[#fad318]"
              />
            </div>
            <button
              type="submit"
              disabled={toppingUp}
              className="inline-flex items-center gap-2 rounded-md bg-[#fad318] px-5 py-2.5 font-display text-sm font-extrabold text-[#190740] transition hover:bg-[#ffe047] disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              {t('account.topUpButton')}
            </button>
          </form>

          {topUpFeedback && (
            <div className="rounded-md border border-[#23c299]/40 bg-[#23c299]/10 px-3.5 py-2.5 text-xs font-semibold text-[#63e3c2]">
              {topUpFeedback}
            </div>
          )}
          {topUpError && (
            <div role="alert" className="rounded-md border border-rose-500/40 bg-rose-950/60 px-3.5 py-2.5 text-xs text-rose-200">
              {topUpError}
            </div>
          )}

          <div className="border-t border-white/10 pt-5">
            <h3 className="mb-3 font-display text-sm font-extrabold uppercase tracking-wider text-white">
              {t('account.txTitle')}
            </h3>
            {transactions.length === 0 ? (
              <p className="rounded-md border border-white/10 bg-[#2c0f69]/50 p-4 text-xs text-[#b8add6]">
                {t('account.txEmpty')}
              </p>
            ) : (
              <div className="divide-y divide-white/10 rounded-md border border-white/10 bg-[#2c0f69]/45">
                {transactions.map((tx) => {
                  const positive = tx.amount_cents >= 0;
                  const typeLabel = t(`account.txType.${tx.type}`);
                  return (
                    <div key={tx.id} className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                            tx.type === 'cashback'
                              ? 'bg-[#84e916]/15 text-[#84e916]'
                              : positive
                                ? 'bg-[#23c299]/15 text-[#23c299]'
                                : 'bg-white/10 text-[#dcd8e6]'
                          }`}
                        >
                          {positive ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-bold text-white">
                            {typeLabel} • <span className="font-normal text-[#dcd8e6]">{tx.description}</span>
                          </p>
                          <p className="text-[11px] text-[#b8add6]">
                            {new Date(tx.created_at).toLocaleString()}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 font-display text-sm font-extrabold ${
                          tx.type === 'cashback'
                            ? 'text-[#84e916]'
                            : positive
                              ? 'text-[#23c299]'
                              : 'text-white'
                        }`}
                      >
                        {positive ? '+' : '-'}
                        {formatMoney(Math.abs(tx.amount_cents), 'EUR')}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        <section className="h-fit space-y-5 rounded-xl border border-white/15 bg-[#190740] p-6 shadow-xl">
          <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div className="flex items-center gap-2">
              <Package className="h-5 w-5 text-[#fad318]" />
              <h2 className="font-display text-xl font-extrabold text-white">{t('account.recentOrdersTitle')}</h2>
            </div>
            <Link
              to="/orders"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#fad318] hover:underline"
            >
              {t('account.viewAllOrders')}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {recent_orders.length === 0 ? (
            <div className="rounded-lg border border-white/10 bg-[#2c0f69]/50 p-6 text-center">
              <p className="text-sm text-[#b8add6]">{t('account.noOrders')}</p>
              <Link
                to="/store"
                className="mt-4 inline-block rounded-md bg-[#fad318] px-4 py-2 text-xs font-extrabold text-[#190740]"
              >
                {t('orders.browseStore')}
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {recent_orders.map((ord) => (
                <Link
                  key={ord.id}
                  to={`/orders/${ord.id}`}
                  className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#2c0f69]/65 p-4 transition hover:border-[#fad318]/60"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-[#23c299]/20 px-1.5 py-0.5 text-[10px] font-extrabold uppercase text-[#23c299]">
                        {ord.status}
                      </span>
                      <span className="font-mono text-xs text-white">{ord.payment_ref}</span>
                    </div>
                    <p className="mt-1 text-xs text-[#b8add6]">
                      {ord.items_count} {t('orders.qty')} • {new Date(ord.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="font-display text-base font-extrabold text-white">
                      {formatMoney(ord.total_cents, ord.currency)}
                    </span>
                    <span className="block text-[11px] font-bold text-[#fad318]">{t('orders.receipt')} →</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function StatPill({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-lg border border-white/12 bg-[#2c0f69]/75 px-3.5 py-2.5 text-center sm:px-4">
      <div className="flex items-center justify-center gap-1.5 text-[11px] font-semibold text-[#b8add6]">
        {icon}
        <span className="hidden sm:inline">{label}</span>
      </div>
      <div className="mt-1 font-display text-base font-extrabold text-white sm:text-lg">{value}</div>
    </div>
  );
}
