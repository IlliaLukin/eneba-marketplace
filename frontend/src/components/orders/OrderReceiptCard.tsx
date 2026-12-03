import { Check, Copy, KeyRound } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Order } from '../../api/types';
import { usePreferences } from '../../context/preferencesStore';

function CopyKeyRow({ code }: { code: string }) {
  const { t } = usePreferences();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API fallback skipped in non-secure contexts.
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#23c299]/40 bg-[#2c0f69] px-3.5 py-2.5">
      <div className="flex items-center gap-2.5">
        <KeyRound className="h-4 w-4 text-[#fad318]" />
        <code className="font-mono text-sm font-bold tracking-wider text-[#63e3c2]">{code}</code>
      </div>
      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex items-center gap-1.5 rounded border border-white/20 bg-[#190740] px-2.5 py-1 text-xs font-bold text-white transition hover:border-[#fad318] hover:text-[#fad318]"
      >
        {copied ? (
          <>
            <Check className="h-3.5 w-3.5 text-[#23c299]" />
            {t('orders.copied')}
          </>
        ) : (
          <>
            <Copy className="h-3.5 w-3.5" />
            {t('orders.copyKey')}
          </>
        )}
      </button>
    </div>
  );
}

export function OrderReceiptCard({ order, showDetailLink = false }: { order: Order; showDetailLink?: boolean }) {
  const { t, formatMoney } = usePreferences();
  const formattedDate = new Date(order.created_at).toLocaleString();

  return (
    <article className="overflow-hidden rounded-lg border border-white/12 bg-[#190740] shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#2c0f69] px-5 py-4">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-[#23c299]/20 px-2 py-0.5 text-[11px] font-extrabold uppercase text-[#23c299]">
              {order.status}
            </span>
            <span className="font-mono text-xs text-[#b8add6]">Ref: {order.payment_ref}</span>
            <span className="text-xs text-white/40">•</span>
            <span className="text-xs capitalize text-[#b8add6]">{order.payment_method.replace('_', ' ')}</span>
          </div>
          <p className="text-xs text-[#b8add6]">{formattedDate}</p>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <span className="block text-[11px] uppercase text-[#b8add6]">{t('orders.totalPaid')}</span>
            <span className="font-display text-xl font-extrabold text-white">
              {formatMoney(order.total_cents, order.currency)}
            </span>
          </div>
          {showDetailLink && (
            <Link
              to={`/orders/${order.id}`}
              className="rounded-md border border-white/25 bg-[#190740] px-3 py-2 text-xs font-bold text-[#fad318] transition hover:border-[#fad318]"
            >
              {t('orders.receipt')}
            </Link>
          )}
        </div>
      </div>

      <div className="divide-y divide-white/10 p-5">
        {order.items.map((item) => (
          <div key={item.id} className="space-y-3 py-4 first:pt-0 last:pb-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-white">{item.product_title}</h3>
                <p className="text-xs text-[#b8add6]">
                  {item.platform} • {item.region} • <strong className="text-white">{item.seller_name}</strong> • {t('orders.qty')} {item.quantity}
                </p>
              </div>
              <span className="font-display text-sm font-bold text-white">
                {formatMoney(item.unit_price_cents * item.quantity, order.currency)}
              </span>
            </div>

            <div className="space-y-2">
              {item.keys.map((keyCode) => (
                <CopyKeyRow key={keyCode} code={keyCode} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </article>
  );
}
