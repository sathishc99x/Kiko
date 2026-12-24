import { useState } from 'react';
import { ArrowLeft, CheckCircle2, Phone, Shield, Star, Bike, Navigation } from 'lucide-react';
import { LiveMap, type RouteMeta } from '../../components/LiveMap.tsx';
import { useKiko } from '../../context/KikoContext.tsx';
import { apiRequest } from '../../lib/api.ts';
import { formatMoney, ORDER_STATUS_META, type Order } from '../../shared/types.ts';

const STEPS: { label: string; minStep: number }[] = [
  { label: 'Order placed', minStep: 1 },
  { label: 'Store accepted', minStep: 2 },
  { label: 'Preparing', minStep: 3 },
  { label: 'Ready / Assigned', minStep: 4 },
  { label: 'Picked up', minStep: 5 },
  { label: 'On the way', minStep: 6 },
  { label: 'Delivered', minStep: 7 },
];

export function LiveTrackingView({
  order,
  onBack,
}: {
  order: Order;
  onBack: () => void;
}) {
  const { upsertOrder, toast } = useKiko();
  const [storeRating, setStoreRating] = useState(5);
  const [deliveryRating, setDeliveryRating] = useState(5);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [routeMeta, setRouteMeta] = useState<RouteMeta | null>(null);

  const meta = ORDER_STATUS_META[order.status];
  const canCancel = ['PLACED', 'STORE_ACCEPTED', 'PREPARING'].includes(order.status);

  const handleCancel = async () => {
    setBusy(true);
    try {
      const res = await apiRequest<{ order: Order }>(`/api/orders/${order.id}/cancel`, { method: 'POST' });
      upsertOrder(res.order);
      toast('Order cancelled', 'neutral');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to cancel', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest('/api/reviews', {
        method: 'POST',
        body: JSON.stringify({ orderId: order.id, storeRating, deliveryRating, comment }),
      });
      upsertOrder({ ...order, ratingSubmitted: true });
      toast('Thank you for rating your delivery', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not submit review', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="animate-kiko-in space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="mb-2 flex items-center gap-1.5 text-sm font-medium text-[#777386] hover:text-[#191622]"
          >
            <ArrowLeft className="h-4 w-4" /> Back to orders
          </button>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#191622]">
            {order.orderNumber} · {meta.label}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[#777386]">
            <span>{order.storeName}</span>
            <span aria-hidden="true">·</span>
            <span>{order.deliveryAddress.line1}</span>
            <span aria-hidden="true">·</span>
            <span>Payment {order.paymentStatus}</span>
            {routeMeta && (routeMeta.distanceText || routeMeta.durationText) && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-semibold text-[#5B21B6]">
                  <Navigation className="h-3.5 w-3.5" />
                  {[routeMeta.durationText, routeMeta.distanceText].filter(Boolean).join(' · ')}
                </span>
              </>
            )}
          </p>
        </div>

        {canCancel && (
          <button
            type="button"
            disabled={busy}
            onClick={handleCancel}
            className="rounded-xl border border-[#E8E5F2] bg-white px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
          >
            Cancel order
          </button>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.55fr_1fr]">
        <div className="space-y-6">
          <LiveMap
            orders={[order]}
            focusOrderId={order.id}
            heightClass="h-[430px]"
            showFleetLegend
            onRouteMeta={setRouteMeta}
          />

          {/* Status Timeline */}
          <div className="rounded-2xl border border-[#E8E5F2] bg-white p-6">
            <h2 className="text-sm font-semibold text-[#191622]">Fulfillment progress</h2>
            <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-7">
              {STEPS.map((st) => {
                const done = meta.step >= st.minStep;
                const current = meta.step === st.minStep;
                return (
                  <div key={st.label} className="space-y-2">
                    <div className={`h-1.5 w-full rounded-full ${done ? (order.status === 'DELIVERED' ? 'bg-[#16A34A]' : 'bg-[#5B21B6]') : 'bg-[#E8E5F2]'}`} />
                    <p className={`text-xs ${current ? 'font-semibold text-[#191622]' : done ? 'text-[#191622]' : 'text-[#777386]'}`}>
                      {st.label}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="mt-6 divide-y divide-[#E8E5F2] border-t border-[#E8E5F2]">
              {[...order.history].reverse().map((h) => (
                <div key={h.id} className="flex items-start justify-between gap-4 py-3 text-xs">
                  <div>
                    <span className="font-semibold text-[#191622]">{ORDER_STATUS_META[h.status].label}</span>
                    <span className="mx-1.5 text-[#777386]">·</span>
                    <span className="text-[#777386]">{h.note}</span>
                  </div>
                  <span className="shrink-0 font-mono tabular-nums text-[#777386]">
                    {new Date(h.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <aside className="space-y-5">
          {/* Delivery OTP card */}
          <div className="rounded-2xl bg-gradient-to-br from-[#5B21B6] to-[#7C3AED] p-6 text-white shadow-md">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white/80">Delivery handoff OTP</span>
              <Shield className="h-4 w-4 text-[#D9F99D]" />
            </div>
            <p className="mt-3 font-mono text-3xl font-extrabold tracking-[0.28em] text-[#D9F99D]">
              {order.deliveryOtp}
            </p>
            <p className="mt-2 text-xs text-white/80">
              {order.status === 'DELIVERED'
                ? 'Handoff verified and completed.'
                : 'Share this code only with your delivery partner when your package arrives.'}
            </p>
          </div>

          {/* Rider Card */}
          <div className="rounded-2xl border border-[#E8E5F2] bg-white p-6">
            <h2 className="text-sm font-semibold text-[#191622]">Delivery partner</h2>
            {order.partnerName ? (
              <div className="mt-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F8F7FC] text-[#5B21B6]">
                    <Bike className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#191622]">{order.partnerName}</p>
                    <p className="text-xs text-[#777386]">{order.partnerVehicle}</p>
                  </div>
                </div>
                {order.partnerPhone && (
                  <a
                    href={`tel:${order.partnerPhone}`}
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E8E5F2] text-[#191622] hover:bg-[#F8F7FC]"
                    aria-label="Call delivery partner"
                  >
                    <Phone className="h-4 w-4" />
                  </a>
                )}
              </div>
            ) : (
              <p className="mt-2 text-sm text-[#777386]">
                A verified nearby rider will be assigned once {order.storeName} marks your order ready.
              </p>
            )}
          </div>

          {/* Receipt summary */}
          <div className="rounded-2xl border border-[#E8E5F2] bg-white p-6">
            <h2 className="text-sm font-semibold text-[#191622]">Receipt</h2>
            <div className="mt-3 divide-y divide-[#E8E5F2] text-sm">
              {order.items.map((item) => (
                <div key={item.id} className="flex justify-between gap-2 py-2">
                  <span className="text-[#191622]">{item.quantity}× {item.productName}</span>
                  <span className="font-mono tabular-nums text-[#191622]">{formatMoney(item.lineTotal)}</span>
                </div>
              ))}
            </div>
            <div className="mt-3 flex justify-between border-t border-[#E8E5F2] pt-3 text-sm font-bold text-[#191622]">
              <span>Total ({order.paymentMethod})</span>
              <span className="font-mono tabular-nums">{formatMoney(order.totalAmount)}</span>
            </div>
          </div>

          {/* Rating form after delivery */}
          {order.status === 'DELIVERED' && !order.ratingSubmitted && (
            <form onSubmit={handleReview} className="rounded-2xl border border-[#E8E5F2] bg-white p-6 space-y-4">
              <h2 className="text-sm font-semibold text-[#191622]">Rate this delivery</h2>
              <div>
                <p className="mb-1.5 text-xs text-[#777386]">Store ({order.storeName})</p>
                <div className="flex gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} type="button" onClick={() => setStoreRating(n)} aria-label={`Store rating ${n}`}>
                      <Star className={`h-5 w-5 ${n <= storeRating ? 'fill-[#5B21B6] text-[#5B21B6]' : 'text-[#E8E5F2]'}`} />
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-1.5 text-xs text-[#777386]">Delivery partner</p>
                <div className="flex gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} type="button" onClick={() => setDeliveryRating(n)} aria-label={`Delivery rating ${n}`}>
                      <Star className={`h-5 w-5 ${n <= deliveryRating ? 'fill-[#16A34A] text-[#16A34A]' : 'text-[#E8E5F2]'}`} />
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                rows={2}
                placeholder="Leave a short note about packaging or speed"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                className="w-full rounded-xl border border-[#E8E5F2] px-3 py-2 text-sm outline-none focus:border-[#5B21B6]"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-[#191622] py-2.5 text-xs font-semibold text-white hover:bg-[#5B21B6]"
              >
                Submit rating
              </button>
            </form>
          )}
          {order.ratingSubmitted && (
            <div className="flex items-center gap-2 rounded-2xl border border-[#E8E5F2] bg-white px-5 py-4 text-xs font-medium text-[#16A34A]">
              <CheckCircle2 className="h-4 w-4" /> Rating saved. Thanks for the feedback.
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
