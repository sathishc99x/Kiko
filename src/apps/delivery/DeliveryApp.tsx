import { useCallback, useEffect, useState } from 'react';
import {
  Bike,
  CheckCircle2,
  MapPin,
  Navigation,
  Phone,
  ShieldAlert,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { LiveMap } from '../../components/LiveMap.tsx';
import { useKiko } from '../../context/KikoContext.tsx';
import { apiRequest } from '../../lib/api.ts';
import {
  formatMoney,
  ORDER_STATUS_META,
  type DeliveryPartnerProfile,
  type Order,
} from '../../shared/types.ts';

type PartnerTab = 'dashboard' | 'earnings' | 'history' | 'profile';

export function DeliveryApp() {
  const { user, openAuthModal, upsertOrder, toast } = useKiko();
  const [tab, setTab] = useState<PartnerTab>('dashboard');
  const [profile, setProfile] = useState<DeliveryPartnerProfile | null>(null);
  const [availableOrders, setAvailableOrders] = useState<Order[]>([]);
  const [activeOrders, setActiveOrders] = useState<Order[]>([]);
  const [history, setHistory] = useState<Order[]>([]);
  const [earningsSeries, setEarningsSeries] = useState<{ day: string; amount: number }[]>([]);
  const [otpInput, setOtpInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [sosOpen, setSosOpen] = useState(false);

  const isAuthorized = user && (user.role === 'DELIVERY_PARTNER' || user.role === 'ADMIN');

  const loadDashboard = useCallback(async () => {
    if (!isAuthorized) return;
    try {
      const data = await apiRequest<{
        profile: DeliveryPartnerProfile;
        availableOrders: Order[];
        activeOrders: Order[];
        history: Order[];
        earningsSeries: { day: string; amount: number }[];
      }>('/api/partner/dashboard');
      setProfile(data.profile);
      setVehicleNumber(data.profile.vehicleNumber);
      setAvailableOrders(data.availableOrders);
      setActiveOrders(data.activeOrders);
      setHistory(data.history);
      setEarningsSeries(data.earningsSeries);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to load partner workspace', 'error');
    }
  }, [isAuthorized, toast]);

  useEffect(() => {
    loadDashboard();
    const timer = window.setInterval(loadDashboard, 6000);
    return () => window.clearInterval(timer);
  }, [loadDashboard]);

  if (!isAuthorized) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="rounded-3xl border border-[#E8E5F2] bg-white p-10">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#5B21B6]/10 text-[#5B21B6]">
            <Bike className="h-6 w-6" />
          </div>
          <h1 className="mt-5 font-display text-2xl font-bold text-[#191622]">KIKO Delivery Partner App</h1>
          <p className="mt-2 text-sm text-[#777386]">
            Sign in with a delivery partner account (demo: <span className="font-mono text-[#191622]">delivery@kiko.app</span>) to accept requests, broadcast live GPS updates, and verify customer OTPs.
          </p>
          <button
            type="button"
            onClick={() => openAuthModal('DELIVERY_PARTNER')}
            className="mt-6 rounded-xl bg-[#5B21B6] px-6 py-3 text-sm font-semibold text-white hover:bg-[#7C3AED]"
          >
            Sign in as Delivery Partner
          </button>
        </div>
      </main>
    );
  }

  const toggleOnline = async () => {
    if (!profile) return;
    setBusy(true);
    try {
      const res = await apiRequest<{ profile: DeliveryPartnerProfile }>('/api/partner/status', {
        method: 'PATCH',
        body: JSON.stringify({ isOnline: !profile.isOnline }),
      });
      setProfile(res.profile);
      toast(res.profile.isOnline ? 'You are now online for requests' : 'You are now offline', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Status update failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleAction = async (orderId: string, action: 'ACCEPT' | 'REJECT' | 'PICKUP' | 'OUT_FOR_DELIVERY' | 'COMPLETE', otp?: string) => {
    setBusy(true);
    try {
      const res = await apiRequest<{ order?: Order; rejected?: boolean }>(`/api/orders/${orderId}/partner-action`, {
        method: 'POST',
        body: JSON.stringify({ action, otp }),
      });
      if (res.order) {
        upsertOrder(res.order);
        toast(`Order ${res.order.orderNumber} → ${ORDER_STATUS_META[res.order.status].label}`, 'success');
      } else {
        toast('Delivery request skipped');
      }
      setOtpInput('');
      await loadDashboard();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Action failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const advanceGps = async (order: Order) => {
    const nextProgress = Math.min(96, (order.routeProgress || 18) + 18);
    setBusy(true);
    try {
      const res = await apiRequest<{ order: Order }>(`/api/orders/${order.id}/location`, {
        method: 'POST',
        body: JSON.stringify({ progress: nextProgress }),
      });
      upsertOrder(res.order);
      await loadDashboard();
      toast(`GPS location updated · ${nextProgress}% to customer`);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not send GPS', 'error');
    } finally {
      setBusy(false);
    }
  };

  const activeOrder = activeOrders[0];

  return (
    <main className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8 animate-kiko-in">
      {/* Top Partner Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs text-[#777386]">
            Delivery Partner · {profile?.vehicleType.replace('_', ' ')} {profile?.vehicleNumber} · {profile?.verificationStatus}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#191622]">
            {profile?.name || user.name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex rounded-xl border border-[#E8E5F2] bg-white p-1">
            {([
              ['dashboard', 'Requests'],
              ['earnings', 'Earnings'],
              ['history', 'History'],
              ['profile', 'Vehicle'],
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
          <button
            type="button"
            disabled={busy || !profile}
            onClick={toggleOnline}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${profile?.isOnline ? 'bg-[#16A34A] text-white hover:bg-[#138c5a]' : 'border border-[#E8E5F2] bg-white text-[#191622]'}`}
          >
            {profile?.isOnline ? 'Online · Taking orders' : 'Offline · Go online'}
          </button>
          <button
            type="button"
            onClick={() => setSosOpen(true)}
            className="flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
          >
            <ShieldAlert className="h-3.5 w-3.5" /> SOS
          </button>
        </div>
      </div>

      {sosOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#191622]/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-red-700">Emergency assistance</h2>
            <p className="text-sm text-[#777386]">
              Contact KIKO safety dispatch 24/7 or create an immediate priority safety ticket.
            </p>
            <a href="tel:+18005555456" className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 py-3 text-sm font-semibold text-white">
              <Phone className="h-4 w-4" /> Call Safety Desk
            </a>
            <button type="button" onClick={() => setSosOpen(false)} className="w-full rounded-xl border border-[#E8E5F2] py-2.5 text-xs font-semibold text-[#191622]">
              Close
            </button>
          </div>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Today earnings', value: formatMoney(profile?.todayEarnings ?? 0), sub: 'Updated on completion' },
          { label: 'Monthly earnings', value: formatMoney(profile?.monthEarnings ?? 0), sub: 'Current cycle' },
          { label: 'Completed trips', value: String(profile?.completedDeliveries ?? 0), sub: `${profile?.rating?.toFixed(2) ?? '5.00'} partner rating` },
          { label: 'Nearby requests', value: String(availableOrders.length), sub: `${activeOrders.length} active trip${activeOrders.length === 1 ? '' : 's'}` },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-2xl border border-[#E8E5F2] bg-white p-5">
            <p className="text-xs text-[#777386]">{kpi.label}</p>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#191622]">{kpi.value}</p>
            <p className="mt-1 text-xs text-[#777386]">{kpi.sub}</p>
          </div>
        ))}
      </div>

      {tab === 'dashboard' && (
        <div className="grid gap-8 lg:grid-cols-[1.45fr_1fr]">
          {/* Active Trip & Live Navigation */}
          <div className="space-y-5">
            <h2 className="font-display text-lg font-bold text-[#191622]">Active delivery navigation</h2>
            {activeOrder ? (
              <div className="space-y-4">
                <LiveMap orders={[activeOrder]} focusOrderId={activeOrder.id} heightClass="h-[360px]" showFleetLegend />

                <div className="rounded-2xl border border-[#E8E5F2] bg-white p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs text-[#777386]">
                        {activeOrder.orderNumber} · {ORDER_STATUS_META[activeOrder.status].label}
                      </p>
                      <h3 className="font-display text-lg font-bold text-[#191622]">
                        {activeOrder.storeName} → {activeOrder.customerName}
                      </h3>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#777386]">
                        <MapPin className="h-3.5 w-3.5 text-[#5B21B6]" /> Drop: {activeOrder.deliveryAddress.line1}, {activeOrder.deliveryAddress.city}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-[#777386]">Est. payout</p>
                      <p className="font-mono text-lg font-bold tabular-nums text-[#16A34A]">
                        {formatMoney(Math.round(35 + activeOrder.deliveryFee * 0.85))}
                      </p>
                    </div>
                  </div>

                  {/* Step buttons */}
                  <div className="flex flex-wrap gap-2.5 border-t border-[#E8E5F2] pt-4">
                    {activeOrder.status === 'PARTNER_ASSIGNED' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleAction(activeOrder.id, 'PICKUP')}
                        className="rounded-xl bg-[#191622] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#5B21B6]"
                      >
                        Confirm pickup at store
                      </button>
                    )}
                    {(activeOrder.status === 'PICKED_UP' || activeOrder.status === 'OUT_FOR_DELIVERY') && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => advanceGps(activeOrder)}
                        className="flex items-center gap-1.5 rounded-xl border border-[#191622] px-4 py-2.5 text-xs font-semibold text-[#191622] hover:bg-[#F8F7FC]"
                      >
                        <Navigation className="h-3.5 w-3.5" /> Broadcast next GPS step
                      </button>
                    )}
                    {activeOrder.status === 'PICKED_UP' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleAction(activeOrder.id, 'OUT_FOR_DELIVERY')}
                        className="rounded-xl bg-[#5B21B6] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                      >
                        Mark on the way
                      </button>
                    )}
                  </div>

                  {/* Delivery OTP verification */}
                  {['PICKED_UP', 'OUT_FOR_DELIVERY'].includes(activeOrder.status) && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleAction(activeOrder.id, 'COMPLETE', otpInput);
                      }}
                      className="rounded-xl border border-[#E8E5F2] bg-[#F8F7FC] p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#191622]">Complete delivery with customer OTP</span>
                        <span className="text-[#777386]">Required for verified handoff</span>
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          required
                          maxLength={4}
                          placeholder="4-digit OTP"
                          value={otpInput}
                          onChange={(e) => setOtpInput(e.target.value)}
                          className="w-36 rounded-xl border border-[#E8E5F2] bg-white px-3.5 py-2.5 text-center font-mono text-base font-bold tracking-[0.2em] outline-none focus:border-[#5B21B6]"
                        />
                        <button
                          type="submit"
                          disabled={busy}
                          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#16A34A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#138c5a]"
                        >
                          <CheckCircle2 className="h-4 w-4" /> Verify OTP & complete
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-[#E8E5F2] bg-white p-12 text-center text-sm text-[#777386]">
                No active trip right now. Accept an incoming delivery request on the right to start navigation.
              </div>
            )}
          </div>

          {/* Incoming Requests Queue */}
          <div className="space-y-4">
            <h2 className="font-display text-lg font-bold text-[#191622]">Incoming delivery requests</h2>
            {availableOrders.length === 0 ? (
              <div className="rounded-2xl border border-[#E8E5F2] bg-white p-10 text-center text-sm text-[#777386]">
                No unassigned pickup orders waiting right now. Mark an order “Ready for pickup” in the Store app to dispatch a live request here.
              </div>
            ) : (
              <div className="space-y-3">
                {availableOrders.map((ord) => (
                  <div key={ord.id} className="rounded-2xl border border-[#E8E5F2] bg-white p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-xs text-[#777386]">{ord.orderNumber} · {ord.orderType}</p>
                        <h3 className="mt-0.5 font-display text-base font-bold text-[#191622]">{ord.storeName}</h3>
                        <p className="text-xs text-[#777386]">{ord.storeAddress} → {ord.deliveryAddress.line1}</p>
                      </div>
                      <span className="font-mono text-sm font-bold tabular-nums text-[#16A34A]">
                        {formatMoney(Math.round(35 + ord.deliveryFee * 0.85))}
                      </span>
                    </div>
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleAction(ord.id, 'ACCEPT')}
                        className="flex-1 rounded-xl bg-[#5B21B6] py-2.5 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                      >
                        Accept delivery
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleAction(ord.id, 'REJECT')}
                        className="rounded-xl border border-[#E8E5F2] px-4 py-2.5 text-xs font-semibold text-[#777386] hover:text-[#191622]"
                      >
                        Skip
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'earnings' && (
        <div className="rounded-2xl border border-[#E8E5F2] bg-white p-6 space-y-5">
          <div className="flex items-center gap-2">
            <Wallet className="h-4 w-4 text-[#5B21B6]" />
            <h2 className="font-display text-lg font-bold text-[#191622]">Weekly payout breakdown</h2>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={earningsSeries}>
                <XAxis dataKey="day" stroke="#777386" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#777386" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip formatter={(value) => `₹${value}`} />
                <Bar dataKey="amount" fill="#5B21B6" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {tab === 'history' && (
        <div className="divide-y divide-[#E8E5F2] overflow-hidden rounded-2xl border border-[#E8E5F2] bg-white">
          {history.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#777386]">No completed deliveries yet.</div>
          ) : (
            history.map((o) => (
              <div key={o.id} className="flex items-center justify-between gap-4 p-5">
                <div>
                  <p className="font-mono text-xs text-[#777386]">{o.orderNumber} · Delivered</p>
                  <p className="font-semibold text-[#191622]">{o.storeName} → {o.deliveryAddress.line1}</p>
                </div>
                <span className="font-mono text-sm font-semibold tabular-nums text-[#16A34A]">
                  +{formatMoney(Math.round(35 + o.deliveryFee * 0.85))}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'profile' && profile && (
        <div className="max-w-lg rounded-2xl border border-[#E8E5F2] bg-white p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#191622]">
            <ShieldCheck className="h-4 w-4 text-[#16A34A]" /> Identity & vehicle verification
          </div>
          <p className="text-xs text-[#777386]">
            Status: <span className="font-semibold text-[#191622]">{profile.verificationStatus}</span> · License {profile.licenseNumber}
          </p>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#191622]">Vehicle plate number</label>
            <input
              value={vehicleNumber}
              onChange={(e) => setVehicleNumber(e.target.value)}
              className="w-full rounded-xl border border-[#E8E5F2] px-3.5 py-2.5 font-mono text-sm outline-none focus:border-[#5B21B6]"
            />
          </div>
          <button
            type="button"
            onClick={async () => {
              const res = await apiRequest<{ profile: DeliveryPartnerProfile }>('/api/partner/status', {
                method: 'PATCH',
                body: JSON.stringify({ vehicleNumber }),
              });
              setProfile(res.profile);
              toast('Vehicle details saved', 'success');
            }}
            className="rounded-xl bg-[#191622] px-5 py-2.5 text-xs font-semibold text-white"
          >
            Update vehicle
          </button>
        </div>
      )}
    </main>
  );
}
