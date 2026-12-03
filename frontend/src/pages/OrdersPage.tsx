import { Package } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import type { Order } from '../api/types';
import { OrderReceiptCard } from '../components/orders/OrderReceiptCard';
import { usePreferences } from '../context/preferencesStore';

export function OrdersPage() {
  const { t } = usePreferences();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .listOrders()
      .then((res) => {
        if (active) {
          setOrders(res.orders);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load orders');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-5 py-8">
      <div>
        <h1 className="font-display text-3xl font-extrabold text-white">{t('orders.title')}</h1>
        <p className="mt-1 text-sm text-[#dcd8e6]">{t('orders.subtitle')}</p>
      </div>

      {loading ? (
        <div className="space-y-4">
          <div className="h-44 animate-pulse rounded-lg bg-[#190740]" />
          <div className="h-44 animate-pulse rounded-lg bg-[#190740]" />
        </div>
      ) : error ? (
        <div className="rounded-lg border border-rose-500/40 bg-[#190740] p-8 text-center">
          <p className="text-sm text-rose-200">{error}</p>
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-lg border border-white/15 bg-[#190740] p-12 text-center">
          <Package className="mx-auto mb-3 h-12 w-12 text-white/25" />
          <h2 className="font-display text-xl font-bold text-white">{t('orders.emptyTitle')}</h2>
          <p className="mt-1 text-sm text-[#b8add6]">
            {t('orders.emptyHint')}
          </p>
          <Link
            to="/store"
            className="mt-5 inline-block rounded-md bg-[#fad318] px-6 py-3 text-sm font-extrabold text-[#190740]"
          >
            {t('orders.browseStore')}
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {orders.map((order) => (
            <OrderReceiptCard key={order.id} order={order} showDetailLink />
          ))}
        </div>
      )}
    </div>
  );
}
