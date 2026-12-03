import { Check, ChevronDown, Globe } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { usePreferences } from '../../context/preferencesStore';
import { CURRENCIES, LANGUAGES } from '../../i18n/translations';

export function LanguageCurrencySwitcher({ align = 'right' }: { align?: 'left' | 'right' }) {
  const { language, currency, setLanguage, setCurrency, t } = usePreferences();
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

  const currentLang = LANGUAGES.find((l) => l.code === language) ?? LANGUAGES[0];
  const currentCurr = CURRENCIES.find((c) => c.code === currency) ?? CURRENCIES[0];

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={t('nav.langCurrency')}
        className="inline-flex items-center gap-1.5 rounded-md border border-white/20 bg-[#190740]/55 px-2.5 py-2 text-xs font-bold text-[#dcd8e6] transition hover:border-[#fad318] hover:text-white"
      >
        <Globe className="h-3.5 w-3.5 text-[#23c299]" />
        <span className="hidden sm:inline">{currentLang.label}</span>
        <span className="sm:hidden">{currentLang.short}</span>
        <span className="text-white/35">|</span>
        <span className="text-[#fad318]">{currentCurr.code}</span>
        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          className={`absolute top-full z-50 mt-2 w-72 overflow-hidden rounded-lg border border-white/15 bg-[#190740] p-3.5 shadow-[0_20px_50px_rgba(0,0,0,0.75)] ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          <div className="space-y-3">
            <div>
              <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-[#b8add6]">
                {t('nav.language')}
              </p>
              <div className="grid grid-cols-1 gap-1">
                {LANGUAGES.map((lang) => {
                  const active = lang.code === language;
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => setLanguage(lang.code)}
                      className={`flex items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs font-semibold transition ${
                        active
                          ? 'bg-[#4618ac] text-[#fad318]'
                          : 'text-[#dcd8e6] hover:bg-[#2c0f69] hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span className="inline-block w-6 rounded bg-black/25 px-1 py-0.5 text-center text-[10px] font-extrabold">
                          {lang.short}
                        </span>
                        <span>{lang.label}</span>
                      </span>
                      {active && <Check className="h-3.5 w-3.5 text-[#fad318]" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-white/10 pt-3">
              <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-[#b8add6]">
                {t('nav.currency')}
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {CURRENCIES.map((curr) => {
                  const active = curr.code === currency;
                  return (
                    <button
                      key={curr.code}
                      type="button"
                      onClick={() => setCurrency(curr.code)}
                      className={`flex items-center justify-between rounded-md border px-2.5 py-1.5 text-xs font-bold transition ${
                        active
                          ? 'border-[#fad318] bg-[#4618ac] text-[#fad318]'
                          : 'border-white/10 bg-[#2c0f69]/60 text-[#dcd8e6] hover:border-white/30 hover:text-white'
                      }`}
                    >
                      <span>{curr.code}</span>
                      <span className="text-[11px] opacity-85">{curr.symbol}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
