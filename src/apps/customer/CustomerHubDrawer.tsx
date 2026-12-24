import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Calculator,
  Copy,
  Gift,
  Minus,
  PauseCircle,
  Plane,
  Plus,
  RefreshCw,
  Share2,
  Sparkles,
  Sunrise,
  Tag,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useKiko } from '../../context/KikoContext.tsx';
import { apiRequest } from '../../lib/api.ts';
import { useCustomerFeatures, type SubscriptionFrequency } from '../../lib/customerStore.ts';
import { useKikoLang } from '../../lib/i18n.ts';
import { KikoImage } from '../../lib/images.tsx';
import { formatMoney, type Product } from '../../shared/types.ts';
import { SplitBillCard } from './SplitBillCard.tsx';

export type SmartHubTab = 'morning' | 'basket' | 'split' | 'refills' | 'alerts' | 'group' | 'rewards' | 'wallet';

export function CustomerHubDrawer({
  open,
  initialTab = 'basket',
  onClose,
}: {
  open: boolean;
  initialTab?: SmartHubTab;
  onClose: () => void;
}) {
  const [lang] = useKikoLang();
  const { user, openAuthModal, products, coupons, addToCart, toast, customerProfile, refreshMe, cartSubtotal } = useKiko();
  const {
    refills,
    toggleRefill,
    removeRefill,
    alerts,
    removePriceAlert,
    groupCart,
    createGroupCart,
    joinGroupCart,
    addItemToGroupCart,
    removeGroupCartItem,
    leaveGroupCart,
    rewardCoupons,
    addUnlockedCoupon,
    referralCount,
    morningSubs,
    addMorningSub,
    updateMorningSubQty,
    toggleMorningSubTomorrowPause,
    setMorningSubFrequency,
    setMorningSubSlot,
    removeMorningSub,
    vacationMode,
    setVacationMode,
  } = useCustomerFeatures();

  const [tab, setTab] = useState<SmartHubTab>(initialTab);
  const [budget, setBudget] = useState(600);
  const [bundleGoal, setBundleGoal] = useState<'essentials' | 'healthy' | 'party'>('essentials');
  const [joinCode, setJoinCode] = useState('');
  const [roomName, setRoomName] = useState('Weekend Basket');
  const [redeeming, setRedeeming] = useState(false);
  const [liveRewards, setLiveRewards] = useState<{
    points: number;
    tier: string;
    nextTierPoints: number;
    referralCode: string;
  } | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab, open]);

  useEffect(() => {
    if (!open || !user) return;
    apiRequest<{ points: number; tier: string; nextTierPoints: number; referralCode: string }>('/api/customer/rewards')
      .then((res) => setLiveRewards(res))
      .catch(() => {});
  }, [open, user]);

  const smartBasketItems = useMemo(() => {
    const pool = products.filter((p) => p.inStock).filter((p) => {
      if (bundleGoal === 'healthy') return p.isVeg && ['cat-produce', 'cat-grocery', 'cat-pharmacy', 'cat-beauty'].includes(p.categoryId);
      if (bundleGoal === 'party') return ['cat-food', 'cat-produce', 'cat-shopping'].includes(p.categoryId);
      return ['cat-grocery', 'cat-produce', 'cat-food'].includes(p.categoryId);
    });
    const sorted = [...pool].sort((a, b) => a.price - b.price);
    const chosen: Product[] = [];
    let total = 0;
    for (const p of sorted) {
      if (total + p.price <= budget && chosen.length < 5) {
        chosen.push(p);
        total += p.price;
      }
    }
    return { items: chosen, total };
  }, [products, budget, bundleGoal]);

  if (!open) return null;

  const points = liveRewards?.points ?? customerProfile?.loyaltyPoints ?? 0;
  const referralCode = liveRewards?.referralCode ?? `KIKO-${(user?.name || 'CH').replace(/[^A-Za-z]/g, '').slice(0, 4).toUpperCase()}26`;
  const tier = liveRewards?.tier ?? (points >= 1000 ? 'Gold' : points >= 400 ? 'Silver' : 'Purple');
  const nextTier = liveRewards?.nextTierPoints ?? (points >= 1000 ? 1500 : points >= 400 ? 1000 : 400);
  const tierProgress = Math.min(100, Math.round((points / Math.max(1, nextTier)) * 100));

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast(`${label} copied!`, 'success');
    } catch {
      toast(`${label}: ${text}`);
    }
  };

  const handleRedeem = async (cost: number, discount: number, minOrder: number) => {
    if (!user) {
      openAuthModal('CUSTOMER');
      return;
    }
    setRedeeming(true);
    try {
      const res = await apiRequest<{
        coupon: { code: string; title: string; discountValue: number; minOrder: number };
        remainingPoints: number;
      }>('/api/customer/rewards/redeem', {
        method: 'POST',
        body: JSON.stringify({ costPoints: cost, discountValue: discount, minOrder }),
      });
      addUnlockedCoupon({ ...res.coupon, unlockedAt: new Date().toISOString() });
      setLiveRewards((prev) => (prev ? { ...prev, points: res.remainingPoints } : prev));
      await refreshMe();
      toast(`Unlocked ${res.coupon.code}! Added to your Wallet`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to redeem points', 'error');
    } finally {
      setRedeeming(false);
    }
  };

  const morningPool = useMemo(() => {
    const matched = products.filter((p) => {
      if (!p.inStock) return false;
      return /milk|curd|yogurt|bread|egg|flower|rose|banana|fruit|butter|cheese|spinach|paneer/i.test(`${p.name} ${p.description}`);
    });
    const fallback = products.filter((p) => p.inStock && ['cat-grocery', 'cat-produce'].includes(p.categoryId));
    const unique = new Map<string, Product>();
    [...matched, ...fallback].forEach((p) => unique.set(p.id, p));
    return Array.from(unique.values()).slice(0, 8);
  }, [products]);

  const groupTotal = useMemo(
    () => (groupCart?.items ?? []).reduce((s, it) => s + it.unitPrice * it.quantity, 0),
    [groupCart],
  );

  const tabs: { id: SmartHubTab; label: string; icon: typeof Sparkles; badge?: number }[] = [
    { id: 'morning', label: lang === 'ta' ? 'காலை சந்தா' : 'Morning Sub', icon: Sunrise, badge: morningSubs.length || undefined },
    { id: 'split', label: lang === 'ta' ? 'பில் பகிர்வு' : 'Split Bill', icon: Calculator },
    { id: 'basket', label: lang === 'ta' ? 'ஸ்மார்ட் கூடை' : 'Smart Basket', icon: Sparkles },
    { id: 'refills', label: lang === 'ta' ? 'ரீஃபில்' : 'Refills', icon: RefreshCw, badge: refills.length || undefined },
    { id: 'alerts', label: lang === 'ta' ? 'விலை எச்சரிக்கை' : 'Alerts', icon: Bell, badge: alerts.length || undefined },
    { id: 'group', label: lang === 'ta' ? 'குழு கூடை' : 'Group Cart', icon: Users, badge: groupCart?.items.length || undefined },
    { id: 'rewards', label: lang === 'ta' ? 'வெகுமதி' : 'Rewards', icon: Gift },
    { id: 'wallet', label: lang === 'ta' ? 'கூப்பன்' : 'Wallet', icon: Wallet },
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#140E24]/55 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E8E5F2] bg-gradient-to-r from-[#5B21B6] to-[#7C3AED] px-5 py-4 text-white">
          <div>
            <h2 className="font-display text-lg font-extrabold tracking-tight">
              {lang === 'ta' ? 'KIKO ஸ்மார்ட் மையம்' : 'KIKO Smart Hub'}
            </h2>
            <p className="text-xs text-white/80">Baskets, refills, price drops, group cart & rewards</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close smart hub"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tab strip */}
        <div className="flex gap-1.5 overflow-x-auto border-b border-[#E8E5F2] bg-[#F8F7FC] px-3 py-2.5">
          {tabs.map((tItem) => {
            const Icon = tItem.icon;
            const active = tab === tItem.id;
            return (
              <button
                key={tItem.id}
                type="button"
                onClick={() => setTab(tItem.id)}
                className={`relative inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                  active ? 'bg-[#5B21B6] text-white shadow-sm' : 'bg-white text-[#4B4659] border border-[#E8E5F2] hover:border-[#5B21B6]/40'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tItem.label}
                {tItem.badge ? (
                  <span className={`ml-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-extrabold ${active ? 'bg-[#D9F99D] text-[#191622]' : 'bg-[#5B21B6] text-white'}`}>
                    {tItem.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'morning' && (
            <div className="space-y-4">
              {/* Hero banner */}
              <div className="rounded-2xl bg-gradient-to-br from-[#5B21B6] via-[#6D28D9] to-[#4C1D95] p-4 text-white">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="inline-flex items-center gap-1 rounded-full bg-[#D9F99D] px-2.5 py-0.5 text-[10px] font-extrabold text-[#191622]">
                      <Sunrise className="h-3 w-3" /> 6:00 – 7:00 AM Daily
                    </p>
                    <h3 className="mt-2 font-display text-base font-extrabold">
                      {lang === 'ta' ? 'காலை அத்தியாவசிய சந்தா' : 'Daily Morning Subscription'}
                    </h3>
                    <p className="mt-0.5 text-xs text-white/80">
                      Milk, curd, bread, eggs &amp; flowers dropped quietly every morning.
                    </p>
                  </div>
                </div>
              </div>

              {/* Vacation mode control */}
              <div className={`rounded-2xl border p-4 transition-colors ${vacationMode.enabled ? 'border-amber-300 bg-amber-50' : 'border-[#E8E5F2] bg-[#F8F7FC]'}`}>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Plane className={`h-4 w-4 ${vacationMode.enabled ? 'text-amber-700' : 'text-[#5B21B6]'}`} />
                    <div>
                      <p className="text-xs font-extrabold text-[#191622]">
                        {lang === 'ta' ? 'விடுமுறை முறை (Vacation Mode)' : 'Vacation Mode'}
                      </p>
                      <p className="text-[11px] text-[#777386]">
                        {vacationMode.enabled
                          ? `All deliveries paused until ${vacationMode.resumeDateIso}`
                          : 'Going out of town? Pause all morning deliveries.'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setVacationMode({ enabled: !vacationMode.enabled });
                      toast(vacationMode.enabled ? 'Morning deliveries resumed!' : 'Vacation Mode enabled — all paused', 'success');
                    }}
                    className={`h-6 w-11 rounded-full p-0.5 transition ${vacationMode.enabled ? 'bg-amber-600' : 'bg-[#E8E5F2]'}`}
                    aria-label="Toggle vacation mode"
                  >
                    <span className={`block h-5 w-5 rounded-full bg-white shadow-sm transition ${vacationMode.enabled ? 'translate-x-5' : ''}`} />
                  </button>
                </div>
                {vacationMode.enabled && (
                  <div className="mt-3 flex items-center gap-2">
                    <label className="text-[11px] font-bold text-amber-900">Resume on:</label>
                    <input
                      type="date"
                      value={vacationMode.resumeDateIso}
                      min={new Date().toISOString().slice(0, 10)}
                      onChange={(e) => setVacationMode({ resumeDateIso: e.target.value })}
                      className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-xs font-semibold text-[#191622] outline-none"
                    />
                  </div>
                )}
              </div>

              {/* Active Subscriptions */}
              {morningSubs.length > 0 && (
                <div className="space-y-2.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#5B21B6]">
                    Your daily plan ({morningSubs.length})
                  </p>
                  {morningSubs.map((sub) => (
                    <div
                      key={sub.id}
                      className={`rounded-2xl border p-3 space-y-2.5 ${
                        sub.pausedTomorrow || vacationMode.enabled
                          ? 'border-amber-200 bg-amber-50/60'
                          : 'border-[#E8E5F2] bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[#F4F3F8]">
                          <KikoImage imageKey={sub.imageKey} productName={sub.productName} alt={sub.productName} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-extrabold text-[#191622]">{sub.productName}</p>
                          <p className="text-[11px] text-[#777386]">
                            {formatMoney(sub.price * sub.quantity)} · {sub.slot}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 rounded-lg bg-[#5B21B6] px-1 py-0.5 text-white">
                          <button type="button" onClick={() => updateMorningSubQty(sub.id, -1)} className="flex h-6 w-6 items-center justify-center rounded hover:bg-[#7C3AED]">
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="min-w-[16px] text-center font-mono text-[11px] font-extrabold">{sub.quantity}</span>
                          <button type="button" onClick={() => updateMorningSubQty(sub.id, 1)} className="flex h-6 w-6 items-center justify-center rounded hover:bg-[#7C3AED]">
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                        <button type="button" onClick={() => removeMorningSub(sub.id)} className="text-[#9CA3AF] hover:text-red-500" aria-label="Remove subscription">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {/* Frequency & Slot chips */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex gap-1">
                          {(['daily', 'alternate', 'weekdays'] as SubscriptionFrequency[]).map((freq) => (
                            <button
                              key={freq}
                              type="button"
                              onClick={() => setMorningSubFrequency(sub.id, freq)}
                              className={`rounded-md px-2 py-1 text-[10px] font-bold capitalize ${
                                sub.frequency === freq ? 'bg-[#5B21B6] text-white' : 'bg-[#F8F7FC] text-[#4B4659]'
                              }`}
                            >
                              {freq}
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setMorningSubSlot(sub.id, sub.slot === '6:00 – 7:00 AM' ? '7:00 – 8:00 AM' : '6:00 – 7:00 AM')
                          }
                          className="text-[10px] font-bold text-[#5B21B6] underline underline-offset-2"
                        >
                          {sub.slot}
                        </button>
                      </div>

                      {/* Tomorrow Pause button */}
                      <button
                        type="button"
                        onClick={() => {
                          toggleMorningSubTomorrowPause(sub.id);
                          toast(sub.pausedTomorrow ? `Tomorrow's delivery resumed` : `Paused tomorrow's ${sub.productName}`);
                        }}
                        className={`flex w-full items-center justify-center gap-1.5 rounded-xl py-1.5 text-[11px] font-extrabold transition ${
                          sub.pausedTomorrow
                            ? 'bg-amber-600 text-white'
                            : 'border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                        }`}
                      >
                        <PauseCircle className="h-3.5 w-3.5" />
                        {sub.pausedTomorrow
                          ? lang === 'ta'
                            ? 'நாளை நிறுத்தப்பட்டது · மீண்டும் தொடரவும்'
                            : 'Paused for Tomorrow · Tap to Resume'
                          : lang === 'ta'
                            ? 'நாளை மட்டும் நிறுத்து (Tomorrow Pause)'
                            : 'Tomorrow Pause'}
                      </button>
                    </div>
                  ))}
                  <div className="rounded-xl bg-[#D9F99D]/55 px-3.5 py-2.5 text-[11px] font-bold text-[#191622] flex items-center justify-between">
                    <span>Est. daily morning bill</span>
                    <span className="font-mono text-sm font-extrabold">
                      {formatMoney(
                        morningSubs
                          .filter((s) => !s.pausedTomorrow && !vacationMode.enabled)
                          .reduce((sum, s) => sum + s.price * s.quantity, 0),
                      )}
                    </span>
                  </div>
                </div>
              )}

              {/* Quick add catalog essentials */}
              <div className="space-y-2">
                <p className="text-xs font-bold text-[#191622]">
                  {lang === 'ta' ? 'காலை பொருட்களை சேர்க்கவும்' : 'Add to 6–7 AM delivery'}
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {morningPool.map((p) => {
                    const already = morningSubs.some((s) => s.productId === p.id);
                    return (
                      <div key={p.id} className="flex items-center gap-2.5 rounded-xl border border-[#E8E5F2] bg-white p-2">
                        <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-[#F4F3F8]">
                          <KikoImage imageKey={p.imageKey} productName={p.name} alt={p.name} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-bold text-[#191622]">{p.name}</p>
                          <p className="text-[11px] text-[#777386]">{p.unitLabel} · {formatMoney(p.price)}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            addMorningSub({
                              productId: p.id,
                              productName: p.name,
                              imageKey: p.imageKey,
                              unitLabel: p.unitLabel,
                              price: p.price,
                              quantity: 1,
                              frequency: 'daily',
                              slot: '6:00 – 7:00 AM',
                            });
                            toast(`${p.name} added to 6–7 AM plan!`, 'success');
                          }}
                          className={`shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold ${
                            already ? 'bg-[#D9F99D] text-[#191622]' : 'bg-[#5B21B6] text-white hover:bg-[#7C3AED]'
                          }`}
                        >
                          {already ? '✓ Added' : '+ Subscribe'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'split' && (
            <div className="space-y-4">
              <SplitBillCard
                defaultTotal={groupTotal > 0 ? groupTotal : cartSubtotal > 0 ? cartSubtotal : 640}
                title={groupCart?.name || 'KIKO Order'}
                onCopied={(msg) => toast(msg, 'success')}
              />
              <p className="text-[11px] text-[#777386] text-center">
                Works with your active bag, Group Cart, or any custom bill amount.
              </p>
            </div>
          )}

          {tab === 'basket' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[#E8E5F2] bg-[#F8F7FC] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#191622]">Target budget</span>
                  <span className="font-display text-base font-extrabold text-[#5B21B6]">{formatMoney(budget)}</span>
                </div>
                <input
                  type="range"
                  min={250}
                  max={1800}
                  step={50}
                  value={budget}
                  onChange={(e) => setBudget(Number(e.target.value))}
                  className="w-full accent-[#5B21B6]"
                />
                <div className="flex gap-2">
                  {(['essentials', 'healthy', 'party'] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setBundleGoal(g)}
                      className={`flex-1 rounded-xl py-2 text-xs font-bold capitalize transition ${
                        bundleGoal === g ? 'bg-[#5B21B6] text-white' : 'border border-[#E8E5F2] bg-white text-[#4B4659]'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                {smartBasketItems.items.map((p) => (
                  <div key={p.id} className="flex items-center gap-3 rounded-2xl border border-[#E8E5F2] bg-white p-2.5">
                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[#F4F3F8]">
                      <KikoImage imageKey={p.imageKey} productName={p.name} alt={p.name} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-[#191622]">{p.name}</p>
                      <p className="text-[11px] text-[#777386]">{p.unitLabel}</p>
                    </div>
                    <span className="text-xs font-extrabold text-[#5B21B6]">{formatMoney(p.price)}</span>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl bg-[#191622] p-4 text-white">
                <div className="flex items-center justify-between text-xs text-white/75">
                  <span>{smartBasketItems.items.length} curated items</span>
                  <span>Est. total</span>
                </div>
                <div className="mt-1 flex items-center justify-between">
                  <span className="font-display text-xl font-extrabold">{formatMoney(smartBasketItems.total)}</span>
                  <button
                    type="button"
                    disabled={smartBasketItems.items.length === 0}
                    onClick={() => {
                      smartBasketItems.items.forEach((p) => addToCart(p));
                      toast(`Added ${smartBasketItems.items.length} Smart Basket items`, 'success');
                      onClose();
                    }}
                    className="rounded-xl bg-[#D9F99D] px-4 py-2 text-xs font-extrabold text-[#191622] hover:bg-[#c8f377] disabled:opacity-40"
                  >
                    Add basket to bag
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'refills' && (
            <div className="space-y-3">
              <p className="text-xs text-[#6B667B]">
                Open any product and tap <strong>Refill</strong> to schedule automatic weekly or monthly restock reminders.
              </p>
              {refills.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#E8E5F2] bg-[#F8F7FC] p-8 text-center">
                  <RefreshCw className="mx-auto h-6 w-6 text-[#5B21B6]/60" />
                  <p className="mt-2 text-sm font-bold text-[#191622]">No refill reminders yet</p>
                  <p className="mt-1 text-xs text-[#777386]">Great for milk, strawberries, vitamins, and pet supplies.</p>
                </div>
              ) : (
                refills.map((r) => (
                  <div key={r.id} className="flex items-center gap-3 rounded-2xl border border-[#E8E5F2] bg-white p-3">
                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[#F4F3F8]">
                      <KikoImage imageKey={r.imageKey} productName={r.productName} alt={r.productName} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-[#191622]">{r.productName}</p>
                      <p className="text-[11px] text-[#777386]">Every {r.cadenceDays} days · {formatMoney(r.price)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const prod = products.find((p) => p.id === r.productId);
                        if (prod) addToCart(prod);
                      }}
                      className="rounded-lg bg-[#5B21B6]/10 px-2.5 py-1.5 text-[11px] font-bold text-[#5B21B6]"
                    >
                      + Bag
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleRefill(r.id)}
                      className={`h-6 w-10 rounded-full p-0.5 transition ${r.enabled ? 'bg-[#5B21B6]' : 'bg-[#E8E5F2]'}`}
                      aria-label="Toggle reminder"
                    >
                      <span className={`block h-5 w-5 rounded-full bg-white shadow-sm transition ${r.enabled ? 'translate-x-4' : ''}`} />
                    </button>
                    <button type="button" onClick={() => removeRefill(r.id)} className="text-[#9CA3AF] hover:text-red-500">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'alerts' && (
            <div className="space-y-3">
              <p className="text-xs text-[#6B667B]">
                Set your target price on any product detail page to track price drops right here.
              </p>
              {alerts.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#E8E5F2] bg-[#F8F7FC] p-8 text-center">
                  <Bell className="mx-auto h-6 w-6 text-[#5B21B6]/60" />
                  <p className="mt-2 text-sm font-bold text-[#191622]">No price drop alerts</p>
                  <p className="mt-1 text-xs text-[#777386]">Tap “Price alert” inside any product page to watch it.</p>
                </div>
              ) : (
                alerts.map((a) => {
                  const liveProd = products.find((p) => p.id === a.productId);
                  const livePrice = liveProd?.price ?? a.currentPrice;
                  const hit = livePrice <= a.targetPrice;
                  return (
                    <div key={a.id} className="flex items-center gap-3 rounded-2xl border border-[#E8E5F2] bg-white p-3">
                      <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[#F4F3F8]">
                        <KikoImage imageKey={a.imageKey} productName={a.productName} alt={a.productName} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-[#191622]">{a.productName}</p>
                        <p className="text-[11px] text-[#777386]">
                          Now {formatMoney(livePrice)} · Target {formatMoney(a.targetPrice)}
                        </p>
                        {hit && (
                          <span className="mt-1 inline-block rounded-full bg-[#D9F99D] px-2 py-0.5 text-[10px] font-extrabold text-[#191622]">
                            Target reached!
                          </span>
                        )}
                      </div>
                      <button type="button" onClick={() => removePriceAlert(a.id)} className="text-[#9CA3AF] hover:text-red-500">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === 'group' && (
            <div className="space-y-4">
              {!groupCart ? (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-[#E8E5F2] bg-[#F8F7FC] p-4 space-y-3">
                    <h3 className="font-display text-sm font-extrabold text-[#191622]">Start a Group Cart</h3>
                    <p className="text-xs text-[#6B667B]">Share one basket with family, flatmates, or office friends and check out together.</p>
                    <input
                      value={roomName}
                      onChange={(e) => setRoomName(e.target.value)}
                      placeholder="Cart name (e.g. Friday Pizza Night)"
                      className="w-full rounded-xl border border-[#E8E5F2] bg-white px-3 py-2 text-sm outline-none focus:border-[#5B21B6]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const room = createGroupCart(user?.name || 'You', roomName);
                        toast(`Group Cart ${room.code} created!`, 'success');
                      }}
                      className="w-full rounded-xl bg-[#5B21B6] py-2.5 text-xs font-extrabold text-white hover:bg-[#7C3AED]"
                    >
                      Create shared cart
                    </button>
                  </div>

                  <div className="rounded-2xl border border-[#E8E5F2] bg-white p-4 space-y-3">
                    <h3 className="font-display text-sm font-extrabold text-[#191622]">Join with room code</h3>
                    <div className="flex gap-2">
                      <input
                        value={joinCode}
                        onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                        placeholder="KIKO-XXXX"
                        className="flex-1 rounded-xl border border-[#E8E5F2] px-3 py-2 font-mono text-sm uppercase outline-none focus:border-[#5B21B6]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!joinCode.trim()) return;
                          joinGroupCart(joinCode, user?.name || 'Guest');
                          setJoinCode('');
                          toast('Joined shared cart!', 'success');
                        }}
                        className="rounded-xl bg-[#D9F99D] px-4 py-2 text-xs font-extrabold text-[#191622]"
                      >
                        Join
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="rounded-2xl bg-[#191622] p-4 text-white">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#D9F99D]">Room active</p>
                        <h3 className="font-display text-base font-extrabold">{groupCart.name}</h3>
                        <p className="mt-0.5 font-mono text-xs text-white/75">Code: {groupCart.code}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy(`${window.location.origin}/?group=${groupCart.code}`, 'Invite link')}
                        className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1.5 text-[11px] font-bold hover:bg-white/25"
                      >
                        <Share2 className="h-3 w-3" /> Share
                      </button>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {groupCart.participants.map((name) => (
                        <span key={name} className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold">
                          {name}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Quick add item */}
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-[#191622]">Quick add to group cart</p>
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {products.slice(0, 6).map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            addItemToGroupCart({
                              productId: p.id,
                              productName: p.name,
                              imageKey: p.imageKey,
                              unitPrice: p.price,
                              addedBy: user?.name || 'You',
                            });
                            toast(`Added ${p.name} to Group Cart`);
                          }}
                          className="flex shrink-0 items-center gap-1.5 rounded-full border border-[#E8E5F2] bg-white px-2.5 py-1.5 text-[11px] font-semibold hover:border-[#5B21B6]"
                        >
                          <Plus className="h-3 w-3 text-[#5B21B6]" />
                          <span className="max-w-[100px] truncate">{p.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {groupCart.items.length === 0 ? (
                    <p className="rounded-xl bg-[#F8F7FC] py-6 text-center text-xs text-[#777386]">No items in this group cart yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {groupCart.items.map((item) => (
                        <div key={item.id} className="flex items-center gap-3 rounded-xl border border-[#E8E5F2] p-2.5">
                          <div className="h-10 w-10 overflow-hidden rounded-lg bg-[#F4F3F8]">
                            <KikoImage imageKey={item.imageKey} productName={item.productName} alt={item.productName} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-bold text-[#191622]">{item.quantity}× {item.productName}</p>
                            <p className="text-[10px] text-[#777386]">Added by {item.addedBy}</p>
                          </div>
                          <span className="text-xs font-extrabold text-[#5B21B6]">{formatMoney(item.unitPrice * item.quantity)}</span>
                          <button type="button" onClick={() => removeGroupCartItem(item.id)} className="text-[#9CA3AF] hover:text-red-500">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          groupCart.items.forEach((item) => {
                            const prod = products.find((p) => p.id === item.productId);
                            if (prod) addToCart(prod, undefined, item.quantity);
                          });
                          toast('Synced Group Cart items to your bag!', 'success');
                          onClose();
                        }}
                        className="w-full rounded-xl bg-[#5B21B6] py-2.5 text-xs font-extrabold text-white hover:bg-[#7C3AED]"
                      >
                        Move all to my checkout bag
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      leaveGroupCart();
                      toast('Left group cart');
                    }}
                    className="w-full text-center text-xs font-semibold text-[#777386] hover:text-red-600"
                  >
                    Leave group cart
                  </button>
                </div>
              )}
            </div>
          )}

          {tab === 'rewards' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-gradient-to-br from-[#5B21B6] via-[#6D28D9] to-[#7C3AED] p-5 text-white shadow-lg">
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-[#D9F99D] px-3 py-0.5 text-[10px] font-extrabold text-[#191622]">
                    {tier} Member
                  </span>
                  <Sparkles className="h-5 w-5 text-[#D9F99D]" />
                </div>
                <p className="mt-3 font-display text-3xl font-extrabold">{points} pts</p>
                <p className="text-xs text-white/80">
                  {Math.max(0, nextTier - points)} more points to reach next reward tier
                </p>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/20">
                  <div className="h-full rounded-full bg-[#D9F99D] transition-all" style={{ width: `${tierProgress}%` }} />
                </div>
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-bold text-[#191622]">Redeem points into Coupon Wallet</p>
                {[
                  { cost: 100, discount: 50, minOrder: 249 },
                  { cost: 250, discount: 150, minOrder: 499 },
                ].map((perk) => (
                  <div key={perk.cost} className="flex items-center justify-between rounded-2xl border border-[#E8E5F2] bg-white p-3.5">
                    <div>
                      <p className="text-sm font-extrabold text-[#191622]">₹{perk.discount} off coupon</p>
                      <p className="text-[11px] text-[#777386]">Min order ₹{perk.minOrder} · {perk.cost} pts</p>
                    </div>
                    <button
                      type="button"
                      disabled={redeeming || points < perk.cost}
                      onClick={() => handleRedeem(perk.cost, perk.discount, perk.minOrder)}
                      className="rounded-xl bg-[#5B21B6] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#7C3AED] disabled:opacity-40"
                    >
                      Redeem
                    </button>
                  </div>
                ))}
              </div>

              {/* Referral Card */}
              <div className="rounded-2xl border border-[#E8E5F2] bg-[#F8F7FC] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-display text-sm font-extrabold text-[#191622]">Refer & earn ₹100</h3>
                    <p className="text-[11px] text-[#777386]">{referralCount} friends joined with your code</p>
                  </div>
                  <Gift className="h-5 w-5 text-[#5B21B6]" />
                </div>
                <div className="flex items-center justify-between rounded-xl border border-dashed border-[#5B21B6]/40 bg-white px-3 py-2">
                  <span className="font-mono text-sm font-extrabold text-[#5B21B6]">{referralCode}</span>
                  <button
                    type="button"
                    onClick={() => handleCopy(referralCode, 'Referral code')}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#D9F99D] px-2.5 py-1 text-[11px] font-extrabold text-[#191622]"
                  >
                    <Copy className="h-3 w-3" /> Copy
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'wallet' && (
            <div className="space-y-3">
              {rewardCoupons.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#5B21B6]">Your unlocked rewards</p>
                  {rewardCoupons.map((c) => (
                    <div key={c.code} className="flex items-center justify-between rounded-2xl border border-[#5B21B6]/30 bg-[#5B21B6]/5 p-3.5">
                      <div>
                        <span className="font-mono text-xs font-extrabold text-[#5B21B6]">{c.code}</span>
                        <p className="text-xs font-bold text-[#191622]">{c.title}</p>
                        <p className="text-[10px] text-[#777386]">Min order ₹{c.minOrder}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy(c.code, 'Coupon code')}
                        className="rounded-xl bg-[#5B21B6] px-3 py-1.5 text-[11px] font-bold text-white"
                      >
                        Copy
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <p className="text-[11px] font-bold uppercase tracking-wider text-[#777386]">Available offers</p>
              {coupons.filter((c) => c.isActive).map((c) => (
                <div key={c.id} className="rounded-2xl border border-[#E8E5F2] bg-white p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#D9F99D] px-2.5 py-0.5 font-mono text-[11px] font-extrabold text-[#191622]">
                      <Tag className="h-3 w-3" /> {c.code}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(c.code, 'Coupon code')}
                      className="text-xs font-bold text-[#5B21B6] hover:underline"
                    >
                      Copy code
                    </button>
                  </div>
                  <p className="text-sm font-bold text-[#191622]">{c.title}</p>
                  <p className="text-[11px] text-[#6B667B]">{c.description}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
