import { Calendar, CheckCircle2, Globe2, KeyRound, ShieldCheck, ShoppingCart, Star, Tag } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client';
import type { ProductDetail, SellerOffer } from '../api/types';
import { Badge } from '../components/ui/Badge';
import { OfferRow } from '../components/ui/OfferRow';
import { ProductCover } from '../components/ui/ProductCover';
import { useCart } from '../context/CartContext';
import { usePreferences } from '../context/preferencesStore';
import { platformBadgeClasses, regionBadgeClasses } from '../utils/format';

export function ProductPage() {
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  const { addItem, closeCart } = useCart();
  const { t, formatMoney } = usePreferences();

  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getProduct(slug)
      .then((res) => {
        if (active) {
          setProduct(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Product not found');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const toCartPayload = (prod: ProductDetail, offer: SellerOffer) => ({
    offerId: offer.id,
    productId: prod.id,
    productSlug: prod.slug,
    productTitle: prod.title,
    coverUrl: prod.cover_url,
    platform: prod.platform,
    region: prod.region,
    drm: prod.drm,
    edition: offer.edition,
    sellerName: offer.seller.name,
    unitPriceCents: offer.price_cents,
    originalPriceCents: offer.original_price_cents,
    currency: offer.currency,
    maxStock: offer.stock_count,
  });

  const handleAddToCart = (offer: SellerOffer) => {
    if (!product) return;
    addItem(toCartPayload(product, offer), 1);
  };

  const handleBuyNow = (offer: SellerOffer) => {
    if (!product) return;
    addItem(toCartPayload(product, offer), 1);
    closeCart();
    navigate('/checkout');
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-[1240px] px-5 py-10">
        <div className="h-96 animate-pulse rounded-xl bg-[#190740]" />
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-16 text-center">
        <div className="rounded-lg border border-white/15 bg-[#190740] p-10">
          <h1 className="font-display text-2xl font-extrabold text-white">{t('product.notFound')}</h1>
          <p className="mt-2 text-sm text-[#b8add6]">{error ?? t('product.notFoundHint')}</p>
          <Link
            to="/store"
            className="mt-6 inline-block rounded-md bg-[#fad318] px-5 py-2.5 text-sm font-extrabold text-[#190740]"
          >
            {t('product.backToStore')}
          </Link>
        </div>
      </div>
    );
  }

  const featuredOffer = product.offers.find((o) => o.stock_count > 0) ?? product.offers[0] ?? null;

  return (
    <div className="mx-auto max-w-[1240px] space-y-10 px-5 py-8">
      <nav className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#dcd8e6]">
        <Link to="/" className="hover:text-[#fad318]">{t('product.home')}</Link>
        <span>/</span>
        <Link to="/store" className="hover:text-[#fad318]">{t('nav.store')}</Link>
        <span>/</span>
        <Link to={`/store?platform=${encodeURIComponent(product.platform)}`} className="hover:text-[#fad318]">
          {product.platform}
        </Link>
        <span>/</span>
        <span className="text-white">{product.title}</span>
      </nav>

      <section className="grid gap-8 lg:grid-cols-[260px_1fr_340px]">
        <div className="mx-auto w-full max-w-[260px] overflow-hidden rounded-lg border border-white/15 bg-[#190740] shadow-2xl">
          <div className="aspect-[3/4]">
            <ProductCover src={product.cover_url} title={product.title} platform={product.platform} genre={product.genre} />
          </div>
        </div>

        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2.5">
            <Badge className={`rounded ${platformBadgeClasses(product.platform)}`}>{product.platform}</Badge>
            <Badge className="rounded border-white/15 bg-[#190740] text-white">{product.drm}</Badge>
            <Badge className={`rounded border-white/15 bg-[#190740] ${regionBadgeClasses(product.region)}`}>
              {product.region}
            </Badge>
          </div>

          <h1 className="font-display text-3xl font-extrabold text-white sm:text-4xl">{product.title}</h1>

          <p className="text-sm leading-relaxed text-[#dcd8e6]">{product.description}</p>

          <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-3">
            <MetaBox icon={<Globe2 className="h-4 w-4 text-[#23c299]" />} label={t('product.region')} value={product.region} />
            <MetaBox icon={<KeyRound className="h-4 w-4 text-[#fad318]" />} label={t('product.delivery')} value={t('product.deliveryValue')} />
            <MetaBox icon={<Tag className="h-4 w-4 text-[#b8add6]" />} label={t('product.genre')} value={product.genre} />
            <MetaBox icon={<Calendar className="h-4 w-4 text-[#b8add6]" />} label={t('product.releaseYear')} value={String(product.release_year)} />
            <MetaBox icon={<CheckCircle2 className="h-4 w-4 text-[#23c299]" />} label={t('product.verifiedSellers')} value={`${product.offers.length} ${t('card.offers')}`} />
          </div>
        </div>

        <aside className="h-fit rounded-xl border border-[#fad318]/65 bg-gradient-to-b from-[#2c0f69] to-[#190740] p-6 shadow-2xl">
          {featuredOffer ? (
            <>
              <div className="flex items-center justify-between">
                <span className="rounded bg-[#fad318] px-2.5 py-0.5 text-[11px] font-extrabold uppercase text-[#190740]">
                  {t('product.featuredOffer')}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#23c299]">
                  <ShieldCheck className="h-4 w-4" />
                  {featuredOffer.stock_count > 0 ? `${featuredOffer.stock_count} ${t('product.inStock')}` : t('offer.soldOut')}
                </span>
              </div>

              <div className="mt-4">
                <p className="text-xs text-[#b8add6]">
                  {t('product.soldBy')} <strong className="text-white">{featuredOffer.seller.name}</strong> ({featuredOffer.edition})
                </p>
                <div className="mt-1 flex items-center gap-1.5 text-xs text-[#b8add6]">
                  <Star className="h-3.5 w-3.5 fill-[#fad318] text-[#fad318]" />
                  <span className="font-bold text-white">{featuredOffer.seller.rating.toFixed(2)}</span>
                  <span>({featuredOffer.seller.reviews_count.toLocaleString()} {t('offer.reviews')})</span>
                </div>
              </div>

              <div className="mt-5 border-t border-white/10 pt-4">
                <div className="flex items-center gap-2">
                  {featuredOffer.discount_pct > 0 && (
                    <span className="rounded bg-[#84e916]/15 px-2 py-0.5 text-xs font-extrabold text-[#84e916]">
                      -{featuredOffer.discount_pct}%
                    </span>
                  )}
                  {featuredOffer.original_price_cents > featuredOffer.price_cents && (
                    <span className="text-sm text-[#b8add6] line-through">
                      {formatMoney(featuredOffer.original_price_cents, featuredOffer.currency)}
                    </span>
                  )}
                </div>
                <div className="mt-1 font-display text-4xl font-black text-white">
                  {formatMoney(featuredOffer.price_cents, featuredOffer.currency)}
                </div>
              </div>

              <div className="mt-5 space-y-2.5">
                <button
                  type="button"
                  disabled={featuredOffer.stock_count <= 0}
                  onClick={() => handleBuyNow(featuredOffer)}
                  className="w-full rounded-md bg-[#fad318] py-3.5 font-display text-sm font-extrabold text-[#190740] transition hover:bg-[#ffe047] disabled:opacity-45"
                >
                  {t('offer.buyNow')}
                </button>
                <button
                  type="button"
                  disabled={featuredOffer.stock_count <= 0}
                  onClick={() => handleAddToCart(featuredOffer)}
                  className="flex w-full items-center justify-center gap-2 rounded-md border border-white/25 bg-[#190740] py-3 text-sm font-bold text-white transition hover:border-[#fad318] hover:text-[#fad318] disabled:opacity-45"
                >
                  <ShoppingCart className="h-4 w-4" />
                  {t('offer.addToCart')}
                </button>
              </div>
            </>
          ) : (
            <p className="text-sm text-[#b8add6]">{t('product.noOffers')}</p>
          )}
        </aside>
      </section>

      <section className="space-y-4 border-t border-white/15 pt-8">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-white">
            {t('product.compareTitle')} ({product.offers.length})
          </h2>
          <p className="mt-1 text-sm text-[#dcd8e6]">
            {t('product.compareSubtitle')}
          </p>
        </div>

        <div className="space-y-3">
          {product.offers.map((offer, idx) => (
            <OfferRow
              key={offer.id}
              offer={offer}
              isCheapest={idx === 0 && offer.stock_count > 0}
              onAddToCart={handleAddToCart}
              onBuyNow={handleBuyNow}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

function MetaBox({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-lg border border-white/12 bg-[#190740]/90 p-3">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#b8add6]">
        {icon}
        <span>{label}</span>
      </div>
      <div className="mt-1 font-display text-sm font-bold text-white">{value}</div>
    </div>
  );
}
