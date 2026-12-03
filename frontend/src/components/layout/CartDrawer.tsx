import { Lock, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { usePreferences } from '../../context/preferencesStore';
import { ProductCover } from '../ui/ProductCover';

export function CartDrawer() {
  const { items, isOpen, totalCount, totalCents, closeCart, updateQuantity, removeItem } = useCart();
  const { user } = useAuth();
  const { t, formatMoney } = usePreferences();
  const navigate = useNavigate();

  if (!isOpen) return null;

  const handleCheckout = () => {
    closeCart();
    navigate('/checkout');
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/65 backdrop-blur-xs"
        onClick={closeCart}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-label="Shopping cart"
        className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-white/15 bg-[#190740] text-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/10 bg-[#2c0f69] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#fad318]" />
            <h2 className="font-display text-lg font-bold">
              {t('cart.title')} <span className="text-sm font-normal text-[#b8add6]">({totalCount})</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={closeCart}
            aria-label="Close cart"
            className="rounded-md p-1.5 text-[#b8add6] transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <ShoppingBag className="mb-3 h-12 w-12 text-white/25" />
              <p className="font-display text-lg font-bold">{t('cart.emptyTitle')}</p>
              <p className="mt-1 text-sm text-[#b8add6]">
                {t('cart.emptyHint')}
              </p>
              <Link
                to="/store"
                onClick={closeCart}
                className="mt-5 rounded-md bg-[#fad318] px-5 py-2.5 text-sm font-extrabold text-[#190740] hover:bg-[#ffe047]"
              >
                {t('cart.exploreStore')}
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((item) => (
                <div
                  key={item.offerId}
                  className="flex gap-3 rounded-lg border border-white/10 bg-[#2c0f69]/85 p-3"
                >
                  <div className="h-20 w-14 shrink-0 overflow-hidden rounded bg-[#190740]">
                    <ProductCover src={item.coverUrl} title={item.productTitle} platform={item.platform} />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          to={`/product/${item.productSlug}`}
                          onClick={closeCart}
                          className="line-clamp-1 font-display text-sm font-bold text-white hover:text-[#fad318]"
                        >
                          {item.productTitle}
                        </Link>
                        <p className="mt-0.5 text-xs text-[#b8add6]">
                          {item.platform} • {item.region} • {item.sellerName}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.offerId)}
                        aria-label={`Remove ${item.productTitle}`}
                        className="rounded p-1 text-white/45 hover:bg-white/10 hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-2 flex items-center justify-between">
                      <div className="inline-flex items-center rounded-md border border-white/15 bg-[#190740]">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.offerId, item.quantity - 1)}
                          aria-label="Decrease quantity"
                          className="px-2 py-1 text-[#b8add6] hover:text-white"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="px-2.5 text-xs font-bold">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.offerId, item.quantity + 1)}
                          aria-label="Increase quantity"
                          disabled={item.quantity >= Math.min(item.maxStock || 10, 10)}
                          className="px-2 py-1 text-[#b8add6] hover:text-white disabled:opacity-35"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <span className="font-display text-base font-extrabold text-white">
                        {formatMoney(item.unitPriceCents * item.quantity, item.currency)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-white/10 bg-[#2c0f69] p-5">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm text-[#b8add6]">{t('cart.total')}</span>
              <span className="font-display text-2xl font-extrabold text-white">
                {formatMoney(totalCents, 'EUR')}
              </span>
            </div>
            {!user && (
              <p className="mb-3 flex items-center gap-1.5 text-xs text-[#b8add6]">
                <Lock className="h-3.5 w-3.5 text-[#fad318]" />
                {t('cart.signInRequired')}
              </p>
            )}
            <button
              type="button"
              onClick={handleCheckout}
              className="w-full rounded-md bg-[#fad318] py-3 font-display text-sm font-extrabold text-[#190740] transition hover:bg-[#ffe047]"
            >
              {user ? t('cart.proceed') : t('cart.signInAndCheckout')}
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
