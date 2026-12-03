import {
  ArrowRight,
  Flame,
  Gift,
  Sparkles,
  Tag,
  Trophy,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import type { CategoryTile, HeroSlide, HomepageBlock, ProductCard as ProductCardModel } from '../api/types';
import { CategoryIcon } from '../components/ui/PlatformIcons';
import { ProductCard } from '../components/ui/ProductCard';
import { ProductCover } from '../components/ui/ProductCover';
import { BlockGridSkeleton } from '../components/ui/Skeleton';
import { usePreferences } from '../context/preferencesStore';
import type { TranslationKey } from '../i18n/translations';
import { platformBadgeClasses } from '../utils/format';

function resolveLocalizedBlockCopy(
  blockKey: string,
  fallbackTitle: string,
  fallbackSubtitle: string,
  language: string,
  t: (k: TranslationKey) => string,
): { title: string; subtitle: string } {
  if (language === 'en') {
    return { title: fallbackTitle, subtitle: fallbackSubtitle };
  }
  const knownKeys = new Set([
    'hero_main',
    'best_sellers',
    'flash_deals',
    'gift_cards_spotlight',
    'steam_spotlight',
    'browse_categories',
  ]);
  if (!knownKeys.has(blockKey)) {
    return { title: fallbackTitle, subtitle: fallbackSubtitle };
  }
  return {
    title: t(`home.block.${blockKey}.title` as TranslationKey),
    subtitle: t(`home.block.${blockKey}.subtitle` as TranslationKey),
  };
}

function HeroBannerBlock({ slides, title, subtitle }: { slides: HeroSlide[]; title: string; subtitle: string }) {
  const { t, formatMoney } = usePreferences();
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    for (const sl of slides) {
      if (sl.cover_url) {
        const img = new window.Image();
        img.src = sl.cover_url;
      }
    }
  }, [slides]);

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [slides.length]);

  if (slides.length === 0) return null;
  const current = slides[activeIndex % slides.length];

  return (
    <section className="overflow-hidden rounded-xl border border-white/15 bg-[#190740] shadow-[0_20px_50px_rgba(10,3,30,0.6)]">
      <div className="relative bg-gradient-to-br from-[#4618ac]/90 via-[#2a0e66] to-[#190740] p-6 sm:p-10">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#b420f7]/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-72 w-72 rounded-full bg-[#23c299]/15 blur-3xl" />

        <div className="relative z-10 grid items-center gap-8 lg:grid-cols-[1.35fr_0.75fr]">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1 rounded-md bg-[#fad318] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#190740]">
                <Sparkles className="h-3.5 w-3.5" />
                {current.badge}
              </span>
              <span className={`rounded-md border px-2.5 py-0.5 text-xs font-bold uppercase ${platformBadgeClasses(current.platform)}`}>
                {current.platform} • {current.region}
              </span>
            </div>

            <p className="mt-4 text-xs font-bold uppercase tracking-widest text-[#b8add6]">{title}</p>
            <h1 className="mt-1 font-display text-3xl font-extrabold leading-tight text-white sm:text-5xl">
              {current.title}
            </h1>
            <p className="mt-2.5 max-w-xl text-base font-medium text-[#dcd8e6] sm:text-lg">{current.headline}</p>
            {subtitle && <p className="mt-1 text-xs text-[#b8add6]">{subtitle}</p>}

            <div className="mt-6 flex flex-wrap items-center gap-6">
              <div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="uppercase tracking-wider text-[#b8add6]">{t('card.from')}</span>
                  {current.original_price_cents > current.min_price_cents && (
                    <span className="text-[#b8add6] line-through">
                      {formatMoney(current.original_price_cents, current.currency)}
                    </span>
                  )}
                  {current.discount_pct > 0 && (
                    <span className="rounded bg-[#84e916]/15 px-1.5 py-0.5 font-extrabold text-[#84e916]">
                      -{current.discount_pct}%
                    </span>
                  )}
                </div>
                <span className="font-display text-3xl font-black text-white sm:text-4xl">
                  {formatMoney(current.min_price_cents, current.currency)}
                </span>
              </div>

              <Link
                to={`/product/${current.slug}`}
                className="inline-flex items-center gap-2 rounded-lg bg-[#fad318] px-7 py-3.5 font-display text-sm font-extrabold text-[#190740] shadow-lg transition hover:bg-[#ffe047]"
              >
                {t('home.viewOffers')}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <Link
            to={`/product/${current.slug}`}
            className="group mx-auto block w-full max-w-[240px] overflow-hidden rounded-lg border border-white/20 bg-[#190740] shadow-2xl transition hover:border-[#fad318]"
          >
            <div className="aspect-[3/4] w-full">
              <ProductCover key={current.slug} src={current.cover_url} title={current.title} platform={current.platform} />
            </div>
          </Link>
        </div>
      </div>

      {slides.length > 1 && (
        <div className="grid grid-cols-2 border-t border-white/10 bg-[#140633] sm:grid-cols-4">
          {slides.map((sl, idx) => {
            const active = idx === activeIndex % slides.length;
            return (
              <button
                key={sl.slug}
                type="button"
                aria-label={`Show ${sl.title}`}
                onClick={() => setActiveIndex(idx)}
                className={`relative flex flex-col items-start justify-center border-r border-white/10 px-4 py-3 text-left transition last:border-r-0 ${
                  active
                    ? 'bg-[#2c0f69] text-white'
                    : 'bg-[#190740]/80 text-[#b8add6] hover:bg-[#2c0f69]/60 hover:text-white'
                }`}
              >
                {active && <span className="absolute inset-x-0 top-0 h-[3px] bg-[#fad318]" />}
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#fad318]">
                  {sl.badge}
                </span>
                <span className="mt-0.5 line-clamp-1 font-display text-xs font-bold sm:text-sm">
                  {sl.title}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

function CategoryStripBlock({ items }: { items: CategoryTile[] }) {
  const { language, t } = usePreferences();
  if (items.length === 0) return null;

  const stripKeys = new Set(['all', 'gift-cards', 'pc', 'deals']);

  return (
    <section aria-label="Quick category links">
      <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-8">
        {items.map((item) => {
          const label =
            language !== 'en' && stripKeys.has(item.key)
              ? t(`home.strip.${item.key}` as TranslationKey)
              : item.label;
          return (
            <Link
              key={item.key}
              to={item.href}
              className="group flex flex-col items-center gap-2 rounded-lg border border-white/10 bg-[#190740]/75 px-2 py-3 text-center transition hover:border-[#fad318]/65 hover:bg-[#2c0f69]"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-md bg-[#351183] text-white transition group-hover:bg-[#fad318] group-hover:text-[#190740]">
                <CategoryIcon iconKey={item.icon || item.key} className="h-5 w-5" />
              </span>
              <span className="line-clamp-1 font-display text-xs font-bold text-[#dcd8e6] transition group-hover:text-[#fad318]">
                {label}
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

function ProductGridBlock({
  blockType,
  title,
  subtitle,
  items,
  platform,
  genre,
}: {
  blockType: 'best_sellers' | 'deals' | 'platform_spotlight' | 'genre_spotlight';
  title: string;
  subtitle: string;
  items: ProductCardModel[];
  platform?: string;
  genre?: string;
}) {
  const { t } = usePreferences();
  if (items.length === 0) return null;

  const seeAllHref =
    blockType === 'deals'
      ? '/store?sort=discount_desc'
      : blockType === 'platform_spotlight' && platform
        ? `/store?platform=${encodeURIComponent(platform)}`
        : blockType === 'genre_spotlight' && genre
          ? `/store?genre=${encodeURIComponent(genre)}`
          : '/store?sort=popular';

  const Icon =
    blockType === 'deals'
      ? Tag
      : blockType === 'genre_spotlight'
        ? Gift
        : blockType === 'platform_spotlight'
          ? Flame
          : Trophy;

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Icon className="h-5 w-5 text-[#fad318]" />
            <h2 className="font-display text-2xl font-extrabold text-white sm:text-[26px]">{title}</h2>
          </div>
          {subtitle && <p className="mt-1 text-sm text-[#b8add6]">{subtitle}</p>}
        </div>

        <Link
          to={seeAllHref}
          className="inline-flex items-center gap-1.5 rounded-md border border-white/20 bg-[#190740]/80 px-4 py-2 font-display text-xs font-extrabold uppercase tracking-wider text-[#fad318] transition hover:border-[#fad318] hover:bg-[#2c0f69]"
        >
          {t('home.seeAll')}
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {items.map((item) => (
          <ProductCard key={item.id} product={item} />
        ))}
      </div>
    </section>
  );
}

function CategoriesGridBlock({
  title,
  subtitle,
  items,
}: {
  title: string;
  subtitle: string;
  items: CategoryTile[];
}) {
  if (items.length === 0) return null;

  return (
    <section className="space-y-5">
      <div>
        <h2 className="font-display text-2xl font-extrabold text-white sm:text-[26px]">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-[#b8add6]">{subtitle}</p>}
      </div>

      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4 lg:grid-cols-7">
        {items.map((cat) => {
          return (
            <Link
              key={cat.key}
              to={cat.href}
              className="group flex h-[126px] flex-col items-center justify-between rounded-lg border border-white/12 bg-[#190740]/85 p-3.5 text-center shadow-lg transition hover:-translate-y-0.5 hover:border-[#fad318]/65 hover:bg-[#2c0f69]"
            >
              <span className="self-end rounded bg-[#351183] px-1.5 py-0.5 text-[11px] font-bold text-[#dcd8e6]">
                {cat.count}
              </span>
              <CategoryIcon iconKey={cat.icon || cat.key} className="h-7 w-7 text-[#23c299] transition group-hover:scale-110 group-hover:text-[#fad318]" />
              <span className="font-display text-xs font-extrabold text-white group-hover:text-[#fad318]">
                {cat.label}
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

export function HomePage() {
  const { language, t } = usePreferences();
  const [blocks, setBlocks] = useState<HomepageBlock[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    let active = true;
    api
      .getHomepage()
      .then((res) => {
        if (active) {
          setBlocks(res.blocks);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load homepage');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [retryTick]);

  return (
    <div className="mx-auto max-w-[1240px] space-y-10 px-5 py-7">
      {loading ? (
        <div className="space-y-10">
          <div className="h-80 w-full animate-pulse rounded-[3px] bg-[#1f0a4d]" />
          <BlockGridSkeleton count={4} />
          <BlockGridSkeleton count={4} />
        </div>
      ) : error ? (
        <div className="rounded-[3px] border border-rose-500/40 bg-[#1f0a4d] p-8 text-center">
          <h2 className="font-display text-xl font-bold text-white">{t('home.loadError')}</h2>
          <p className="mt-2 text-sm text-[#b3aac9]">{error}</p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setError(null);
              setRetryTick((t) => t + 1);
            }}
            className="mt-5 rounded-[2px] bg-[#fad318] px-5 py-2.5 text-sm font-extrabold text-[#1f0a4d]"
          >
            {t('home.tryAgain')}
          </button>
        </div>
      ) : (
        blocks.map((block) => {
          const copy = resolveLocalizedBlockCopy(block.key, block.title, block.subtitle, language, t);
          if (block.type === 'hero_banner') {
            return (
              <HeroBannerBlock
                key={block.key}
                slides={block.data.slides}
                title={copy.title}
                subtitle={copy.subtitle}
              />
            );
          }
          if (block.type === 'category_strip') {
            return <CategoryStripBlock key={block.key} items={block.data.items} />;
          }
          if (block.type === 'categories_grid') {
            return (
              <CategoriesGridBlock
                key={block.key}
                title={copy.title}
                subtitle={copy.subtitle}
                items={block.data.items}
              />
            );
          }
          if (block.type === 'platform_spotlight') {
            return (
              <ProductGridBlock
                key={block.key}
                blockType="platform_spotlight"
                title={copy.title}
                subtitle={copy.subtitle}
                items={block.data.items}
                platform={block.data.platform}
              />
            );
          }
          if (block.type === 'genre_spotlight') {
            return (
              <ProductGridBlock
                key={block.key}
                blockType="genre_spotlight"
                title={copy.title}
                subtitle={copy.subtitle}
                items={block.data.items}
                genre={block.data.genre}
              />
            );
          }
          if (block.type === 'best_sellers' || block.type === 'deals') {
            return (
              <ProductGridBlock
                key={block.key}
                blockType={block.type}
                title={copy.title}
                subtitle={copy.subtitle}
                items={block.data.items}
              />
            );
          }
          return null;
        })
      )}
    </div>
  );
}