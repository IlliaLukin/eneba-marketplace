import { CheckCircle2, ShoppingCart, Star, Zap } from 'lucide-react';
import type { SellerOffer } from '../../api/types';
import { usePreferences } from '../../context/preferencesStore';

interface OfferRowProps {
  offer: SellerOffer;
  isCheapest?: boolean;
  onAddToCart: (offer: SellerOffer) => void;
  onBuyNow: (offer: SellerOffer) => void;
}

export function OfferRow({ offer, isCheapest = false, onAddToCart, onBuyNow }: OfferRowProps) {
  const { t, formatMoney } = usePreferences();
  const outOfStock = offer.stock_count <= 0;

  return (
    <div
      className={`flex flex-col gap-4 rounded-lg border p-4 transition sm:flex-row sm:items-center sm:justify-between ${
        isCheapest
          ? 'border-[#fad318]/75 bg-[#190740] shadow-[0_0_24px_rgba(250,211,24,0.12)]'
          : 'border-white/12 bg-[#190740]/90 hover:border-white/30'
      }`}
    >
      <div className="flex items-start gap-3.5">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-white/15 bg-[#351183] font-display text-sm font-extrabold text-white">
          {offer.seller.name.slice(0, 2).toUpperCase()}
        </div>

        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display text-base font-bold text-white">{offer.seller.name}</span>
            {offer.seller.verified && (
              <span className="inline-flex items-center gap-1 rounded bg-[#23c299]/15 px-1.5 py-0.5 text-[11px] font-semibold text-[#23c299]">
                <CheckCircle2 className="h-3 w-3" />
                {t('offer.verified')}
              </span>
            )}
            {isCheapest && (
              <span className="rounded bg-[#fad318] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[#190740]">
                {t('offer.bestPrice')}
              </span>
            )}
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#b8add6]">
            <span className="inline-flex items-center gap-1 font-semibold text-white">
              <Star className="h-3.5 w-3.5 fill-[#fad318] text-[#fad318]" />
              {offer.seller.rating.toFixed(2)}
              <span className="font-normal text-[#b8add6]">
                ({offer.seller.reviews_count.toLocaleString()} {t('offer.reviews')})
              </span>
            </span>
            <span className="text-white/25">•</span>
            <span>{offer.edition} {t('offer.edition')}</span>
            <span className="text-white/25">•</span>
            <span className="inline-flex items-center gap-1 text-[#23c299]">
              <Zap className="h-3.5 w-3.5" />
              {outOfStock ? t('offer.soldOut') : `${offer.stock_count} ${t('offer.keysReady')}`}
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 sm:justify-end">
        <div className="text-left sm:text-right">
          <div className="flex items-center gap-2 sm:justify-end">
            {offer.discount_pct > 0 && (
              <span className="rounded bg-[#84e916]/15 px-1.5 py-0.5 text-xs font-extrabold text-[#84e916]">
                -{offer.discount_pct}%
              </span>
            )}
            {offer.original_price_cents > offer.price_cents && (
              <span className="text-xs text-[#b8add6] line-through">
                {formatMoney(offer.original_price_cents, offer.currency)}
              </span>
            )}
          </div>
          <div className="font-display text-2xl font-extrabold text-white">
            {formatMoney(offer.price_cents, offer.currency)}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={outOfStock}
            onClick={() => onAddToCart(offer)}
            className="inline-flex items-center gap-1.5 rounded-md border border-white/25 bg-[#2c0f69] px-3.5 py-2.5 text-sm font-semibold text-white transition hover:border-[#fad318] hover:text-[#fad318] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <ShoppingCart className="h-4 w-4" />
            {t('offer.addToCart')}
          </button>
          <button
            type="button"
            disabled={outOfStock}
            onClick={() => onBuyNow(offer)}
            className="rounded-md bg-[#fad318] px-4 py-2.5 text-sm font-extrabold text-[#190740] transition hover:bg-[#ffe047] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {t('offer.buyNow')}
          </button>
        </div>
      </div>
    </div>
  );
}
