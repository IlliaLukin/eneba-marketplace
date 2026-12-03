import { CreditCard, Lock, RotateCcw, ShieldCheck, Trash2, Wallet } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError, api } from '../api/client';
import type { PaymentMethod } from '../api/types';
import { ProductCover } from '../components/ui/ProductCover';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { usePreferences } from '../context/preferencesStore';
import { formatPrice } from '../utils/format';

export function CheckoutPage() {
  const { user, refreshUser } = useAuth();
  const { items, totalCents, removeItem, clearCart } = useCart();
  const { currency, t, formatMoney } = usePreferences();
  const navigate = useNavigate();

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const paymentMethods: Array<{ id: PaymentMethod; title: string; subtitle: string }> = [
    { id: 'card', title: t('checkout.pm.card.title'), subtitle: t('checkout.pm.card.subtitle') },
    { id: 'wallet', title: t('checkout.pm.wallet.title'), subtitle: t('checkout.pm.wallet.subtitle') },
    { id: 'paypal_test', title: t('checkout.pm.paypal.title'), subtitle: t('checkout.pm.paypal.subtitle') },
  ];

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-16 text-center">
        <div className="rounded-lg border border-white/15 bg-[#190740] p-10">
          <h1 className="font-display text-2xl font-extrabold text-white">{t('cart.emptyTitle')}</h1>
          <p className="mt-2 text-sm text-[#b8add6]">
            {t('cart.emptyHint')}
          </p>
          <Link
            to="/store"
            className="mt-6 inline-block rounded-md bg-[#fad318] px-6 py-3 text-sm font-extrabold text-[#190740]"
          >
            {t('orders.browseStore')}
          </Link>
        </div>
      </div>
    );
  }

  const walletBalanceCents = user?.wallet_balance_cents ?? 0;
  const walletInsufficient = paymentMethod === 'wallet' && walletBalanceCents < totalCents;
  const cashbackCents = Math.floor((totalCents * 5) / 100);

  const handlePlaceOrder = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await api.checkout({
        items: items.map((i) => ({ offer_id: i.offerId, quantity: i.quantity })),
        payment_method: paymentMethod,
      });
      await refreshUser().catch(() => {});
      clearCart();
      navigate(`/orders/${res.order.id}?new=1`, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Checkout failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1240px] px-5 py-8">
      <div className="mb-6">
        <h1 className="font-display text-3xl font-extrabold text-white">{t('checkout.title')}</h1>
        <p className="mt-1 text-sm text-[#dcd8e6]">
          {t('checkout.subtitle')}
        </p>
      </div>

      <form onSubmit={handlePlaceOrder} className="grid gap-8 lg:grid-cols-[1.35fr_0.95fr]">
        <div className="space-y-6">
          <section className="rounded-lg border border-white/15 bg-[#190740] p-6">
            <h2 className="mb-4 font-display text-lg font-bold text-white">{t('checkout.itemsTitle')} ({items.length})</h2>
            <div className="space-y-3">
              {items.map((item) => (
                <div
                  key={item.offerId}
                  className="flex items-center justify-between gap-4 rounded-md border border-white/10 bg-[#2c0f69]/85 p-3.5"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <div className="h-16 w-12 shrink-0 overflow-hidden rounded bg-[#190740]">
                      <ProductCover src={item.coverUrl} title={item.productTitle} platform={item.platform} />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-bold text-white">{item.productTitle}</p>
                      <p className="text-xs text-[#b8add6]">
                        {item.platform} • {item.region} • {item.sellerName}
                      </p>
                      <p className="mt-0.5 text-xs text-[#23c299]">{t('orders.qty')}: {item.quantity}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-display text-base font-extrabold text-white">
                      {formatMoney(item.unitPriceCents * item.quantity, item.currency)}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeItem(item.offerId)}
                      aria-label={`Remove ${item.productTitle}`}
                      className="rounded p-1.5 text-white/45 hover:bg-white/10 hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-lg border border-white/15 bg-[#190740] p-6">
            <h2 className="mb-4 font-display text-lg font-bold text-white">{t('checkout.paymentTitle')}</h2>
            <div className="space-y-3">
              {paymentMethods.map((pm) => {
                const selected = paymentMethod === pm.id;
                return (
                  <label
                    key={pm.id}
                    className={`flex cursor-pointer items-center gap-3.5 rounded-md border p-4 transition ${
                      selected
                        ? 'border-[#fad318] bg-[#351183]'
                        : 'border-white/12 bg-[#2c0f69]/80 hover:border-white/25'
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment_method"
                      value={pm.id}
                      checked={selected}
                      onChange={() => setPaymentMethod(pm.id)}
                      className="h-4 w-4 accent-[#fad318]"
                    />
                    {pm.id === 'card' ? (
                      <CreditCard className="h-5 w-5 text-[#fad318]" />
                    ) : (
                      <Wallet className="h-5 w-5 text-[#23c299]" />
                    )}
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold text-white">{pm.title}</span>
                        {pm.id === 'wallet' && (
                          <span
                            className={`text-xs font-extrabold ${
                              walletBalanceCents >= totalCents ? 'text-[#23c299]' : 'text-amber-300'
                            }`}
                          >
                            {t('checkout.walletAvailable')}: {formatMoney(walletBalanceCents, 'EUR')}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#b8add6]">{pm.subtitle}</div>
                    </div>
                  </label>
                );
              })}
            </div>

            {walletInsufficient && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-400/45 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
                <span>{t('checkout.walletInsufficient')}</span>
                <Link
                  to="/account#wallet"
                  className="shrink-0 rounded bg-[#fad318] px-3 py-1.5 font-extrabold text-[#190740] hover:bg-[#ffe047]"
                >
                  {t('checkout.walletTopUpLink')}
                </Link>
              </div>
            )}
          </section>
        </div>

        <aside className="h-fit rounded-xl border border-[#fad318]/60 bg-[#190740] p-6 shadow-2xl">
          <h2 className="font-display text-lg font-bold text-white">{t('checkout.summary')}</h2>

          <div className="mt-4 space-y-2.5 border-b border-white/10 pb-4 text-sm">
            <div className="flex justify-between text-[#b8add6]">
              <span>{t('checkout.subtotal')}</span>
              <span className="font-semibold text-white">{formatMoney(totalCents, 'EUR')}</span>
            </div>
            <div className="flex justify-between text-[#b8add6]">
              <span>{t('checkout.serviceFee')}</span>
              <span className="font-semibold text-[#23c299]">{formatMoney(0, 'EUR')} ({t('checkout.free')})</span>
            </div>
          </div>

          <div className="mt-4 flex items-baseline justify-between">
            <span className="font-display text-base font-bold text-white">{t('checkout.total')}</span>
            <span className="font-display text-3xl font-black text-white">{formatMoney(totalCents, 'EUR')}</span>
          </div>
          {currency !== 'EUR' && (
            <p className="mt-1 text-right text-xs text-[#b8add6]">
              {t('checkout.baseEurNote')}: {formatPrice(totalCents, 'EUR', 'EUR')}
            </p>
          )}

          {cashbackCents > 0 && (
            <div className="mt-4 flex items-center justify-between gap-2 rounded-md border border-[#84e916]/30 bg-[#84e916]/10 px-3 py-2 text-xs">
              <span className="flex items-center gap-1.5 text-[#dcd8e6]">
                <RotateCcw className="h-3.5 w-3.5 text-[#84e916]" />
                {t('checkout.cashbackNotice')}
              </span>
              <span className="shrink-0 font-display font-extrabold text-[#84e916]">
                +{formatMoney(cashbackCents, 'EUR')}
              </span>
            </div>
          )}

          {error && (
            <div role="alert" className="mt-4 rounded-md border border-rose-500/40 bg-rose-950/60 px-3.5 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || walletInsufficient}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-md bg-[#fad318] py-3.5 font-display text-sm font-extrabold text-[#190740] transition hover:bg-[#ffe047] disabled:opacity-50"
          >
            <Lock className="h-4 w-4" />
            {submitting ? t('checkout.processing') : `${t('checkout.payAndGet')} (${formatMoney(totalCents, 'EUR')})`}
          </button>

          <p className="mt-4 flex items-center gap-2 text-xs text-[#b8add6]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#23c299]" />
            {t('checkout.testNotice')}
          </p>
        </aside>
      </form>
    </div>
  );
}
