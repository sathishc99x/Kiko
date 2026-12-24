import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Plus,
  Store,
  Trash2,
} from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useKiko } from '../../context/KikoContext.tsx';
import { apiRequest } from '../../lib/api.ts';
import {
  formatMoney,
  ORDER_STATUS_META,
  type Order,
  type Product,
  type Review,
  type Settlement,
  type StoreProfile,
} from '../../shared/types.ts';

type StoreTab = 'orders' | 'products' | 'analytics' | 'payouts' | 'settings';

export function StoreApp() {
  const { user, openAuthModal, products, orders, upsertOrder, refreshCatalog, toast } = useKiko();
  const [tab, setTab] = useState<StoreTab>('orders');
  const [myStores, setMyStores] = useState<StoreProfile[]>([]);
  const [selectedStoreId, setSelectedStoreId] = useState<string>('');
  const [revenue, setRevenue] = useState(0);
  const [dailySeries, setDailySeries] = useState<{ day: string; revenue: number; orders: number }[]>([]);
  const [settlements, setSettlements] = useState<Settlement[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [busy, setBusy] = useState(false);

  // Add Product Form
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newUnit, setNewUnit] = useState('1 unit');
  const [newPrice, setNewPrice] = useState('12.50');
  const [newStock, setNewStock] = useState('25');

  const isAuthorized = user && (user.role === 'STORE_PARTNER' || user.role === 'ADMIN');

  const loadAnalytics = useCallback(async () => {
    if (!isAuthorized) return;
    try {
      const data = await apiRequest<{
        stores: StoreProfile[];
        totalRevenue: number;
        settlements: Settlement[];
        reviews: Review[];
        dailySeries: { day: string; revenue: number; orders: number }[];
      }>('/api/store/analytics');
      setMyStores(data.stores);
      if (data.stores.length > 0 && !selectedStoreId) {
        setSelectedStoreId(data.stores[0].id);
      }
      setRevenue(data.totalRevenue);
      setSettlements(data.settlements);
      setReviews(data.reviews);
      setDailySeries(data.dailySeries);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to load store analytics', 'error');
    }
  }, [isAuthorized, selectedStoreId, toast]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  if (!isAuthorized) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="rounded-3xl border border-[#E8E5F2] bg-white p-10">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#5B21B6]/10 text-[#5B21B6]">
            <Store className="h-6 w-6" />
          </div>
          <h1 className="mt-5 font-display text-2xl font-bold text-[#191622]">KIKO Store Partner App</h1>
          <p className="mt-2 text-sm text-[#777386]">
            Sign in with a merchant account (demo: <span className="font-mono text-[#191622]">store@kiko.app</span>) to manage inventory, accept orders, prepare items, and track revenue.
          </p>
          <button
            type="button"
            onClick={() => openAuthModal('STORE_PARTNER')}
            className="mt-6 rounded-xl bg-[#5B21B6] px-6 py-3 text-sm font-semibold text-white hover:bg-[#7C3AED]"
          >
            Sign in as Store Partner
          </button>
        </div>
      </main>
    );
  }

  const activeStore = myStores.find((s) => s.id === selectedStoreId) || myStores[0];
  const storeOrders = orders.filter((o) => activeStore && o.storeId === activeStore.id);
  const storeProducts = products.filter((p) => activeStore && p.storeId === activeStore.id);

  const handleOrderAction = async (orderId: string, action: 'ACCEPT' | 'REJECT' | 'START_PREP' | 'MARK_READY') => {
    setBusy(true);
    try {
      const res = await apiRequest<{ order: Order }>(`/api/orders/${orderId}/store-action`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      upsertOrder(res.order);
      toast(`${res.order.orderNumber} → ${ORDER_STATUS_META[res.order.status].label}`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Action failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore) return;
    setBusy(true);
    try {
      await apiRequest<{ product: Product }>('/api/products', {
        method: 'POST',
        body: JSON.stringify({
          storeId: activeStore.id,
          name: newName,
          description: newDesc,
          unitLabel: newUnit,
          price: Number(newPrice),
          stockQty: Number(newStock),
          inStock: true,
          imageKey: activeStore.imageKey === 'hero' ? 'food' : activeStore.imageKey,
        }),
      });
      setNewName('');
      setNewDesc('');
      await refreshCatalog();
      toast('Product added to catalog', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not create product', 'error');
    } finally {
      setBusy(false);
    }
  };

  const toggleProductStock = async (p: Product) => {
    try {
      await apiRequest(`/api/products/${p.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ inStock: !p.inStock, stockQty: !p.inStock && p.stockQty === 0 ? 15 : p.stockQty }),
      });
      await refreshCatalog();
      toast(`${p.name} marked ${!p.inStock ? 'in stock' : 'out of stock'}`);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Update failed', 'error');
    }
  };

  const deleteProduct = async (id: string) => {
    try {
      await apiRequest(`/api/products/${id}`, { method: 'DELETE' });
      await refreshCatalog();
      toast('Product deleted');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  };

  return (
    <main className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8 animate-kiko-in">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs text-[#777386]">
            Store Partner · {activeStore?.verificationStatus || 'VERIFIED'} · {activeStore?.isOpen ? 'Accepting orders' : 'Paused'}
          </p>
          <div className="mt-1 flex items-center gap-3">
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#191622]">
              {activeStore?.name || 'Store dashboard'}
            </h1>
            {myStores.length > 1 && (
              <select
                value={selectedStoreId}
                onChange={(e) => setSelectedStoreId(e.target.value)}
                className="rounded-lg border border-[#E8E5F2] bg-white px-2.5 py-1 text-xs font-medium text-[#191622]"
              >
                {myStores.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex rounded-xl border border-[#E8E5F2] bg-white p-1">
            {([
              ['orders', 'Orders'],
              ['products', 'Products'],
              ['analytics', 'Analytics'],
              ['payouts', 'Payouts'],
              ['settings', 'Settings'],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${tab === id ? 'bg-[#191622] text-white' : 'text-[#777386] hover:text-[#191622]'}`}
              >
                {label}
              </button>
            ))}
          </div>
          {activeStore && (
            <button
              type="button"
              onClick={async () => {
                await apiRequest(`/api/stores/${activeStore.id}/profile`, {
                  method: 'PATCH',
                  body: JSON.stringify({ isOpen: !activeStore.isOpen }),
                });
                await loadAnalytics();
                await refreshCatalog();
                toast(activeStore.isOpen ? 'Store paused' : 'Store reopened');
              }}
              className={`rounded-xl px-4 py-2 text-xs font-semibold ${activeStore.isOpen ? 'bg-[#16A34A] text-white' : 'border border-[#E8E5F2] bg-white text-[#191622]'}`}
            >
              {activeStore.isOpen ? 'Open' : 'Paused'}
            </button>
          )}
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E8E5F2] bg-white p-5">
          <p className="text-xs text-[#777386]">Live store revenue</p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#191622]">{formatMoney(revenue)}</p>
        </div>
        <div className="rounded-2xl border border-[#E8E5F2] bg-white p-5">
          <p className="text-xs text-[#777386]">Active tickets</p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#191622]">
            {storeOrders.filter((o) => !['DELIVERED', 'REJECTED', 'CANCELLED'].includes(o.status)).length}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E8E5F2] bg-white p-5">
          <p className="text-xs text-[#777386]">Catalog products</p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#191622]">{storeProducts.length}</p>
        </div>
        <div className="rounded-2xl border border-[#E8E5F2] bg-white p-5">
          <p className="text-xs text-[#777386]">Store rating</p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#191622]">{activeStore?.rating.toFixed(1) ?? '—'}</p>
        </div>
      </div>

      {tab === 'orders' && (
        <div className="divide-y divide-[#E8E5F2] overflow-hidden rounded-2xl border border-[#E8E5F2] bg-white">
          {storeOrders.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#777386]">No orders for this store yet.</div>
          ) : (
            storeOrders.map((order) => (
              <div key={order.id} className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#777386]">
                    <span className="font-mono font-semibold text-[#191622]">{order.orderNumber}</span>
                    <span aria-hidden="true">·</span>
                    <span className={order.status === 'DELIVERED' ? 'font-semibold text-[#16A34A]' : 'font-semibold text-[#5B21B6]'}>
                      {ORDER_STATUS_META[order.status].label}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{order.customerName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{formatMoney(order.subtotal)}</span>
                  </div>
                  <p className="text-sm font-medium text-[#191622]">
                    {order.items.map((i) => `${i.quantity}× ${i.productName}`).join(', ')}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {order.status === 'PLACED' && (
                    <>
                      <button type="button" disabled={busy} onClick={() => handleOrderAction(order.id, 'ACCEPT')} className="rounded-xl bg-[#5B21B6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED]">
                        Accept order
                      </button>
                      <button type="button" disabled={busy} onClick={() => handleOrderAction(order.id, 'REJECT')} className="rounded-xl border border-[#E8E5F2] px-3.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50">
                        Reject
                      </button>
                    </>
                  )}
                  {order.status === 'STORE_ACCEPTED' && (
                    <button type="button" disabled={busy} onClick={() => handleOrderAction(order.id, 'START_PREP')} className="rounded-xl bg-[#191622] px-4 py-2 text-xs font-semibold text-white">
                      Start preparing
                    </button>
                  )}
                  {order.status === 'PREPARING' && (
                    <button type="button" disabled={busy} onClick={() => handleOrderAction(order.id, 'MARK_READY')} className="flex items-center gap-1.5 rounded-xl bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Mark ready for pickup
                    </button>
                  )}
                  {!['PLACED', 'STORE_ACCEPTED', 'PREPARING'].includes(order.status) && (
                    <span className="text-xs text-[#777386]">
                      {order.partnerName ? `Assigned to ${order.partnerName}` : 'Waiting for rider'}
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'products' && (
        <div className="grid gap-8 lg:grid-cols-[1.5fr_1fr]">
          <div className="overflow-x-auto rounded-2xl border border-[#E8E5F2] bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E8E5F2] bg-[#F8F7FC]/70 text-xs text-[#777386]">
                <tr>
                  <th className="px-4 py-3 font-medium">Product</th>
                  <th className="px-4 py-3 font-medium text-right">Price</th>
                  <th className="px-4 py-3 font-medium text-right">Stock</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E5F2]">
                {storeProducts.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F8F7FC]/50">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#191622]">{p.name}</p>
                      <p className="text-xs text-[#777386]">{p.unitLabel}</p>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#191622]">{formatMoney(p.price)}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-xs text-[#777386]">
                      {p.inStock ? `${p.stockQty} left` : 'Out'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleProductStock(p)}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${p.inStock ? 'border-[#E8E5F2] text-[#191622]' : 'border-[#16A34A] text-[#16A34A]'}`}
                        >
                          {p.inStock ? 'Pause' : 'Restock'}
                        </button>
                        <button type="button" onClick={() => deleteProduct(p.id)} className="text-[#777386] hover:text-red-600" aria-label={`Delete ${p.name}`}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form onSubmit={handleAddProduct} className="h-fit rounded-2xl border border-[#E8E5F2] bg-white p-6 space-y-3.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#191622]">
              <Plus className="h-4 w-4 text-[#5B21B6]" /> Add product
            </div>
            <input required placeholder="Product name" value={newName} onChange={(e) => setNewName(e.target.value)} className="w-full rounded-xl border border-[#E8E5F2] px-3.5 py-2.5 text-sm outline-none focus:border-[#5B21B6]" />
            <textarea required rows={2} placeholder="Short description" value={newDesc} onChange={(e) => setNewDesc(e.target.value)} className="w-full rounded-xl border border-[#E8E5F2] px-3.5 py-2.5 text-sm outline-none focus:border-[#5B21B6]" />
            <div className="grid grid-cols-3 gap-2">
              <input required placeholder="Unit" value={newUnit} onChange={(e) => setNewUnit(e.target.value)} className="rounded-xl border border-[#E8E5F2] px-3 py-2 text-xs outline-none focus:border-[#5B21B6]" />
              <input required type="number" step="0.01" placeholder="Price" value={newPrice} onChange={(e) => setNewPrice(e.target.value)} className="rounded-xl border border-[#E8E5F2] px-3 py-2 font-mono text-xs outline-none focus:border-[#5B21B6]" />
              <input required type="number" placeholder="Stock" value={newStock} onChange={(e) => setNewStock(e.target.value)} className="rounded-xl border border-[#E8E5F2] px-3 py-2 font-mono text-xs outline-none focus:border-[#5B21B6]" />
            </div>
            <button type="submit" disabled={busy} className="w-full rounded-xl bg-[#5B21B6] py-2.5 text-xs font-semibold text-white hover:bg-[#7C3AED]">
              Publish product
            </button>
          </form>
        </div>
      )}

      {tab === 'analytics' && (
        <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
          <div className="rounded-2xl border border-[#E8E5F2] bg-white p-6">
            <h2 className="font-display text-base font-bold text-[#191622]">7-day sales revenue</h2>
            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailySeries}>
                  <XAxis dataKey="day" stroke="#777386" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="#777386" fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip formatter={(value) => `₹${value}`} />
                  <Area type="monotone" dataKey="revenue" stroke="#5B21B6" fill="#5B21B6" fillOpacity={0.14} strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="rounded-2xl border border-[#E8E5F2] bg-white p-6 space-y-4">
            <h2 className="font-display text-base font-bold text-[#191622]">Customer reviews</h2>
            {reviews.length === 0 ? (
              <p className="text-sm text-[#777386]">No reviews yet.</p>
            ) : (
              <div className="divide-y divide-[#E8E5F2]">
                {reviews.map((r) => (
                  <div key={r.id} className="py-3 text-sm">
                    <p className="text-xs text-[#777386]">{r.customerName} · {r.storeRating}/5</p>
                    <p className="mt-1 text-[#191622]">{r.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'payouts' && (
        <div className="overflow-x-auto rounded-2xl border border-[#E8E5F2] bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E8E5F2] bg-[#F8F7FC]/70 text-xs text-[#777386]">
              <tr>
                <th className="px-4 py-3 font-medium">Period</th>
                <th className="px-4 py-3 font-medium text-right">Gross</th>
                <th className="px-4 py-3 font-medium text-right">Commission</th>
                <th className="px-4 py-3 font-medium text-right">Net payout</th>
                <th className="px-4 py-3 font-medium text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E5F2]">
              {settlements.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3 text-[#191622]">{s.periodLabel}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{formatMoney(s.grossAmount)}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#777386]">-{formatMoney(s.commissionAmount)}</td>
                  <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-[#16A34A]">{formatMoney(s.netPayout)}</td>
                  <td className="px-4 py-3 text-right text-xs font-medium text-[#191622]">{s.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'settings' && activeStore && (
        <div className="max-w-lg rounded-2xl border border-[#E8E5F2] bg-white p-6 space-y-4">
          <h2 className="font-display text-base font-bold text-[#191622]">Store profile</h2>
          <p className="text-xs text-[#777386]">Commission rate: {activeStore.commissionRate}% · Verification: {activeStore.verificationStatus}</p>
          <p className="text-sm text-[#191622]">{activeStore.address}</p>
          <p className="text-sm text-[#777386]">{activeStore.description}</p>
        </div>
      )}
    </main>
  );
}
