import { ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { ProductCard as ProductCardModel } from '../../api/types';
import { usePreferences } from '../../context/preferencesStore';
import { platformBadgeClasses, regionBadgeClasses } from '../../utils/format';
import { Badge } from './Badge';
import { ProductCover } from './ProductCover';

interface ProductCardProps {
  product: ProductCardModel;
}

export function ProductCard({ product }: ProductCardProps) {
  const { t, formatMoney } = usePreferences();
  return (
    <Link
      to={`/product/${product.slug}`}
      className="group flex flex-col overflow-hidden rounded-lg border border-white/12 bg-[#190740] shadow-[0_8px_22px_rgba(10,2,30,0.45)] transition-all duration-200 hover:-translate-y-1 hover:border-[#fad318]/80 hover:shadow-[0_14px_30px_rgba(10,2,30,0.7)]"
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-gradient-to-b from-[#2c0f69] to-[#3c1395]">
        <ProductCover src={product.cover_url} title={product.title} platform={product.platform} genre={product.genre} />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#190740] via-[#190740]/50 to-transparent" />

        {!product.in_stock && (
          <span className="absolute right-2.5 top-2.5 rounded bg-rose-600/95 px-2 py-0.5 text-[11px] font-bold uppercase text-white">
            {t('card.outOfStock')}
          </span>
        )}

        <div className="absolute inset-x-2.5 bottom-2 flex items-center justify-between gap-2">
          <Badge className={`rounded ${platformBadgeClasses(product.platform)}`}>{product.platform}</Badge>
          <span className="truncate text-[11px] font-semibold text-white/80">{product.drm}</span>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between p-3.5">
        <div>
          <h3 className="line-clamp-2 font-display text-[14px] font-bold leading-snug text-white transition group-hover:text-[#fad318]">
            {product.title}
          </h3>
          <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider">
            <span className={regionBadgeClasses(product.region)}>{product.region}</span>
            <span className="text-white/25">•</span>
            <span className="text-[#b8add6]">{product.genre}</span>
          </div>
        </div>

        <div className="mt-3.5 border-t border-white/10 pt-2.5">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-[#b8add6]">{t('card.from')}</span>
            {product.original_price_cents > product.min_price_cents && (
              <span className="text-[#b8add6] line-through">
                {formatMoney(product.original_price_cents, product.currency)}
              </span>
            )}
            {product.discount_pct > 0 && (
              <span className="rounded bg-[#84e916]/15 px-1.5 py-0.5 text-[11px] font-extrabold text-[#84e916]">
                -{product.discount_pct}%
              </span>
            )}
          </div>

          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="font-display text-[21px] font-extrabold leading-tight text-white">
              {formatMoney(product.min_price_cents, product.currency)}
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#23c299]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span>
                {product.offers_count} {product.offers_count === 1 ? t('card.offer') : t('card.offers')}
              </span>
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
