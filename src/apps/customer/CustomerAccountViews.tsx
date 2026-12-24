import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Globe,
  Heart,
  LifeBuoy,
  MapPin,
  Package,
  Phone,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  getWhatsAppHref,
  KIKO_SUPPORT_PHONE_DISPLAY,
  KIKO_SUPPORT_PHONE_TEL,
  WhatsAppIcon,
} from '../../components/WhatsAppWidget.tsx';
import { useKiko } from '../../context/KikoContext.tsx';
import { apiRequest } from '../../lib/api.ts';
import { useCustomerFeatures } from '../../lib/customerStore.ts';
import { useKikoLang } from '../../lib/i18n.ts';
import { KikoImage } from '../../lib/images.tsx';
import {
  formatMoney,
  ORDER_STATUS_META,
  type Address,
  type Order,
  type PaymentMethod,
  type SupportTicket,
} from '../../shared/types.ts';

export function OrdersHistoryView({
  onSelectOrder,
  onBrowse,
}: {
  onSelectOrder: (order: Order) => void;
  onBrowse: () => void;
}) {
  const { user, openAuthModal, orders, products, addToCart, toast } = useKiko();
  const [refundOrder, setRefundOrder] = useState<Order | null>(null);
  const [refundReason, setRefundReason] = useState('');
  const [submittingRefund, setSubmittingRefund] = useState(false);

  const handleSubmitRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundOrder || !refundReason.trim()) return;
    setSubmittingRefund(true);
    try {
      await apiRequest(`/api/orders/${refundOrder.id}/refund`, {
        method: 'POST',
        body: JSON.stringify({ reason: refundReason.trim() }),
      });
      toast(`Return/refund requested for ${refundOrder.orderNumber}`, 'success');
      setRefundOrder(null);
      setRefundReason('');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to submit refund request', 'error');
    } finally {
      setSubmittingRefund(false);
    }
  };

  if (!user) {
    return (
      <div className="rounded-2xl border border-[#E8E5F2] bg-white p-12 text-center">
        <h2 className="font-display text-xl font-bold text-[#191622]">Sign in to see your orders</h2>
        <p className="mt-2 text-sm text-[#777386]">Track live deliveries, verify OTP codes, and reorder favorites.</p>
        <button
          type="button"
          onClick={() => openAuthModal('CUSTOMER')}
          className="mt-5 rounded-xl bg-[#5B21B6] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#7C3AED]"
        >
          Sign in
        </button>
      </div>
    );
  }

  const handleReorder = (order: Order) => {
    let added = 0;
    order.items.forEach((item) => {
      const prod = products.find((p) => p.id === item.productId);
      if (prod && prod.inStock) {
        addToCart(prod, item.variantLabel, item.quantity);
        added++;
      }
    });
    if (added === 0) toast('Items from this order are unavailable for reorder right now.', 'error');
  };

  return (
    <div className="animate-kiko-in space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#191622]">My Orders</h1>
          <p className="mt-1 text-sm text-[#777386]">Live Google Maps tracking, OTP verification, and quick reorder.</p>
        </div>
        {orders.length > 0 && (
          <button
            type="button"
            onClick={onBrowse}
            className="rounded-xl border border-[#E8E5F2] bg-white px-4 py-2 text-xs font-bold text-[#5B21B6] hover:bg-[#5B21B6]/5"
          >
            + Add another order
          </button>
        )}
      </div>

      {orders.length === 0 ? (
        <div className="rounded-2xl border border-[#E8E5F2] bg-white p-12 text-center">
          <p className="font-display text-base font-semibold text-[#191622]">No orders yet</p>
          <p className="mt-1 text-sm text-[#777386]">Place your first delivery across food, grocery, pharmacy, or parcels.</p>
          <button
            type="button"
            onClick={onBrowse}
            className="mt-5 rounded-xl bg-[#5B21B6] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#7C3AED]"
          >
            Browse categories
          </button>
        </div>
      ) : (
        <div className="divide-y divide-[#E8E5F2] overflow-hidden rounded-2xl border border-[#E8E5F2] bg-white">
          {orders.map((order) => {
            const meta = ORDER_STATUS_META[order.status];
            return (
              <div key={order.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#777386]">
                    <span className="font-mono font-semibold text-[#191622]">{order.orderNumber}</span>
                    <span aria-hidden="true">·</span>
                    <span className={meta.tone === 'success' ? 'font-medium text-[#16A34A]' : meta.tone === 'danger' ? 'font-medium text-red-600' : 'font-medium text-[#5B21B6]'}>
                      {meta.label}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Payment {order.paymentStatus}</span>
                  </div>
                  <p className="font-display text-base font-semibold text-[#191622]">{order.storeName}</p>
                  <p className="truncate text-xs text-[#777386]">
                    {order.items.map((i) => `${i.quantity}× ${i.productName}`).join(', ')}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm font-semibold tabular-nums text-[#191622]">
                    {formatMoney(order.totalAmount)}
                  </span>
                  {order.orderType === 'STANDARD' && order.status === 'DELIVERED' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleReorder(order)}
                        className="flex items-center gap-1.5 rounded-xl border border-[#E8E5F2] px-3.5 py-2 text-xs font-semibold text-[#191622] hover:bg-[#F8F7FC]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Reorder
                      </button>
                      <button
                        type="button"
                        onClick={() => setRefundOrder(order)}
                        className="rounded-xl border border-[#E8E5F2] px-3 py-2 text-xs font-semibold text-[#777386] hover:border-amber-300 hover:text-amber-700"
                      >
                        Return
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => onSelectOrder(order)}
                    className={`rounded-xl px-4 py-2 text-xs font-bold text-white transition-colors ${
                      ['DELIVERED', 'CANCELLED', 'REJECTED'].includes(order.status)
                        ? 'bg-[#191622] hover:bg-[#5B21B6]'
                        : 'bg-[#5B21B6] shadow-sm shadow-[#5B21B6]/20 hover:bg-[#7C3AED]'
                    }`}
                  >
                    {['DELIVERED', 'CANCELLED', 'REJECTED'].includes(order.status) ? 'View receipt' : 'Track on Map'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {refundOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140E24]/55 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSubmitRefund}
            className="w-full max-w-md space-y-4 rounded-2xl border border-[#E8E5F2] bg-white p-6 shadow-2xl"
          >
            <div>
              <h3 className="font-display text-lg font-extrabold text-[#191622]">Request Return / Refund</h3>
              <p className="mt-0.5 text-xs text-[#777386]">
                {refundOrder.orderNumber} · {refundOrder.storeName} · {formatMoney(refundOrder.totalAmount)}
              </p>
            </div>
            <textarea
              required
              minLength={5}
              rows={3}
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              placeholder="Tell us what went wrong (missing item, damaged pack, freshness issue…)"
              className="w-full rounded-xl border border-[#E8E5F2] px-3.5 py-2.5 text-sm outline-none focus:border-[#5B21B6]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setRefundOrder(null);
                  setRefundReason('');
                }}
                className="rounded-xl border border-[#E8E5F2] px-4 py-2 text-xs font-bold text-[#6B667B]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingRefund}
                className="rounded-xl bg-[#5B21B6] px-4 py-2 text-xs font-bold text-white hover:bg-[#7C3AED] disabled:opacity-50"
              >
                {submittingRefund ? 'Submitting…' : 'Submit request'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function WishlistView({
  onSelectStore,
  onSelectProduct,
}: {
  onSelectStore: (storeId: string) => void;
  onSelectProduct: (productId: string) => void;
}) {
  const { user, openAuthModal, wishlistProductIds, wishlistStoreIds, products, stores, toggleWishlist, addToCart } = useKiko();

  if (!user) {
    return (
      <div className="rounded-2xl border border-[#E8E5F2] bg-white p-12 text-center">
        <h2 className="font-display text-xl font-bold text-[#191622]">Saved items & stores</h2>
        <p className="mt-2 text-sm text-[#777386]">Sign in to keep your favorite meals, groceries, and local shops handy.</p>
        <button type="button" onClick={() => openAuthModal('CUSTOMER')} className="mt-5 rounded-xl bg-[#5B21B6] px-6 py-2.5 text-sm font-semibold text-white">
          Sign in
        </button>
      </div>
    );
  }

  const savedProducts = products.filter((p) => wishlistProductIds.includes(p.id));
  const savedStores = stores.filter((s) => wishlistStoreIds.includes(s.id));

  return (
    <div className="animate-kiko-in space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#191622]">Saved list</h1>
        <p className="mt-1 text-sm text-[#777386]">{savedProducts.length} items · {savedStores.length} stores</p>
      </div>

      {savedStores.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-base font-bold text-[#191622]">Favorite stores</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {savedStores.map((store) => (
              <div key={store.id} className="overflow-hidden rounded-2xl border border-[#E8E5F2] bg-white">
                <button type="button" onClick={() => onSelectStore(store.id)} className="block w-full text-left">
                  <div className="h-36 w-full overflow-hidden">
                    <KikoImage imageKey={store.imageKey} alt={store.name} />
                  </div>
                  <div className="p-4">
                    <p className="font-display text-base font-semibold text-[#191622]">{store.name}</p>
                    <p className="mt-0.5 text-xs text-[#777386]">{store.rating.toFixed(1)} rating · {store.deliveryTimeMin} min</p>
                  </div>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-4">
        <h2 className="font-display text-base font-bold text-[#191622]">Saved products</h2>
        {savedProducts.length === 0 ? (
          <div className="rounded-2xl border border-[#E8E5F2] bg-white p-10 text-center text-sm text-[#777386]">
            Tap the heart icon on any product to save it here.
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {savedProducts.map((p) => (
              <div key={p.id} className="overflow-hidden rounded-2xl border border-[#E8E5F2] bg-white">
                <button type="button" onClick={() => onSelectProduct(p.id)} className="block h-40 w-full overflow-hidden">
                  <KikoImage imageKey={p.imageKey} alt={p.name} />
                </button>
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <button type="button" onClick={() => onSelectProduct(p.id)} className="text-left font-semibold text-[#191622] hover:underline">
                      {p.name}
                    </button>
                    <button type="button" onClick={() => toggleWishlist('product', p.id)} aria-label="Remove saved item">
                      <Heart className="h-4 w-4 fill-[#5B21B6] text-[#5B21B6]" />
                    </button>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="font-mono text-sm font-semibold tabular-nums text-[#191622]">{formatMoney(p.price)}</span>
                    <button type="button" onClick={() => addToCart(p)} className="rounded-lg bg-[#191622] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#5B21B6]">
                      Add
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function NotificationsView({ onOpenOrder }: { onOpenOrder: (orderId: string) => void }) {
  const { user, openAuthModal, notifications, markNotificationRead } = useKiko();

  if (!user) {
    return (
      <div className="rounded-2xl border border-[#E8E5F2] bg-white p-12 text-center">
        <Bell className="mx-auto h-6 w-6 text-[#777386]" />
        <h2 className="mt-3 font-display text-xl font-bold text-[#191622]">Order alerts & offers</h2>
        <button type="button" onClick={() => openAuthModal('CUSTOMER')} className="mt-5 rounded-xl bg-[#5B21B6] px-6 py-2.5 text-sm font-semibold text-white">
          Sign in
        </button>
      </div>
    );
  }

  return (
    <div className="animate-kiko-in space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#191622]">Notifications</h1>
        <p className="mt-1 text-sm text-[#777386]">Real-time order milestones, delivery OTP reminders, and active offers.</p>
      </div>
      <div className="divide-y divide-[#E8E5F2] overflow-hidden rounded-2xl border border-[#E8E5F2] bg-white">
        {notifications.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#777386]">You are all caught up.</div>
        ) : (
          notifications.map((n) => (
            <div key={n.id} className={`flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between ${n.isRead ? 'bg-white' : 'bg-[#5B21B6]/[0.03]'}`}>
              <div>
                <p className="text-sm font-semibold text-[#191622]">{n.title}</p>
                <p className="mt-0.5 text-xs text-[#777386]">{n.message}</p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                {n.orderId && (
                  <button
                    type="button"
                    onClick={() => {
                      markNotificationRead(n.id);
                      onOpenOrder(n.orderId!);
                    }}
                    className="rounded-lg border border-[#E8E5F2] px-3 py-1.5 text-xs font-semibold text-[#191622] hover:bg-[#F8F7FC]"
                  >
                    Open order
                  </button>
                )}
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => markNotificationRead(n.id)}
                    className="text-xs font-medium text-[#5B21B6] hover:underline"
                  >
                    Mark read
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function ProfileAndSupportView({ onShowTour }: { onShowTour: () => void }) {
  const { user, openAuthModal, logout, customerProfile, addresses, refreshAddresses, toast } = useKiko();
  const [lang, setLang] = useKikoLang();
  const { notifPrefs, updateNotifPrefs } = useCustomerFeatures();
  const [label, setLabel] = useState('Work');
  const [line1, setLine1] = useState('');
  const [city, setCity] = useState('Chennai, Tamil Nadu');
  const [postalCode, setPostalCode] = useState('600040');
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [category, setCategory] = useState<SupportTicket['category']>('ORDER');

  useEffect(() => {
    if (!user) return;
    apiRequest<{ tickets: SupportTicket[] }>('/api/support-tickets')
      .then((res) => setTickets(res.tickets))
      .catch(() => {});
  }, [user]);

  if (!user) {
    return (
      <div className="rounded-2xl border border-[#E8E5F2] bg-white p-12 text-center">
        <h2 className="font-display text-xl font-bold text-[#191622]">Customer profile & support</h2>
        <p className="mt-2 text-sm text-[#777386]">Manage delivery addresses, rewards, and help tickets.</p>
        <div className="mt-5 flex justify-center gap-3">
          <button type="button" onClick={() => openAuthModal('CUSTOMER')} className="rounded-xl bg-[#5B21B6] px-6 py-2.5 text-sm font-semibold text-white">
            Sign in
          </button>
          <button type="button" onClick={onShowTour} className="rounded-xl border border-[#E8E5F2] px-5 py-2.5 text-sm font-semibold text-[#191622]">
            App tour
          </button>
        </div>
      </div>
    );
  }

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest<{ address: Address }>('/api/addresses', {
        method: 'POST',
        body: JSON.stringify({
          label,
          recipientName: user.name,
          phone: user.phone,
          line1,
          city,
          postalCode,
        }),
      });
      setLine1('');
      await refreshAddresses();
      toast('Address saved', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to save address', 'error');
    }
  };

  const handleDeleteAddress = async (id: string) => {
    try {
      await apiRequest(`/api/addresses/${id}`, { method: 'DELETE' });
      await refreshAddresses();
      toast('Address removed');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to remove', 'error');
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ ticket: SupportTicket }>('/api/support-tickets', {
        method: 'POST',
        body: JSON.stringify({ subject, category, message }),
      });
      setTickets((prev) => [res.ticket, ...prev]);
      setSubject('');
      setMessage('');
      toast(`Support ticket ${res.ticket.ticketNumber} created`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to create ticket', 'error');
    }
  };

  return (
    <div className="animate-kiko-in grid gap-8 lg:grid-cols-2">
      {/* Left: Profile & Addresses */}
      <div className="space-y-6">
        <div className="rounded-2xl border border-[#E8E5F2] bg-white p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#191622]">{user.name}</h1>
              <p className="mt-1 text-sm text-[#777386]">{user.email} · {user.phone}</p>
              <p className="mt-2 text-xs font-medium text-[#16A34A]">
                {customerProfile?.loyaltyPoints ?? 0} KIKO reward points
              </p>
            </div>
            <button
              type="button"
              onClick={logout}
              className="rounded-xl border border-[#E8E5F2] px-4 py-2 text-xs font-semibold text-[#191622] hover:bg-[#F8F7FC]"
            >
              Sign out
            </button>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E8E5F2] pt-4">
            <button type="button" onClick={onShowTour} className="text-xs font-semibold text-[#5B21B6] hover:underline">
              Replay KIKO splash & onboarding tour
            </button>
            <div className="flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5 text-[#5B21B6]" />
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${lang === 'en' ? 'bg-[#5B21B6] text-white' : 'bg-[#F8F7FC] text-[#4B4659]'}`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLang('ta')}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${lang === 'ta' ? 'bg-[#5B21B6] text-white' : 'bg-[#F8F7FC] text-[#4B4659]'}`}
              >
                தமிழ்
              </button>
            </div>
          </div>
        </div>

        {/* Notification Preferences */}
        <div className="rounded-2xl border border-[#E8E5F2] bg-white p-6 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#191622]">
            <Bell className="h-4 w-4 text-[#5B21B6]" /> Notification preferences
          </div>
          {([
            ['orderUpdates', 'Live order & rider updates'],
            ['priceDrops', 'Price drop alerts'],
            ['refillReminders', 'Smart refill reminders'],
            ['rewardsAndOffers', 'KIKO Rewards & coupon drops'],
            ['tamilAlerts', 'Receive alerts in Tamil'],
          ] as const).map(([key, labelText]) => (
            <div key={key} className="flex items-center justify-between py-1">
              <span className="text-xs font-medium text-[#3C3749]">{labelText}</span>
              <button
                type="button"
                onClick={() => updateNotifPrefs({ [key]: !notifPrefs[key] })}
                className={`h-5 w-9 rounded-full p-0.5 transition ${notifPrefs[key] ? 'bg-[#5B21B6]' : 'bg-[#E8E5F2]'}`}
                aria-label={labelText}
              >
                <span className={`block h-4 w-4 rounded-full bg-white shadow-sm transition ${notifPrefs[key] ? 'translate-x-4' : ''}`} />
              </button>
            </div>
          ))}
        </div>

        {/* Security & Session */}
        <div className="rounded-2xl border border-[#E8E5F2] bg-white p-6 space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#191622]">
            <ShieldCheck className="h-4 w-4 text-[#16A34A]" /> Security &amp; active session
          </div>
          <p className="text-xs text-[#6B667B]">
            Your session uses an in-memory encrypted bearer token — zero passwords or payment keys are stored in your browser.
          </p>
        </div>

        <div className="rounded-2xl border border-[#E8E5F2] bg-white p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#191622]">
            <MapPin className="h-4 w-4 text-[#5B21B6]" /> Saved addresses
          </div>
          <div className="divide-y divide-[#E8E5F2]">
            {addresses.map((addr) => (
              <div key={addr.id} className="flex items-start justify-between gap-3 py-3">
                <div>
                  <p className="text-xs font-semibold text-[#191622]">
                    {addr.label}{addr.isDefault ? ' · Default' : ''}
                  </p>
                  <p className="text-sm text-[#191622]">{addr.line1}</p>
                  <p className="text-xs text-[#777386]">{addr.city} {addr.postalCode}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteAddress(addr.id)}
                  className="text-[#777386] hover:text-red-600"
                  aria-label="Delete address"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddAddress} className="space-y-2.5 border-t border-[#E8E5F2] pt-4">
            <p className="text-xs font-semibold text-[#191622]">Add new address</p>
            <div className="grid grid-cols-3 gap-2">
              <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Label" required className="rounded-xl border border-[#E8E5F2] px-3 py-2 text-sm outline-none focus:border-[#5B21B6]" />
              <input value={postalCode} onChange={(e) => setPostalCode(e.target.value)} placeholder="ZIP" required className="rounded-xl border border-[#E8E5F2] px-3 py-2 text-sm outline-none focus:border-[#5B21B6]" />
              <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" required className="rounded-xl border border-[#E8E5F2] px-3 py-2 text-sm outline-none focus:border-[#5B21B6]" />
            </div>
            <div className="flex gap-2">
              <input value={line1} onChange={(e) => setLine1(e.target.value)} placeholder="Street address & apartment" required className="flex-1 rounded-xl border border-[#E8E5F2] px-3 py-2 text-sm outline-none focus:border-[#5B21B6]" />
              <button type="submit" className="flex items-center gap-1 rounded-xl bg-[#191622] px-4 py-2 text-xs font-semibold text-white">
                <Plus className="h-3.5 w-3.5" /> Save
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Right: Help & Support */}
      <div className="space-y-6">
        <div className="rounded-2xl border border-[#E8E5F2] bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#191622]">
              <LifeBuoy className="h-4 w-4 text-[#5B21B6]" /> Help &amp; support
            </div>
            <span className="font-mono text-xs font-bold text-[#16A34A]">
              {KIKO_SUPPORT_PHONE_DISPLAY}
            </span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <a
              href={getWhatsAppHref('Hi KIKO, I need support with my account or order.')}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-all hover:bg-[#1FB857]"
            >
              <WhatsAppIcon className="h-4 w-4" />
              WhatsApp Chat
            </a>
            <a
              href={`tel:${KIKO_SUPPORT_PHONE_TEL}`}
              className="flex items-center justify-center gap-2 rounded-xl border border-[#E8E5F2] bg-[#F8F7FC] px-4 py-2.5 text-xs font-bold text-[#191622] transition-colors hover:border-[#5B21B6] hover:text-[#5B21B6]"
            >
              <Phone className="h-3.5 w-3.5" />
              Call Support
            </a>
          </div>
          <form onSubmit={handleCreateTicket} className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <input value={subject} onChange={(e) => setSubject(e.target.value)} required placeholder="Subject" className="col-span-2 rounded-xl border border-[#E8E5F2] px-3.5 py-2.5 text-sm outline-none focus:border-[#5B21B6]" />
              <select value={category} onChange={(e) => setCategory(e.target.value as SupportTicket['category'])} className="rounded-xl border border-[#E8E5F2] bg-white px-3 py-2.5 text-xs outline-none focus:border-[#5B21B6]">
                <option value="ORDER">Order</option>
                <option value="PAYMENT">Payment</option>
                <option value="DELIVERY">Delivery</option>
                <option value="ACCOUNT">Account</option>
              </select>
            </div>
            <textarea rows={3} value={message} onChange={(e) => setMessage(e.target.value)} required placeholder="Tell our support team how we can help..." className="w-full rounded-xl border border-[#E8E5F2] px-3.5 py-2.5 text-sm outline-none focus:border-[#5B21B6]" />
            <button type="submit" className="rounded-xl bg-[#5B21B6] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#7C3AED]">
              Submit ticket
            </button>
          </form>
        </div>

        {tickets.length > 0 && (
          <div className="divide-y divide-[#E8E5F2] overflow-hidden rounded-2xl border border-[#E8E5F2] bg-white">
            {tickets.map((t) => (
              <div key={t.id} className="p-5 space-y-2">
                <div className="flex items-center justify-between text-xs text-[#777386]">
                  <span className="font-mono font-semibold text-[#191622]">{t.ticketNumber}</span>
                  <span>{t.status.replace('_', ' ')}</span>
                </div>
                <p className="text-sm font-semibold text-[#191622]">{t.subject}</p>
                <div className="space-y-1.5 text-xs">
                  {t.messages.map((m, idx) => (
                    <p key={idx} className={m.sender === 'ADMIN' ? 'text-[#16A34A]' : 'text-[#777386]'}>
                      <span className="font-semibold">{m.sender === 'ADMIN' ? 'KIKO Support' : 'You'}:</span> {m.text}
                    </p>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function ParcelBookingView({
  onBack,
  onBooked,
}: {
  onBack: () => void;
  onBooked: (order: Order) => void;
}) {
  const { user, openAuthModal, upsertOrder, toast } = useKiko();
  const [packageType, setPackageType] = useState<'DOCUMENT' | 'PARCEL' | 'FRAGILE' | 'ELECTRONICS'>('DOCUMENT');
  const [weightKg, setWeightKg] = useState(1.2);
  const [pickupAddress, setPickupAddress] = useState('42 Usman Road, T. Nagar, Chennai, Tamil Nadu');
  const [pickupContact, setPickupContact] = useState('+91 98401 12345');
  const [dropAddress, setDropAddress] = useState('18 2nd Avenue, Anna Nagar, Chennai, Tamil Nadu');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [busy, setBusy] = useState(false);

  const estimate = Math.round((packageType === 'DOCUMENT' ? 49 : packageType === 'FRAGILE' ? 89 : 69) + weightKg * 15);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      openAuthModal('CUSTOMER');
      return;
    }
    setBusy(true);
    try {
      const res = await apiRequest<{ order: Order }>('/api/parcels', {
        method: 'POST',
        body: JSON.stringify({ packageType, weightKg, pickupAddress, pickupContact, dropAddress, notes, paymentMethod }),
      });
      upsertOrder(res.order);
      toast(`Courier booked · ${res.order.orderNumber}`, 'success');
      onBooked(res.order);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Booking failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="animate-kiko-in mx-auto max-w-2xl space-y-6">
      <button type="button" onClick={onBack} className="flex items-center gap-1.5 text-sm font-medium text-[#777386] hover:text-[#191622]">
        <ArrowLeft className="h-4 w-4" /> Back home
      </button>
      <div className="rounded-2xl border border-[#E8E5F2] bg-white p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#5B21B6]/10 text-[#5B21B6]">
            <Package className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-[#191622]">Send a parcel or document</h1>
            <p className="text-sm text-[#777386]">Same-hour verified door-to-door courier with live OTP handoff.</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(['DOCUMENT', 'PARCEL', 'FRAGILE', 'ELECTRONICS'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setPackageType(t)}
                className={`rounded-xl border py-2.5 text-xs font-semibold transition-colors ${packageType === t ? 'border-[#5B21B6] bg-[#5B21B6]/5 text-[#191622]' : 'border-[#E8E5F2] text-[#777386]'}`}
              >
                {t.charAt(0) + t.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#191622]">Pickup address</label>
              <input value={pickupAddress} onChange={(e) => setPickupAddress(e.target.value)} required className="w-full rounded-xl border border-[#E8E5F2] px-3.5 py-2.5 text-sm outline-none focus:border-[#5B21B6]" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#191622]">Drop address</label>
              <input value={dropAddress} onChange={(e) => setDropAddress(e.target.value)} required className="w-full rounded-xl border border-[#E8E5F2] px-3.5 py-2.5 text-sm outline-none focus:border-[#5B21B6]" />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#191622]">Pickup phone</label>
              <input value={pickupContact} onChange={(e) => setPickupContact(e.target.value)} required className="w-full rounded-xl border border-[#E8E5F2] px-3.5 py-2.5 text-sm outline-none focus:border-[#5B21B6]" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#191622]">Weight (kg)</label>
              <input type="number" min="0.2" max="25" step="0.1" value={weightKg} onChange={(e) => setWeightKg(Number(e.target.value))} className="w-full rounded-xl border border-[#E8E5F2] px-3.5 py-2.5 font-mono text-sm outline-none focus:border-[#5B21B6]" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#191622]">Payment</label>
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)} className="w-full rounded-xl border border-[#E8E5F2] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#5B21B6]">
                <option value="UPI">UPI</option>
                <option value="CARD">Card</option>
                <option value="COD">Cash on drop</option>
              </select>
            </div>
          </div>
          <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Handling instructions (optional)" className="w-full rounded-xl border border-[#E8E5F2] px-3.5 py-2.5 text-sm outline-none focus:border-[#5B21B6]" />
          <div className="flex items-center justify-between border-t border-[#E8E5F2] pt-4">
            <div>
              <p className="text-xs text-[#777386]">Estimated courier fare</p>
              <p className="font-mono text-xl font-bold tabular-nums text-[#191622]">{formatMoney(estimate)}</p>
            </div>
            <button type="submit" disabled={busy} className="rounded-xl bg-[#5B21B6] px-6 py-3 text-sm font-semibold text-white hover:bg-[#7C3AED]">
              {busy ? 'Booking…' : 'Request pickup'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
