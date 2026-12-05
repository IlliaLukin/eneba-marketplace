import { ArrowRight, Loader2, Search, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../api/client';
import type { ProductCard } from '../../api/types';
import { usePreferences } from '../../context/preferencesStore';
import { ProductCover } from '../ui/ProductCover';

function findMatchIndex(title: string, query: string): number {
  const lowerTitle = title.toLowerCase();
  const lowerQuery = query.toLowerCase();
  if (!lowerQuery) return -1;

  if (lowerTitle.startsWith(lowerQuery)) {
    return 0;
  }

  for (const sep of [' ', '-', ':']) {
    const idx = lowerTitle.indexOf(sep + lowerQuery);
    if (idx !== -1) {
      return idx + 1;
    }
  }

  return lowerTitle.indexOf(lowerQuery);
}

function HighlightMatch({ title, query }: { title: string; query: string }) {
  const clean = query.trim();
  const idx = findMatchIndex(title, clean);
  if (idx === -1 || clean.length === 0) {
    return <>{title}</>;
  }

  const end = idx + clean.length;
  return (
    <>
      {title.slice(0, idx)}
      <mark className="bg-transparent font-extrabold text-[#fad318]">{title.slice(idx, end)}</mark>
      {title.slice(end)}
    </>
  );
}

export function SearchBar() {
  const { t, formatMoney } = usePreferences();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ProductCard[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
        setSelectedIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 1) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);
      api
        .search(trimmed, 6, controller.signal)
        .then((res) => {
          setResults(res.items);
          setSelectedIndex(-1);
          setOpen(true);
        })
        .catch((err) => {
          if (err?.name !== 'AbortError') {
            setResults([]);
            setSelectedIndex(-1);
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setLoading(false);
          }
        });
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (open && selectedIndex >= 0 && selectedIndex < results.length) {
      const chosen = results[selectedIndex];
      setOpen(false);
      setSelectedIndex(-1);
      navigate(`/product/${chosen.slug}`);
      return;
    }

    const trimmed = query.trim();
    setOpen(false);
    setSelectedIndex(-1);
    if (trimmed) {
      navigate(`/store?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/store');
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      setSelectedIndex(-1);
      return;
    }

    if (results.length === 0) {
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setSelectedIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
      setSelectedIndex((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && open && selectedIndex >= 0 && selectedIndex < results.length) {
      e.preventDefault();
      const chosen = results[selectedIndex];
      setOpen(false);
      setSelectedIndex(-1);
      navigate(`/product/${chosen.slug}`);
    }
  };

  const handleClear = () => {
    setQuery('');
    setResults([]);
    setSelectedIndex(-1);
    setOpen(false);
  };

  const showDropdown = open && query.trim().length >= 1;
  const activeOptionId =
    showDropdown && selectedIndex >= 0 && selectedIndex < results.length
      ? `search-suggestion-${results[selectedIndex].id}`
      : undefined;

  return (
    <div ref={containerRef} className="relative w-full max-w-2xl">
      <form onSubmit={handleSubmit} className="relative flex items-center">
        <Search className="pointer-events-none absolute left-3.5 h-5 w-5 text-white/90" />
        <input
          type="text"
          role="combobox"
          aria-label="Search games, gift cards, and keys"
          aria-expanded={showDropdown}
          aria-controls="header-search-suggestions"
          aria-activedescendant={activeOptionId}
          aria-autocomplete="list"
          value={query}
          onChange={(e) => {
            const next = e.target.value;
            setQuery(next);
            setSelectedIndex(-1);
            if (next.trim().length >= 1) {
              setOpen(true);
            } else {
              setResults([]);
              setLoading(false);
              setOpen(false);
            }
          }}
          onFocus={() => {
            if (results.length > 0 || query.trim().length >= 1) setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={t('search.placeholder')}
          className="h-11 w-full rounded-md border border-white/25 bg-[#190740]/55 pl-10 pr-10 text-sm font-medium text-white placeholder-[#dcd8e6]/70 outline-none transition focus:border-[#fad318] focus:bg-[#190740]"
        />
        {loading ? (
          <Loader2 className="absolute right-3.5 h-4 w-4 animate-spin text-[#fad318]" />
        ) : (
          query && (
            <button
              type="button"
              onClick={handleClear}
              aria-label={t('search.clear')}
              className="absolute right-3 rounded p-0.5 text-[#b8add6] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )
        )}
      </form>

      {showDropdown && (
        <div
          id="header-search-suggestions"
          className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-lg border border-white/15 bg-[#190740] shadow-[0_20px_50px_rgba(0,0,0,0.7)]"
        >
          {loading && results.length === 0 ? (
            <div className="px-4 py-5 text-sm text-[#b8add6]">{t('search.searching')}</div>
          ) : results.length === 0 ? (
            <div className="px-4 py-5 text-sm text-[#b8add6]">
              {t('search.noMatches')} <span className="font-semibold text-white">"{query.trim()}"</span>.
            </div>
          ) : (
            <>
              <div role="listbox" aria-label="Search suggestions" className="divide-y divide-white/10">
                {results.map((item, index) => {
                  const isSelected = selectedIndex === index;
                  return (
                    <Link
                      key={item.id}
                      id={`search-suggestion-${item.id}`}
                      role="option"
                      aria-selected={isSelected}
                      to={`/product/${item.slug}`}
                      onMouseEnter={() => setSelectedIndex(index)}
                      onClick={() => {
                        setOpen(false);
                        setSelectedIndex(-1);
                      }}
                      className={`flex items-center justify-between gap-3 px-4 py-2.5 transition ${
                        isSelected ? 'bg-[#351183] ring-1 ring-inset ring-[#fad318]/40' : 'hover:bg-[#2c0f69]'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="h-12 w-9 shrink-0 overflow-hidden rounded bg-[#2c0f69]">
                          <ProductCover src={item.cover_url} title={item.title} platform={item.platform} genre={item.genre} />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-display text-sm font-bold text-white">
                            <HighlightMatch title={item.title} query={query} />
                          </p>
                          <p className="text-xs text-[#b8add6]">
                            {item.platform} • {item.region}
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        {item.discount_pct > 0 && (
                          <span className="mr-2 rounded bg-[#84e916]/15 px-1.5 py-0.5 text-[11px] font-extrabold text-[#84e916]">
                            -{item.discount_pct}%
                          </span>
                        )}
                        <span className="font-display text-sm font-extrabold text-[#fad318]">
                          {formatMoney(item.min_price_cents, item.currency)}
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={handleSubmit}
                className="flex w-full items-center justify-between border-t border-white/10 bg-[#2c0f69] px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#fad318] transition hover:bg-[#351183]"
              >
                <span>{t('search.seeAll')}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
