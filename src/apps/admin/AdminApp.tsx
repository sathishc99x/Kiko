import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Bell,
  Bike,
  CreditCard,
  LayoutDashboard,
  LifeBuoy,
  Map as MapIcon,
  Package,
  RefreshCcw,
  Settings,
  ShieldCheck,
  Store,
  Tag,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { LiveMap } from '../../components/LiveMap.tsx';
import { useKiko } from '../../context/KikoContext.tsx';
import { apiRequest } from '../../lib/api.ts';
import {
  formatMoney,
  ORDER_STATUS_META,
  type Category,
  type Coupon,
  type DeliveryPartnerProfile,
  type Order,
  type Payment,
  type PlatformSettings,
  type Product,
  type Refund,
  type Settlement,
  type StoreProfile,
  type SupportTicket,
  type User,
} from '../../shared/types.ts';

type AdminSection =
  | 'overview'
  | 'live'
  | 'orders'
  | 'stores'
  | 'partners'
  | 'customers'
  | 'catalog'
  | 'payments'
  | 'coupons'
  | 'refunds'
  | 'support'
  | 'notifications'
  | 'settings';

interface AdminOverviewData {
  kpis: {
    totalGmv: number;
    commissionRevenue: number;
    totalOrders: number;
    activeOrders: number;
    totalCustomers: number;
    verifiedStores: number;
    pendingVerifications: number;
    onlinePartners: number;
  };
  customers: User[];
  stores: StoreProfile[];
  partners: DeliveryPartnerProfile[];
  categories: Category[];
  products: Product[];
  orders: Order[];
  activeDeliveries: Order[];
  payments: Payment[];
  coupons: Coupon[];
  refunds: Refund[];
  tickets: SupportTicket[];
  settlements: Settlement[];
  settings: PlatformSettings;
  revenueSeries: { label: string; gmv: number; commission: number }[];
  categoryMix: { name: string; stores: number; products: number }[];
}

