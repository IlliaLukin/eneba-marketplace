import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import type { Order } from '../api/types';
import { OrderReceiptCard } from '../components/orders/OrderReceiptCard';
import { usePreferences } from '../context/preferencesStore';

export function OrderDetailPage() {
  const { id = '' } = useParams();
  const [searchParams] = useSearchParams();
  const isNewOrder = searchParams.get('new') === '1';
  const { t } = usePreferences();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getOrder(id)
      .then((res) => {
        if (active) {
          setOrder(res.order);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Order not found');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-5 py-8">
      <Link to="/orders" className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#fad318] hover:underline">
        <ArrowLeft className="h-4 w-4" />
        {t('orders.back')}
      </Link>

      {isNewOrder && order && (
        <div className="flex items-start gap-3 rounded-lg border border-[#23c299]/60 bg-[#190740] p-5">
          <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-[#23c299]" />
          <div>
            <h1 className="font-display text-xl font-extrabold text-white">
              {t('orders.successTitle')}
            </h1>
            <p className="mt-1 text-sm text-[#dcd8e6]">
              {t('orders.successHint')}
            </p>
          </div>
        </div>
      )}

      {loading ? (
        <div className="h-64 animate-pulse rounded-lg bg-[#190740]" />
      ) : error || !order ? (
        <div className="rounded-lg border border-rose-500/40 bg-[#190740] p-8 text-center">
          <p className="font-display text-lg font-bold text-white">{error ?? 'Order not found'}</p>
        </div>
      ) : (
        <OrderReceiptCard order={order} />
      )}
    </div>
  );
}
