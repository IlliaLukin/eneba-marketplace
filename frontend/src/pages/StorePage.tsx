import { ChevronLeft, ChevronRight, Search, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import type { CatalogListResponse, FilterFacets } from '../api/types';
import { ProductCard } from '../components/ui/ProductCard';
import { BlockGridSkeleton } from '../components/ui/Skeleton';
import { usePreferences } from '../context/preferencesStore';
import { getCurrencyOption, type TranslationKey } from '../i18n/translations';
import { toEurDisplayValue } from '../utils/format';

function parseCSVParam(raw: string | null): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

const SORT_VALUES = ['popular', 'price_asc', 'price_desc', 'discount_desc', 'newest'] as const;

export function StorePage() {
  const { currency, t, formatMoney } = usePreferences();
  const currencySymbol = getCurrencyOption(currency).symbol;
  const [searchParams, setSearchParams] = useSearchParams();
  const [facets, setFacets] = useState<FilterFacets | null>(null);
  const [catalog, setCatalog] = useState<CatalogListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const q = searchParams.get('q') ?? '';
  const platforms = parseCSVParam(searchParams.get('platform'));
  const regions = parseCSVParam(searchParams.get('region'));
  const genres = parseCSVParam(searchParams.get('genre'));
  const minPrice = searchParams.get('min_price') ?? '';
  const maxPrice = searchParams.get('max_price') ?? '';
  const inStockOnly = searchParams.get('in_stock') === 'true';
  const sort = searchParams.get('sort') ?? (q ? 'relevance' : 'popular');
  const page = Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1);

  useEffect(() => {
    let active = true;
    api
      .getFilterFacets()
      .then((res) => {
        if (active) setFacets(res);
      })
      .catch(() => {
        // Facets are progressive; catalog still loads if facets fail.
      });
    return () => {
      active = false;
    };
  }, []);

  const searchKey = searchParams.toString();

  useEffect(() => {
    const controller = new AbortController();
    const sp = new URLSearchParams(searchKey);
    const curQ = sp.get('q') ?? '';
    const curPlatforms = parseCSVParam(sp.get('platform'));
    const curRegions = parseCSVParam(sp.get('region'));
    const curGenres = parseCSVParam(sp.get('genre'));
    const curMin = sp.get('min_price') ?? '';
    const curMax = sp.get('max_price') ?? '';
    const curStock = sp.get('in_stock') === 'true';
    const curSort = sp.get('sort') ?? (curQ ? 'relevance' : 'popular');
    const curPage = Math.max(1, Number.parseInt(sp.get('page') ?? '1', 10) || 1);

    api
      .listProducts(
        {
          q: curQ || undefined,
          platform: curPlatforms,
          region: curRegions,
          genre: curGenres,
          minPrice: curMin || undefined,
          maxPrice: curMax || undefined,
          inStock: curStock,
          sort: curSort,
          page: curPage,
          limit: 12,
        },
        controller.signal,
      )
      .then((res) => {
        setCatalog(res);
        setError(null);
      })
      .catch((err) => {
        if (err?.name !== 'AbortError') {
          setError(err instanceof Error ? err.message : 'Failed to load catalog');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [searchKey]);

  const updateParams = (mutate: (next: URLSearchParams) => void, resetPage = true) => {
    setLoading(true);
    const next = new URLSearchParams(searchParams);
    mutate(next);
    if (resetPage) next.delete('page');
    setSearchParams(next);
  };

  const toggleMultiParam = (key: 'platform' | 'region' | 'genre', value: string) => {
    updateParams((next) => {
      const current = parseCSVParam(next.get(key));
      const updated = current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value];
      if (updated.length > 0) {
        next.set(key, updated.join(','));
      } else {
        next.delete(key);
      }
    });
  };

  const handleSearchSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const trimmed = String(formData.get('q') ?? '').trim();
    updateParams((next) => {
      if (trimmed) next.set('q', trimmed);
      else next.delete('q');
    });
  };

  const handlePriceApply = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const minRaw = String(formData.get('min_price') ?? '').trim();
    const maxRaw = String(formData.get('max_price') ?? '').trim();
    const toEurParam = (raw: string) => {
      if (!raw) return '';
      const num = Number.parseFloat(raw);
      if (Number.isNaN(num) || num < 0) return '';
      return currency === 'EUR' ? raw : toEurDisplayValue(num, currency).toFixed(2);
    };
    const minVal = toEurParam(minRaw);
    const maxVal = toEurParam(maxRaw);
    updateParams((next) => {
      if (minVal) next.set('min_price', minVal);
      else next.delete('min_price');
      if (maxVal) next.set('max_price', maxVal);
      else next.delete('max_price');
    });
  };

  const clearAllFilters = () => {
    setLoading(true);
    setSearchParams({});
  };

  const hasActiveFilters =
    Boolean(q) ||
    platforms.length > 0 ||
    regions.length > 0 ||
    genres.length > 0 ||
    Boolean(minPrice) ||
    Boolean(maxPrice) ||
    inStockOnly;

  const filterSidebar = (
    <div className="space-y-6 rounded-lg border border-white/12 bg-[#190740] p-5 shadow-lg">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-base font-extrabold text-white">{t('store.filters')}</h2>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearAllFilters}
            className="text-xs font-bold text-[#fad318] hover:underline"
          >
            {t('store.resetAll')}
          </button>
        )}
      </div>

      <form key={`search-${q}`} onSubmit={handleSearchSubmit} className="space-y-2">
        <label htmlFor="store-search" className="block text-xs font-bold uppercase tracking-wider text-[#b8add6]">
          {t('store.searchByName')}
        </label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#b8add6]" />
          <input
            id="store-search"
            name="q"
            type="text"
            defaultValue={q}
            placeholder={t('store.searchPlaceholder')}
            className="w-full rounded-md border border-white/20 bg-[#2c0f69] py-2 pl-9 pr-3 text-sm text-white placeholder-[#b8add6]/70 outline-none focus:border-[#fad318]"
          />
        </div>
      </form>

      <form key={`price-${minPrice}-${maxPrice}-${currency}`} onSubmit={handlePriceApply} className="space-y-2.5 border-t border-white/10 pt-4">
        <span className="block text-xs font-bold uppercase tracking-wider text-[#b8add6]">{t('store.price')} ({currency})</span>
        <div className="grid grid-cols-2 gap-2">
          <input
            name="min_price"
            type="number"
            min="0"
            step="0.5"
            placeholder={`${t('store.min')} ${currencySymbol}`}
            aria-label="Minimum price"
            defaultValue={minPrice ? (currency === 'EUR' ? minPrice : (Number.parseFloat(minPrice) * getCurrencyOption(currency).rateFromEur).toFixed(2)) : ''}
            className="w-full rounded-md border border-white/20 bg-[#2c0f69] px-3 py-2 text-sm text-white outline-none focus:border-[#fad318]"
          />
          <input
            name="max_price"
            type="number"
            min="0"
            step="0.5"
            placeholder={`${t('store.max')} ${currencySymbol}`}
            aria-label="Maximum price"
            defaultValue={maxPrice ? (currency === 'EUR' ? maxPrice : (Number.parseFloat(maxPrice) * getCurrencyOption(currency).rateFromEur).toFixed(2)) : ''}
            className="w-full rounded-md border border-white/20 bg-[#2c0f69] px-3 py-2 text-sm text-white outline-none focus:border-[#fad318]"
          />
        </div>
        <button
          type="submit"
          className="w-full rounded-md border border-white/20 bg-[#351183] py-1.5 text-xs font-bold text-white transition hover:border-[#fad318] hover:text-[#fad318]"
        >
          {t('store.applyPrice')}
        </button>
      </form>

      <label className="flex cursor-pointer items-center justify-between border-t border-white/10 pt-4 text-sm font-semibold text-white">
        <span>{t('store.inStockOnly')}</span>
        <input
          type="checkbox"
          checked={inStockOnly}
          onChange={(e) =>
            updateParams((next) => {
              if (e.target.checked) next.set('in_stock', 'true');
              else next.delete('in_stock');
            })
          }
          className="h-4 w-4 accent-[#fad318]"
        />
      </label>

      {facets && (
        <>
          <FilterCheckboxGroup
            title={t('store.platform')}
            options={facets.platforms}
            selected={platforms}
            onToggle={(val) => toggleMultiParam('platform', val)}
          />
          <FilterCheckboxGroup
            title={t('store.region')}
            options={facets.regions}
            selected={regions}
            onToggle={(val) => toggleMultiParam('region', val)}
          />
          <FilterCheckboxGroup
            title={t('store.genre')}
            options={facets.genres}
            selected={genres}
            onToggle={(val) => toggleMultiParam('genre', val)}
          />
        </>
      )}
    </div>
  );

  return (
    <div className="mx-auto max-w-[1240px] px-5 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-white">{t('store.title')}</h1>
          <p className="mt-1 text-sm text-[#dcd8e6]">
            {catalog ? `${catalog.total} ${t('store.productsFound')}` : t('store.subtitleDefault')}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            className="inline-flex items-center gap-2 rounded-md border border-white/20 bg-[#190740] px-3.5 py-2 text-sm font-bold text-white lg:hidden"
          >
            <SlidersHorizontal className="h-4 w-4 text-[#fad318]" />
            {t('store.filters')}
          </button>

          <label className="flex items-center gap-2 text-xs font-semibold text-[#dcd8e6]">
            <span className="hidden sm:inline">{t('store.sortBy')}</span>
            <select
              aria-label={t('store.sortBy')}
              value={sort === 'relevance' && !q ? 'popular' : sort}
              onChange={(e) =>
                updateParams((next) => {
                  next.set('sort', e.target.value);
                })
              }
              className="rounded-md border border-white/20 bg-[#190740] px-3 py-2 text-sm font-bold text-white outline-none focus:border-[#fad318]"
            >
              {q && <option value="relevance">{t('store.sort.relevance')}</option>}
              {SORT_VALUES.map((val) => (
                <option key={val} value={val}>
                  {t(`store.sort.${val}` as TranslationKey)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {hasActiveFilters && (
        <div className="mb-6 flex flex-wrap items-center gap-2">
          {q && (
            <FilterChip
              label={`"${q}"`}
              onRemove={() => updateParams((next) => next.delete('q'))}
            />
          )}
          {platforms.map((p) => (
            <FilterChip key={`p-${p}`} label={p} onRemove={() => toggleMultiParam('platform', p)} />
          ))}
          {regions.map((r) => (
            <FilterChip key={`r-${r}`} label={r} onRemove={() => toggleMultiParam('region', r)} />
          ))}
          {genres.map((g) => (
            <FilterChip key={`g-${g}`} label={g} onRemove={() => toggleMultiParam('genre', g)} />
          ))}
          {(minPrice || maxPrice) && (
            <FilterChip
              label={`${t('store.price')}: ${minPrice ? formatMoney(Math.round(Number(minPrice) * 100), 'EUR') : '0'} – ${maxPrice ? formatMoney(Math.round(Number(maxPrice) * 100), 'EUR') : '∞'}`}
              onRemove={() =>
                updateParams((next) => {
                  next.delete('min_price');
                  next.delete('max_price');
                })
              }
            />
          )}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[270px_1fr]">
        <aside className={`${mobileFiltersOpen ? 'block' : 'hidden'} lg:block`}>{filterSidebar}</aside>

        <div>
          {loading ? (
            <BlockGridSkeleton count={8} />
          ) : error ? (
            <div className="rounded-lg border border-rose-500/40 bg-[#190740] p-8 text-center">
              <p className="font-display text-lg font-bold text-white">{error}</p>
            </div>
          ) : !catalog || catalog.items.length === 0 ? (
            <div className="rounded-lg border border-white/12 bg-[#190740] p-12 text-center">
              <h2 className="font-display text-xl font-bold text-white">{t('store.noMatchesTitle')}</h2>
              <p className="mt-2 text-sm text-[#b8add6]">
                {t('store.noMatchesHint')}
              </p>
              <button
                type="button"
                onClick={clearAllFilters}
                className="mt-5 rounded-md bg-[#fad318] px-5 py-2.5 text-sm font-extrabold text-[#190740]"
              >
                {t('store.clearFilters')}
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
                {catalog.items.map((item) => (
                  <ProductCard key={item.id} product={item} />
                ))}
              </div>

              {catalog.total_pages > 1 && (
                <div className="mt-8 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => updateParams((next) => next.set('page', String(page - 1)), false)}
                    className="inline-flex items-center gap-1 rounded-md border border-white/20 bg-[#190740] px-3 py-2 text-xs font-bold text-white hover:border-[#fad318] disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" /> {t('store.prev')}
                  </button>
                  <span className="px-3 text-sm font-semibold text-[#dcd8e6]">
                    {t('store.page')} <strong className="text-white">{catalog.page}</strong> {t('store.of')} {catalog.total_pages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= catalog.total_pages}
                    onClick={() => updateParams((next) => next.set('page', String(page + 1)), false)}
                    className="inline-flex items-center gap-1 rounded-md border border-white/20 bg-[#190740] px-3 py-2 text-xs font-bold text-white hover:border-[#fad318] disabled:opacity-40"
                  >
                    {t('store.next')} <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function FilterCheckboxGroup({
  title,
  options,
  selected,
  onToggle,
}: {
  title: string;
  options: string[];
  selected: string[];
  onToggle: (val: string) => void;
}) {
  if (options.length === 0) return null;
  return (
    <div className="space-y-2.5 border-t border-white/10 pt-4">
      <span className="block text-xs font-bold uppercase tracking-wider text-[#b8add6]">{title}</span>
      <div className="space-y-1.5">
        {options.map((opt) => (
          <label key={opt} className="flex cursor-pointer items-center gap-2.5 text-sm text-white/90 hover:text-white">
            <input
              type="checkbox"
              checked={selected.includes(opt)}
              onChange={() => onToggle(opt)}
              className="h-4 w-4 accent-[#fad318]"
            />
            <span>{opt}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <button
      type="button"
      onClick={onRemove}
      className="inline-flex items-center gap-1.5 rounded-full border border-[#fad318]/55 bg-[#190740] px-3 py-1 text-xs font-semibold text-white transition hover:border-[#fad318]"
    >
      <span>{label}</span>
      <X className="h-3.5 w-3.5 text-[#fad318]" />
    </button>
  );
}