const NAV_ITEMS: { id: AdminSection; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'live', label: 'Live monitoring', icon: MapIcon },
  { id: 'orders', label: 'Orders', icon: Package },
  { id: 'stores', label: 'Stores & verify', icon: Store },
  { id: 'partners', label: 'Partners & verify', icon: Bike },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'catalog', label: 'Categories & items', icon: BarChart3 },
  { id: 'payments', label: 'Payments & payouts', icon: CreditCard },
  { id: 'coupons', label: 'Coupons', icon: Tag },
  { id: 'refunds', label: 'Refunds', icon: RefreshCcw },
  { id: 'support', label: 'Support tickets', icon: LifeBuoy },
  { id: 'notifications', label: 'Broadcast alerts', icon: Bell },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function AdminApp() {
  const { user, openAuthModal, orders: liveOrders, toast, refreshCatalog } = useKiko();
  const [section, setSection] = useState<AdminSection>('overview');
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(false);

  // Coupons form
  const [couponCode, setCouponCode] = useState('');
  const [couponTitle, setCouponTitle] = useState('');
  const [couponVal, setCouponVal] = useState('10');

  // Broadcast notification
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMsg, setNotifMsg] = useState('');

  // Support reply
  const [replyText, setReplyText] = useState<Record<string, string>>({});

  // Settings draft
  const [commissionRate, setCommissionRate] = useState(13);
  const [baseFee, setBaseFee] = useState(2.99);
  const [freeThreshold, setFreeThreshold] = useState(45);

  // Payment management filters
  const [paySearch, setPaySearch] = useState('');
  const [payStatusFilter, setPayStatusFilter] = useState<string>('ALL');
  const [refundingId, setRefundingId] = useState<string | null>(null);

  const isAdmin = user?.role === 'ADMIN';

  const loadOverview = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const res = await apiRequest<AdminOverviewData>('/api/admin/overview');
      setData(res);
      setCommissionRate(res.settings.platformCommissionRate);
      setBaseFee(res.settings.baseDeliveryFee);
      setFreeThreshold(res.settings.freeDeliveryThreshold);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to load admin data', 'error');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, toast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  if (!isAdmin) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="rounded-3xl border border-[#E8E5F2] bg-white p-10">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#191622]/10 text-[#191622]">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="mt-5 font-display text-2xl font-bold text-[#191622]">KIKO Admin Console</h1>
          <p className="mt-2 text-sm text-[#777386]">
            Restricted to platform administrators (demo: <span className="font-mono text-[#191622]">admin@kiko.app</span>) for live fleet monitoring, verifications, payouts, refunds, and settings.
          </p>
          <button
            type="button"
            onClick={() => openAuthModal('ADMIN')}
            className="mt-6 rounded-xl bg-[#191622] px-6 py-3 text-sm font-semibold text-white hover:bg-[#5B21B6]"
          >
            Sign in as Admin
          </button>
        </div>
      </main>
    );
  }

  const monitoredOrders =
    liveOrders.length > 0
      ? liveOrders.filter((o) => ['PARTNER_ASSIGNED', 'PICKED_UP', 'OUT_FOR_DELIVERY'].includes(o.status))
      : data?.activeDeliveries || [];

  return (
    <div className="mx-auto flex max-w-[1440px] flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full shrink-0 border-b border-[#E8E5F2] bg-white lg:min-h-[calc(100vh-65px)] lg:w-60 lg:border-b-0 lg:border-r">
        <div className="flex overflow-x-auto p-3 lg:flex-col lg:gap-0.5 lg:p-4 no-scrollbar">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${active ? 'bg-[#191622] text-white' : 'text-[#777386] hover:bg-[#F8F7FC] hover:text-[#191622]'}`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Main Workspace */}
      <main className="min-w-0 flex-1 space-y-6 p-4 sm:p-6 lg:p-8 animate-kiko-in">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#777386]">Admin Console / {NAV_ITEMS.find((n) => n.id === section)?.label}</p>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#191622]">
              {NAV_ITEMS.find((n) => n.id === section)?.label}
            </h1>
          </div>
          <button
            type="button"
            onClick={loadOverview}
            disabled={loading}
            className="rounded-xl border border-[#E8E5F2] bg-white px-4 py-2 text-xs font-semibold text-[#191622] hover:bg-[#F8F7FC]"
          >
            {loading ? 'Refreshing…' : 'Refresh data'}
          </button>
        </div>

        {!data ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-24 animate-pulse rounded-2xl bg-[#E8E5F2]/60" />
            ))}
          </div>
        ) : (
          <>
            {section === 'overview' && (
              <div className="space-y-6">
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {[
                    { label: 'Total GMV', value: formatMoney(data.kpis.totalGmv), note: `${data.kpis.totalOrders} total orders` },
                    { label: 'Platform commission', value: formatMoney(data.kpis.commissionRevenue), note: `${data.settings.platformCommissionRate}% base rate` },
                    { label: 'Online partners', value: String(data.kpis.onlinePartners), note: `${monitoredOrders.length} live route(s)` },
                    { label: 'Pending approvals', value: String(data.kpis.pendingVerifications), note: `${data.kpis.verifiedStores} verified stores` },
                  ].map((k) => (
                    <div key={k.label} className="rounded-2xl border border-[#E8E5F2] bg-white p-5">
                      <p className="text-xs text-[#777386]">{k.label}</p>
                      <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#191622]">{k.value}</p>
                      <p className="mt-1 text-xs text-[#777386]">{k.note}</p>
                    </div>
                  ))}
                </div>

                <div className="grid gap-6 xl:grid-cols-2">
                  <div className="rounded-2xl border border-[#E8E5F2] bg-white p-6">
                    <h2 className="font-display text-sm font-bold text-[#191622]">GMV & commission trajectory</h2>
                    <div className="mt-4 h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={data.revenueSeries}>
                          <XAxis dataKey="label" stroke="#777386" fontSize={12} tickLine={false} axisLine={false} />
                          <YAxis stroke="#777386" fontSize={12} tickLine={false} axisLine={false} />
                          <Tooltip formatter={(val) => `₹${val}`} />
                          <Area type="monotone" dataKey="gmv" stroke="#191622" fill="#191622" fillOpacity={0.08} strokeWidth={2} />
                          <Area type="monotone" dataKey="commission" stroke="#5B21B6" fill="#5B21B6" fillOpacity={0.18} strokeWidth={2} />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                  <div className="rounded-2xl border border-[#E8E5F2] bg-white p-6">
                    <h2 className="font-display text-sm font-bold text-[#191622]">Catalog mix by category</h2>
                    <div className="mt-4 h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={data.categoryMix}>
                          <XAxis dataKey="name" stroke="#777386" fontSize={11} tickLine={false} axisLine={false} />
                          <YAxis stroke="#777386" fontSize={12} tickLine={false} axisLine={false} />
                          <Tooltip />
                          <Bar dataKey="products" fill="#5B21B6" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {section === 'live' && (
              <div className="space-y-5">
                <LiveMap orders={monitoredOrders.length > 0 ? monitoredOrders : data.orders.slice(0, 2)} heightClass="h-[440px]" showFleetLegend />
                <div className="divide-y divide-[#E8E5F2] overflow-hidden rounded-2xl border border-[#E8E5F2] bg-white">
                  {monitoredOrders.length === 0 ? (
                    <div className="p-8 text-center text-sm text-[#777386]">No riders currently en route.</div>
                  ) : (
                    monitoredOrders.map((o) => (
                      <div key={o.id} className="flex flex-wrap items-center justify-between gap-4 p-4 text-sm">
                        <div>
                          <span className="font-mono font-semibold text-[#191622]">{o.orderNumber}</span>
                          <span className="mx-2 text-[#777386]">·</span>
                          <span className="text-[#191622]">{o.storeName} → {o.deliveryAddress.line1}</span>
                        </div>
                        <div className="text-xs text-[#777386]">
                          {o.partnerName} · <span className="font-mono tabular-nums text-[#5B21B6]">{o.routeProgress}%</span> · ETA {o.estimatedMinutes} min
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {section === 'orders' && (
              <div className="overflow-x-auto rounded-2xl border border-[#E8E5F2] bg-white">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#E8E5F2] bg-[#F8F7FC]/70 text-xs text-[#777386]">
                    <tr>
                      <th className="px-4 py-3 font-medium">Order</th>
                      <th className="px-4 py-3 font-medium">Customer</th>
                      <th className="px-4 py-3 font-medium">Store</th>
                      <th className="px-4 py-3 font-medium">Order status</th>
                      <th className="px-4 py-3 font-medium">Payment</th>
                      <th className="px-4 py-3 font-medium text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8E5F2]">
                    {data.orders.map((o) => (
                      <tr key={o.id} className="hover:bg-[#F8F7FC]/50">
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-[#191622]">{o.orderNumber}</td>
                        <td className="px-4 py-3 text-[#191622]">{o.customerName}</td>
                        <td className="px-4 py-3 text-[#777386]">{o.storeName}</td>
                        <td className="px-4 py-3 text-xs font-medium text-[#191622]">{ORDER_STATUS_META[o.status].label}</td>
                        <td className="px-4 py-3 text-xs text-[#777386]">{o.paymentStatus} · {o.paymentMethod}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold">{formatMoney(o.totalAmount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {section === 'stores' && (
              <div className="divide-y divide-[#E8E5F2] overflow-hidden rounded-2xl border border-[#E8E5F2] bg-white">
                {data.stores.map((st) => (
                  <div key={st.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="font-display text-base font-bold text-[#191622]">{st.name}</p>
                      <p className="text-xs text-[#777386]">{st.address} · {st.commissionRate}% commission · {st.verificationStatus}</p>
                    </div>
                    <div className="flex gap-2">
                      {st.verificationStatus !== 'VERIFIED' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await apiRequest(`/api/admin/stores/${st.id}/verify`, { method: 'PATCH', body: JSON.stringify({ status: 'VERIFIED' }) });
                            await loadOverview();
                            await refreshCatalog();
                            toast(`${st.name} verified`, 'success');
                          }}
                          className="rounded-xl bg-[#16A34A] px-3.5 py-2 text-xs font-semibold text-white"
                        >
                          Approve
                        </button>
                      )}
                      {st.verificationStatus !== 'SUSPENDED' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await apiRequest(`/api/admin/stores/${st.id}/verify`, { method: 'PATCH', body: JSON.stringify({ status: 'SUSPENDED' }) });
                            await loadOverview();
                            await refreshCatalog();
                            toast(`${st.name} suspended`);
                          }}
                          className="rounded-xl border border-[#E8E5F2] px-3.5 py-2 text-xs font-semibold text-[#777386] hover:text-red-600"
                        >
                          Suspend
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {section === 'partners' && (
              <div className="divide-y divide-[#E8E5F2] overflow-hidden rounded-2xl border border-[#E8E5F2] bg-white">
                {data.partners.map((p) => (
                  <div key={p.userId} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="font-display text-base font-bold text-[#191622]">{p.name}</p>
                      <p className="text-xs text-[#777386]">
                        {p.vehicleType.replace('_', ' ')} · {p.vehicleNumber} · {p.isOnline ? 'Online' : 'Offline'} · {p.verificationStatus} · {p.completedDeliveries} trips
                      </p>
                    </div>
                    <div className="flex gap-2">
                      {p.verificationStatus !== 'VERIFIED' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await apiRequest(`/api/admin/partners/${p.userId}/verify`, { method: 'PATCH', body: JSON.stringify({ status: 'VERIFIED' }) });
                            await loadOverview();
                            toast(`${p.name} verified`, 'success');
                          }}
                          className="rounded-xl bg-[#16A34A] px-3.5 py-2 text-xs font-semibold text-white"
                        >
                          Verify partner
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {section === 'customers' && (
              <div className="overflow-x-auto rounded-2xl border border-[#E8E5F2] bg-white">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#E8E5F2] bg-[#F8F7FC]/70 text-xs text-[#777386]">
                    <tr>
                      <th className="px-4 py-3 font-medium">Name</th>
                      <th className="px-4 py-3 font-medium">Email</th>
                      <th className="px-4 py-3 font-medium">Phone</th>
                      <th className="px-4 py-3 font-medium text-right">Joined</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8E5F2]">
                    {data.customers.map((c) => (
                      <tr key={c.id}>
                        <td className="px-4 py-3 font-semibold text-[#191622]">{c.name}</td>
                        <td className="px-4 py-3 text-[#777386]">{c.email}</td>
                        <td className="px-4 py-3 font-mono text-xs text-[#191622]">{c.phone}</td>
                        <td className="px-4 py-3 text-right text-xs text-[#777386]">{new Date(c.createdAt).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {section === 'catalog' && (
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="divide-y divide-[#E8E5F2] overflow-hidden rounded-2xl border border-[#E8E5F2] bg-white">
                  {data.categories.map((c) => (
                    <div key={c.id} className="flex items-center justify-between p-4 text-sm">
                      <div>
                        <p className="font-semibold text-[#191622]">{c.name}</p>
                        <p className="text-xs text-[#777386]">{c.description}</p>
                      </div>
                      <span className="font-mono text-xs text-[#777386]">{c.deliveryEta}</span>
                    </div>
                  ))}
                </div>
                <div className="divide-y divide-[#E8E5F2] overflow-hidden rounded-2xl border border-[#E8E5F2] bg-white max-h-[420px] overflow-y-auto">
                  {data.products.map((p) => (
                    <div key={p.id} className="flex items-center justify-between p-4 text-sm">
                      <div>
                        <p className="font-medium text-[#191622]">{p.name}</p>
                        <p className="text-xs text-[#777386]">{p.inStock ? `${p.stockQty} in stock` : 'Out of stock'}</p>
                      </div>
                      <span className="font-mono text-xs font-semibold tabular-nums">{formatMoney(p.price)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {section === 'payments' && (() => {
              const enrichedPayments = data.payments.map((p) => {
                const ord = data.orders.find((o) => o.id === p.orderId);
                return {
                  ...p,
                  orderNumber: p.orderNumber || ord?.orderNumber || p.orderId,
                  customerName: p.customerName || ord?.customerName || 'Customer',
                };
              });
              const filteredPayments = enrichedPayments.filter((p) => {
                if (payStatusFilter !== 'ALL' && p.status !== payStatusFilter) return false;
                const q = paySearch.trim().toLowerCase();
                if (!q) return true;
                return (
                  p.orderNumber.toLowerCase().includes(q) ||
                  p.customerName.toLowerCase().includes(q) ||
                  p.gatewayRef.toLowerCase().includes(q) ||
                  (p.razorpayOrderId || '').toLowerCase().includes(q) ||
                  (p.razorpayPaymentId || '').toLowerCase().includes(q)
                );
              });
              const paidTotal = enrichedPayments.filter((p) => p.status === 'PAID').reduce((s, p) => s + p.amount, 0);
              const paidCount = enrichedPayments.filter((p) => p.status === 'PAID').length;
              const pendingCount = enrichedPayments.filter((p) => p.status === 'PENDING').length;
              const failedCount = enrichedPayments.filter((p) => p.status === 'FAILED').length;
              const refundedCount = enrichedPayments.filter((p) => p.status === 'REFUNDED').length;

              return (
                <div className="space-y-5">
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                    {[
                      { label: 'Total transactions', value: String(enrichedPayments.length), note: formatMoney(paidTotal) + ' collected' },
                      { label: 'Successful', value: String(paidCount), note: 'Verified paid' },
                      { label: 'Pending', value: String(pendingCount), note: 'Awaiting capture' },
                      { label: 'Failed', value: String(failedCount), note: 'Declined / invalid' },
                      { label: 'Refunded', value: String(refundedCount), note: 'Returned to customer' },
                    ].map((k) => (
                      <div key={k.label} className="rounded-2xl border border-[#E8E5F2] bg-white p-4">
                        <p className="text-xs text-[#777386]">{k.label}</p>
                        <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums text-[#191622]">{k.value}</p>
                        <p className="mt-0.5 text-[11px] text-[#777386]">{k.note}</p>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E8E5F2] bg-white p-4">
                    <input
                      value={paySearch}
                      onChange={(e) => setPaySearch(e.target.value)}
                      placeholder="Search order ID, customer, or Razorpay ID..."
                      className="w-full max-w-sm rounded-xl border border-[#E8E5F2] bg-[#F8F7FC] px-3.5 py-2 text-xs outline-none focus:border-[#5B21B6]"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {['ALL', 'PAID', 'PENDING', 'FAILED', 'REFUNDED'].map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setPayStatusFilter(st)}
                          className={`rounded-full px-3 py-1.5 text-[11px] font-bold transition-colors ${payStatusFilter === st ? 'bg-[#5B21B6] text-white' : 'bg-[#F8F7FC] text-[#777386] hover:text-[#191622]'}`}
                        >
                          {st === 'ALL' ? 'All' : st}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="overflow-x-auto rounded-2xl border border-[#E8E5F2] bg-white">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-[#E8E5F2] bg-[#F8F7FC] text-xs text-[#777386]">
                        <tr>
                          <th className="px-4 py-3 font-semibold">Order</th>
                          <th className="px-4 py-3 font-semibold">Customer</th>
                          <th className="px-4 py-3 font-semibold">Razorpay / Ref ID</th>
                          <th className="px-4 py-3 font-semibold">Method</th>
                          <th className="px-4 py-3 font-semibold">Status</th>
                          <th className="px-4 py-3 font-semibold">Timestamp</th>
                          <th className="px-4 py-3 font-semibold text-right">Amount</th>
                          <th className="px-4 py-3 font-semibold text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E8E5F2]">
                        {filteredPayments.length === 0 ? (
                          <tr>
                            <td colSpan={8} className="px-4 py-10 text-center text-xs text-[#777386]">
                              No transactions match your current filter.
                            </td>
                          </tr>
                        ) : (
                          filteredPayments.map((p) => (
                            <tr key={p.id} className="hover:bg-[#F8F7FC]/60">
                              <td className="px-4 py-3 font-mono text-xs font-bold text-[#191622]">{p.orderNumber}</td>
                              <td className="px-4 py-3 text-xs font-medium text-[#191622]">{p.customerName}</td>
                              <td className="px-4 py-3 font-mono text-[11px] text-[#777386]">
                                {p.razorpayPaymentId || p.gatewayRef}
                              </td>
                              <td className="px-4 py-3 text-xs text-[#777386]">{p.method}</td>
                              <td className="px-4 py-3">
                                <span
                                  className={`inline-flex rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                                    p.status === 'PAID'
                                      ? 'bg-[#16A34A]/10 text-[#16A34A]'
                                      : p.status === 'FAILED'
                                        ? 'bg-red-50 text-[#DC2626]'
                                        : p.status === 'REFUNDED'
                                          ? 'bg-[#5B21B6]/10 text-[#5B21B6]'
                                          : 'bg-[#FDE047]/35 text-[#191622]'
                                  }`}
                                >
                                  {p.status}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-[11px] text-[#777386] whitespace-nowrap">
                                {new Date(p.createdAt).toLocaleString()}
                              </td>
                              <td className="px-4 py-3 text-right font-mono tabular-nums font-bold text-[#191622]">
                                {formatMoney(p.amount)}
                              </td>
                              <td className="px-4 py-3 text-right">
                                {p.status === 'PAID' ? (
                                  <button
                                    type="button"
                                    disabled={refundingId === p.id}
                                    onClick={async () => {
                                      setRefundingId(p.id);
                                      try {
                                        await apiRequest(`/api/admin/payments/${p.id}/refund`, { method: 'POST' });
                                        await loadOverview();
                                        toast(`Refunded ${p.orderNumber}`, 'success');
                                      } catch (err) {
                                        toast(err instanceof Error ? err.message : 'Refund failed', 'error');
                                      } finally {
                                        setRefundingId(null);
                                      }
                                    }}
                                    className="rounded-lg border border-[#E8E5F2] px-2.5 py-1 text-[11px] font-bold text-[#5B21B6] hover:border-[#5B21B6] disabled:opacity-50"
                                  >
                                    {refundingId === p.id ? 'Refunding…' : 'Refund'}
                                  </button>
                                ) : (
                                  <span className="text-[11px] text-[#777386]">—</span>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()}

            {section === 'coupons' && (
              <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
                <div className="divide-y divide-[#E8E5F2] overflow-hidden rounded-2xl border border-[#E8E5F2] bg-white">
                  {data.coupons.map((c) => (
                    <div key={c.id} className="flex items-center justify-between gap-4 p-4">
                      <div>
                        <p className="font-mono text-sm font-bold text-[#191622]">{c.code}</p>
                        <p className="text-xs text-[#777386]">{c.title} · {c.usageCount} uses</p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiRequest(`/api/admin/coupons/${c.id}`, { method: 'PATCH' });
                          await loadOverview();
                        }}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${c.isActive ? 'bg-[#16A34A]/10 text-[#16A34A]' : 'bg-[#F8F7FC] text-[#777386]'}`}
                      >
                        {c.isActive ? 'Active' : 'Paused'}
                      </button>
                    </div>
                  ))}
                </div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await apiRequest('/api/admin/coupons', {
                      method: 'POST',
                      body: JSON.stringify({
                        code: couponCode,
                        title: couponTitle,
                        description: 'Platform promotional offer',
                        discountType: 'PERCENT',
                        discountValue: Number(couponVal),
                        minOrder: 15,
                        maxDiscount: 15,
                        expiresAt: '2027-12-31',
                      }),
                    });
                    setCouponCode('');
                    setCouponTitle('');
                    await loadOverview();
                    await refreshCatalog();
                    toast('Coupon created', 'success');
                  }}
                  className="h-fit rounded-2xl border border-[#E8E5F2] bg-white p-6 space-y-3"
                >
                  <h2 className="text-sm font-semibold text-[#191622]">Create coupon</h2>
                  <input required placeholder="CODE (e.g. WELCOME20)" value={couponCode} onChange={(e) => setCouponCode(e.target.value.toUpperCase())} className="w-full rounded-xl border border-[#E8E5F2] px-3.5 py-2.5 font-mono text-xs uppercase outline-none focus:border-[#5B21B6]" />
                  <input required placeholder="Offer title" value={couponTitle} onChange={(e) => setCouponTitle(e.target.value)} className="w-full rounded-xl border border-[#E8E5F2] px-3.5 py-2.5 text-sm outline-none focus:border-[#5B21B6]" />
                  <input required type="number" min="1" max="50" placeholder="% Discount" value={couponVal} onChange={(e) => setCouponVal(e.target.value)} className="w-full rounded-xl border border-[#E8E5F2] px-3.5 py-2.5 font-mono text-sm outline-none focus:border-[#5B21B6]" />
                  <button type="submit" className="w-full rounded-xl bg-[#5B21B6] py-2.5 text-xs font-semibold text-white">Add coupon</button>
                </form>
              </div>
            )}

            {section === 'refunds' && (
              <div className="divide-y divide-[#E8E5F2] overflow-hidden rounded-2xl border border-[#E8E5F2] bg-white">
                {data.refunds.map((r) => (
                  <div key={r.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="font-mono text-xs text-[#777386]">{r.orderNumber} · {r.status} · {r.customerName}</p>
                      <p className="text-sm font-medium text-[#191622]">{r.reason}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-sm font-bold tabular-nums">{formatMoney(r.amount)}</span>
                      {r.status === 'REQUESTED' && (
                        <>
                          <button
                            type="button"
                            onClick={async () => {
                              await apiRequest(`/api/admin/refunds/${r.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'PROCESSED' }) });
                              await loadOverview();
                              toast('Refund processed', 'success');
                            }}
                            className="rounded-xl bg-[#16A34A] px-3 py-1.5 text-xs font-semibold text-white"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await apiRequest(`/api/admin/refunds/${r.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'REJECTED' }) });
                              await loadOverview();
                            }}
                            className="rounded-xl border border-[#E8E5F2] px-3 py-1.5 text-xs font-semibold text-[#777386]"
                          >
                            Reject
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {section === 'support' && (
              <div className="space-y-4">
                {data.tickets.map((t) => (
                  <div key={t.id} className="rounded-2xl border border-[#E8E5F2] bg-white p-5 space-y-3">
                    <div className="flex justify-between text-xs text-[#777386]">
                      <span className="font-mono font-semibold text-[#191622]">{t.ticketNumber} · {t.userName} ({t.userRole})</span>
                      <span>{t.status}</span>
                    </div>
                    <p className="font-semibold text-[#191622]">{t.subject}</p>
                    <div className="space-y-1 text-xs text-[#777386]">
                      {t.messages.map((m, i) => (
                        <p key={i} className={m.sender === 'ADMIN' ? 'text-[#16A34A]' : ''}>
                          <span className="font-semibold">{m.sender}:</span> {m.text}
                        </p>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <input
                        placeholder="Write reply..."
                        value={replyText[t.id] || ''}
                        onChange={(e) => setReplyText((prev) => ({ ...prev, [t.id]: e.target.value }))}
                        className="flex-1 rounded-xl border border-[#E8E5F2] px-3 py-2 text-xs outline-none focus:border-[#5B21B6]"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          const text = replyText[t.id];
                          if (!text?.trim()) return;
                          await apiRequest(`/api/support-tickets/${t.id}/reply`, { method: 'POST', body: JSON.stringify({ text, status: 'RESOLVED' }) });
                          setReplyText((prev) => ({ ...prev, [t.id]: '' }));
                          await loadOverview();
                          toast('Reply sent & ticket resolved', 'success');
                        }}
                        className="rounded-xl bg-[#191622] px-4 py-2 text-xs font-semibold text-white"
                      >
                        Resolve
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {section === 'notifications' && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiRequest('/api/admin/notifications/broadcast', {
                    method: 'POST',
                    body: JSON.stringify({ title: notifTitle, message: notifMsg }),
                  });
                  setNotifTitle('');
                  setNotifMsg('');
                  toast('Broadcast sent across all connected apps', 'success');
                }}
                className="max-w-xl rounded-2xl border border-[#E8E5F2] bg-white p-6 space-y-4"
              >
                <h2 className="text-sm font-semibold text-[#191622]">Send live platform notification</h2>
                <input required placeholder="Notification title" value={notifTitle} onChange={(e) => setNotifTitle(e.target.value)} className="w-full rounded-xl border border-[#E8E5F2] px-3.5 py-2.5 text-sm outline-none focus:border-[#5B21B6]" />
                <textarea required rows={3} placeholder="Message body..." value={notifMsg} onChange={(e) => setNotifMsg(e.target.value)} className="w-full rounded-xl border border-[#E8E5F2] px-3.5 py-2.5 text-sm outline-none focus:border-[#5B21B6]" />
                <button type="submit" className="rounded-xl bg-[#5B21B6] px-5 py-2.5 text-xs font-semibold text-white">Send broadcast</button>
              </form>
            )}

            {section === 'settings' && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiRequest('/api/admin/settings', {
                    method: 'PATCH',
                    body: JSON.stringify({
                      platformCommissionRate: Number(commissionRate),
                      baseDeliveryFee: Number(baseFee),
                      freeDeliveryThreshold: Number(freeThreshold),
                    }),
                  });
                  await loadOverview();
                  await refreshCatalog();
                  toast('Platform settings updated', 'success');
                }}
                className="max-w-lg rounded-2xl border border-[#E8E5F2] bg-white p-6 space-y-4"
              >
                <h2 className="text-sm font-semibold text-[#191622]">Global economics & fees</h2>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#191622]">Commission rate (%)</label>
                  <input type="number" min="1" max="40" value={commissionRate} onChange={(e) => setCommissionRate(Number(e.target.value))} className="w-full rounded-xl border border-[#E8E5F2] px-3.5 py-2.5 font-mono text-sm outline-none focus:border-[#5B21B6]" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#191622]">Base delivery fee ($)</label>
                  <input type="number" step="0.01" min="0" value={baseFee} onChange={(e) => setBaseFee(Number(e.target.value))} className="w-full rounded-xl border border-[#E8E5F2] px-3.5 py-2.5 font-mono text-sm outline-none focus:border-[#5B21B6]" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#191622]">Free delivery threshold ($)</label>
                  <input type="number" min="0" value={freeThreshold} onChange={(e) => setFreeThreshold(Number(e.target.value))} className="w-full rounded-xl border border-[#E8E5F2] px-3.5 py-2.5 font-mono text-sm outline-none focus:border-[#5B21B6]" />
                </div>
                <button type="submit" className="rounded-xl bg-[#191622] px-5 py-2.5 text-xs font-semibold text-white">Save settings</button>
              </form>
            )}
          </>
        )}
      </main>
    </div>
  );
}
