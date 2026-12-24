import { useCallback, useEffect, useState } from 'react';
import type { CartItem } from '../shared/types.ts';

export interface RefillReminder {
  id: string;
  productId: string;
  productName: string;
  imageKey: CartItem['imageKey'];
  unitLabel: string;
  price: number;
  cadenceDays: number;
  nextDueIso: string;
  enabled: boolean;
}

export interface PriceDropAlert {
  id: string;
  productId: string;
  productName: string;
  imageKey: CartItem['imageKey'];
  currentPrice: number;
  targetPrice: number;
  createdAt: string;
}

export interface NotificationPrefs {
  orderUpdates: boolean;
  priceDrops: boolean;
  refillReminders: boolean;
  rewardsAndOffers: boolean;
  tamilAlerts: boolean;
}

export interface GiftOrderMeta {
  isGift: boolean;
  recipientName: string;
  message: string;
  giftWrap: boolean;
}

export interface GroupCartRoom {
  code: string;
  name: string;
  participants: string[];
  items: {
    id: string;
    productId: string;
    productName: string;
    imageKey: CartItem['imageKey'];
    unitPrice: number;
    quantity: number;
    addedBy: string;
  }[];
  updatedAt: string;
}

export interface ParkedStoreCart {
  storeId: string;
  storeName: string;
  items: CartItem[];
  updatedAt: string;
}

export interface UnlockedRewardCoupon {
  code: string;
  title: string;
  discountValue: number;
  minOrder: number;
  unlockedAt: string;
}

export type SubstitutePreference = 'SIMILAR_BRAND' | 'CALL_FIRST' | 'REFUND_ITEM';

export type SubscriptionFrequency = 'daily' | 'alternate' | 'weekdays';

export interface MorningSubscriptionItem {
  id: string;
  productId: string;
  productName: string;
  imageKey: CartItem['imageKey'];
  unitLabel: string;
  price: number;
  quantity: number;
  frequency: SubscriptionFrequency;
  slot: '6:00 – 7:00 AM' | '7:00 – 8:00 AM';
  pausedTomorrow: boolean;
  active: boolean;
}

export interface VacationModeState {
  enabled: boolean;
  resumeDateIso: string;
}

export interface InstantReplacementRecord {
  orderId: string;
  itemSummary: string;
  reason: string;
  hasPhoto: boolean;
  createdAt: string;
}

const KEYS = {
  refills: 'kiko_refill_reminders_v1',
  alerts: 'kiko_price_alerts_v1',
  prefs: 'kiko_notif_prefs_v1',
  gift: 'kiko_gift_meta_v1',
  group: 'kiko_group_cart_v1',
  parked: 'kiko_parked_carts_v1',
  rewardCoupons: 'kiko_reward_coupons_v1',
  referralCount: 'kiko_referral_count_v1',
  morningSubs: 'kiko_morning_subs_v1',
  vacation: 'kiko_vacation_mode_v1',
  substitutePref: 'kiko_substitute_pref_v1',
  seniorMode: 'kiko_senior_mode_v1',
  replacements: 'kiko_replacements_v1',
};

function safeRead<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent('kiko:feature-store', { detail: { key } }));
  } catch {
    // ignore storage quota errors
  }
}

const DEFAULT_PREFS: NotificationPrefs = {
  orderUpdates: true,
  priceDrops: true,
  refillReminders: true,
  rewardsAndOffers: true,
  tamilAlerts: false,
};

const DEFAULT_GIFT: GiftOrderMeta = {
  isGift: false,
  recipientName: '',
  message: '',
  giftWrap: false,
};

const DEFAULT_VACATION: VacationModeState = {
  enabled: false,
  resumeDateIso: new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10),
};

function makeRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'KIKO-';
  for (let i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export function useCustomerFeatures() {
  const [refills, setRefills] = useState<RefillReminder[]>(() => safeRead(KEYS.refills, []));
  const [alerts, setAlerts] = useState<PriceDropAlert[]>(() => safeRead(KEYS.alerts, []));
  const [notifPrefs, setNotifPrefs] = useState<NotificationPrefs>(() => ({ ...DEFAULT_PREFS, ...safeRead(KEYS.prefs, DEFAULT_PREFS) }));
  const [giftMeta, setGiftMeta] = useState<GiftOrderMeta>(() => ({ ...DEFAULT_GIFT, ...safeRead(KEYS.gift, DEFAULT_GIFT) }));
  const [groupCart, setGroupCart] = useState<GroupCartRoom | null>(() => safeRead(KEYS.group, null));
  const [parkedCarts, setParkedCarts] = useState<ParkedStoreCart[]>(() => safeRead(KEYS.parked, []));
  const [rewardCoupons, setRewardCoupons] = useState<UnlockedRewardCoupon[]>(() => safeRead(KEYS.rewardCoupons, []));
  const [referralCount] = useState<number>(() => safeRead(KEYS.referralCount, 2));
  const [morningSubs, setMorningSubs] = useState<MorningSubscriptionItem[]>(() => safeRead(KEYS.morningSubs, []));
  const [vacationMode, setVacationModeState] = useState<VacationModeState>(() => ({ ...DEFAULT_VACATION, ...safeRead(KEYS.vacation, DEFAULT_VACATION) }));
  const [substitutePref, setSubstitutePrefState] = useState<SubstitutePreference>(() => safeRead(KEYS.substitutePref, 'SIMILAR_BRAND'));
  const [seniorMode, setSeniorModeState] = useState<boolean>(() => safeRead(KEYS.seniorMode, false));
  const [replacements, setReplacements] = useState<Record<string, InstantReplacementRecord>>(() => safeRead(KEYS.replacements, {}));

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('kiko-senior-mode', seniorMode);
    }
  }, [seniorMode]);

  useEffect(() => {
    const sync = (key?: string) => {
      if (!key || key === KEYS.refills) setRefills(safeRead(KEYS.refills, []));
      if (!key || key === KEYS.alerts) setAlerts(safeRead(KEYS.alerts, []));
      if (!key || key === KEYS.prefs) setNotifPrefs({ ...DEFAULT_PREFS, ...safeRead(KEYS.prefs, DEFAULT_PREFS) });
      if (!key || key === KEYS.gift) setGiftMeta({ ...DEFAULT_GIFT, ...safeRead(KEYS.gift, DEFAULT_GIFT) });
      if (!key || key === KEYS.group) setGroupCart(safeRead(KEYS.group, null));
      if (!key || key === KEYS.parked) setParkedCarts(safeRead(KEYS.parked, []));
      if (!key || key === KEYS.rewardCoupons) setRewardCoupons(safeRead(KEYS.rewardCoupons, []));
      if (!key || key === KEYS.morningSubs) setMorningSubs(safeRead(KEYS.morningSubs, []));
      if (!key || key === KEYS.vacation) setVacationModeState({ ...DEFAULT_VACATION, ...safeRead(KEYS.vacation, DEFAULT_VACATION) });
      if (!key || key === KEYS.substitutePref) setSubstitutePrefState(safeRead(KEYS.substitutePref, 'SIMILAR_BRAND'));
      if (!key || key === KEYS.seniorMode) setSeniorModeState(safeRead(KEYS.seniorMode, false));
      if (!key || key === KEYS.replacements) setReplacements(safeRead(KEYS.replacements, {}));
    };
    const onCustom = (e: Event) => sync((e as CustomEvent<{ key?: string }>).detail?.key);
    const onStorage = (e: StorageEvent) => sync(e.key || undefined);
    window.addEventListener('kiko:feature-store', onCustom);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('kiko:feature-store', onCustom);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const addRefill = useCallback((item: Omit<RefillReminder, 'id' | 'nextDueIso' | 'enabled'>) => {
    const nextDue = new Date(Date.now() + item.cadenceDays * 86_400_000).toISOString();
    const list = safeRead<RefillReminder[]>(KEYS.refills, []);
    const exists = list.findIndex((r) => r.productId === item.productId);
    const record: RefillReminder = {
      ...item,
      id: exists >= 0 ? list[exists].id : `refill-${Date.now()}`,
      nextDueIso: nextDue,
      enabled: true,
    };
    const next = exists >= 0 ? list.map((r, i) => (i === exists ? record : r)) : [record, ...list];
    setRefills(next);
    safeWrite(KEYS.refills, next);
  }, []);

  const toggleRefill = useCallback((id: string) => {
    const next = safeRead<RefillReminder[]>(KEYS.refills, []).map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r));
    setRefills(next);
    safeWrite(KEYS.refills, next);
  }, []);

  const removeRefill = useCallback((id: string) => {
    const next = safeRead<RefillReminder[]>(KEYS.refills, []).filter((r) => r.id !== id);
    setRefills(next);
    safeWrite(KEYS.refills, next);
  }, []);

  const setPriceAlert = useCallback((item: Omit<PriceDropAlert, 'id' | 'createdAt'>) => {
    const list = safeRead<PriceDropAlert[]>(KEYS.alerts, []);
    const filtered = list.filter((a) => a.productId !== item.productId);
    const next: PriceDropAlert[] = [
      { ...item, id: `alert-${Date.now()}`, createdAt: new Date().toISOString() },
      ...filtered,
    ];
    setAlerts(next);
    safeWrite(KEYS.alerts, next);
  }, []);

  const removePriceAlert = useCallback((id: string) => {
    const next = safeRead<PriceDropAlert[]>(KEYS.alerts, []).filter((a) => a.id !== id);
    setAlerts(next);
    safeWrite(KEYS.alerts, next);
  }, []);

  const updateNotifPrefs = useCallback((patch: Partial<NotificationPrefs>) => {
    const next = { ...DEFAULT_PREFS, ...safeRead<NotificationPrefs>(KEYS.prefs, DEFAULT_PREFS), ...patch };
    setNotifPrefs(next);
    safeWrite(KEYS.prefs, next);
  }, []);

  const updateGiftMeta = useCallback((patch: Partial<GiftOrderMeta>) => {
    const next = { ...DEFAULT_GIFT, ...safeRead<GiftOrderMeta>(KEYS.gift, DEFAULT_GIFT), ...patch };
    setGiftMeta(next);
    safeWrite(KEYS.gift, next);
  }, []);

  const createGroupCart = useCallback((hostName: string, roomName = 'Weekend Basket') => {
    const room: GroupCartRoom = {
      code: makeRoomCode(),
      name: roomName.trim() || 'Shared Basket',
      participants: [hostName || 'You'],
      items: [],
      updatedAt: new Date().toISOString(),
    };
    setGroupCart(room);
    safeWrite(KEYS.group, room);
    return room;
  }, []);

  const joinGroupCart = useCallback((code: string, memberName: string) => {
    const existing = safeRead<GroupCartRoom | null>(KEYS.group, null);
    const cleanCode = code.trim().toUpperCase();
    const room: GroupCartRoom =
      existing && existing.code === cleanCode
        ? {
            ...existing,
            participants: existing.participants.includes(memberName)
              ? existing.participants
              : [...existing.participants, memberName],
            updatedAt: new Date().toISOString(),
          }
        : {
            code: cleanCode || makeRoomCode(),
            name: 'Shared KIKO Cart',
            participants: ['Host', memberName || 'You'],
            items: [],
            updatedAt: new Date().toISOString(),
          };
    setGroupCart(room);
    safeWrite(KEYS.group, room);
    return room;
  }, []);

  const addItemToGroupCart = useCallback(
    (item: { productId: string; productName: string; imageKey: CartItem['imageKey']; unitPrice: number; addedBy: string }) => {
      const current = safeRead<GroupCartRoom | null>(KEYS.group, null);
      const room: GroupCartRoom = current || {
        code: makeRoomCode(),
        name: 'Shared Basket',
        participants: [item.addedBy || 'You'],
        items: [],
        updatedAt: new Date().toISOString(),
      };
      const existing = room.items.find((i) => i.productId === item.productId && i.addedBy === item.addedBy);
      const nextItems = existing
        ? room.items.map((i) => (i.id === existing.id ? { ...i, quantity: i.quantity + 1 } : i))
        : [...room.items, { ...item, id: `grp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, quantity: 1 }];
      const next: GroupCartRoom = {
        ...room,
        participants: room.participants.includes(item.addedBy) ? room.participants : [...room.participants, item.addedBy],
        items: nextItems,
        updatedAt: new Date().toISOString(),
      };
      setGroupCart(next);
      safeWrite(KEYS.group, next);
    },
    [],
  );

  const removeGroupCartItem = useCallback((id: string) => {
    const current = safeRead<GroupCartRoom | null>(KEYS.group, null);
    if (!current) return;
    const next: GroupCartRoom = { ...current, items: current.items.filter((i) => i.id !== id), updatedAt: new Date().toISOString() };
    setGroupCart(next);
    safeWrite(KEYS.group, next);
  }, []);

  const leaveGroupCart = useCallback(() => {
    setGroupCart(null);
    safeWrite(KEYS.group, null);
  }, []);

  const parkStoreCart = useCallback((storeId: string, storeName: string, items: CartItem[]) => {
    if (!storeId || items.length === 0) return;
    const list = safeRead<ParkedStoreCart[]>(KEYS.parked, []).filter((c) => c.storeId !== storeId);
    const next = [{ storeId, storeName, items, updatedAt: new Date().toISOString() }, ...list].slice(0, 4);
    setParkedCarts(next);
    safeWrite(KEYS.parked, next);
  }, []);

  const removeParkedCart = useCallback((storeId: string) => {
    const next = safeRead<ParkedStoreCart[]>(KEYS.parked, []).filter((c) => c.storeId !== storeId);
    setParkedCarts(next);
    safeWrite(KEYS.parked, next);
  }, []);

  const addUnlockedCoupon = useCallback((coupon: UnlockedRewardCoupon) => {
    const list = safeRead<UnlockedRewardCoupon[]>(KEYS.rewardCoupons, []).filter((c) => c.code !== coupon.code);
    const next = [coupon, ...list];
    setRewardCoupons(next);
    safeWrite(KEYS.rewardCoupons, next);
  }, []);

  const addMorningSub = useCallback(
    (item: Omit<MorningSubscriptionItem, 'id' | 'pausedTomorrow' | 'active'>) => {
      const list = safeRead<MorningSubscriptionItem[]>(KEYS.morningSubs, []);
      const idx = list.findIndex((s) => s.productId === item.productId);
      const record: MorningSubscriptionItem = {
        ...item,
        id: idx >= 0 ? list[idx].id : `msub-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        pausedTomorrow: false,
        active: true,
      };
      const next = idx >= 0 ? list.map((s, i) => (i === idx ? record : s)) : [record, ...list];
      setMorningSubs(next);
      safeWrite(KEYS.morningSubs, next);
    },
    [],
  );

  const updateMorningSubQty = useCallback((id: string, delta: number) => {
    const next = safeRead<MorningSubscriptionItem[]>(KEYS.morningSubs, [])
      .map((s) => (s.id === id ? { ...s, quantity: Math.max(0, s.quantity + delta) } : s))
      .filter((s) => s.quantity > 0);
    setMorningSubs(next);
    safeWrite(KEYS.morningSubs, next);
  }, []);

  const toggleMorningSubTomorrowPause = useCallback((id: string) => {
    const next = safeRead<MorningSubscriptionItem[]>(KEYS.morningSubs, []).map((s) =>
      s.id === id ? { ...s, pausedTomorrow: !s.pausedTomorrow } : s,
    );
    setMorningSubs(next);
    safeWrite(KEYS.morningSubs, next);
  }, []);

  const toggleMorningSubActive = useCallback((id: string) => {
    const next = safeRead<MorningSubscriptionItem[]>(KEYS.morningSubs, []).map((s) =>
      s.id === id ? { ...s, active: !s.active } : s,
    );
    setMorningSubs(next);
    safeWrite(KEYS.morningSubs, next);
  }, []);

  const setMorningSubFrequency = useCallback((id: string, frequency: SubscriptionFrequency) => {
    const next = safeRead<MorningSubscriptionItem[]>(KEYS.morningSubs, []).map((s) =>
      s.id === id ? { ...s, frequency } : s,
    );
    setMorningSubs(next);
    safeWrite(KEYS.morningSubs, next);
  }, []);

  const setMorningSubSlot = useCallback((id: string, slot: MorningSubscriptionItem['slot']) => {
    const next = safeRead<MorningSubscriptionItem[]>(KEYS.morningSubs, []).map((s) =>
      s.id === id ? { ...s, slot } : s,
    );
    setMorningSubs(next);
    safeWrite(KEYS.morningSubs, next);
  }, []);

  const removeMorningSub = useCallback((id: string) => {
    const next = safeRead<MorningSubscriptionItem[]>(KEYS.morningSubs, []).filter((s) => s.id !== id);
    setMorningSubs(next);
    safeWrite(KEYS.morningSubs, next);
  }, []);

  const setVacationMode = useCallback((patch: Partial<VacationModeState>) => {
    const next = { ...DEFAULT_VACATION, ...safeRead<VacationModeState>(KEYS.vacation, DEFAULT_VACATION), ...patch };
    setVacationModeState(next);
    safeWrite(KEYS.vacation, next);
  }, []);

  const setSubstitutePref = useCallback((pref: SubstitutePreference) => {
    setSubstitutePrefState(pref);
    safeWrite(KEYS.substitutePref, pref);
  }, []);

  const setSeniorMode = useCallback((enabled: boolean) => {
    setSeniorModeState(enabled);
    safeWrite(KEYS.seniorMode, enabled);
  }, []);

  const recordReplacement = useCallback((rec: InstantReplacementRecord) => {
    const current = safeRead<Record<string, InstantReplacementRecord>>(KEYS.replacements, {});
    const next = { ...current, [rec.orderId]: rec };
    setReplacements(next);
    safeWrite(KEYS.replacements, next);
  }, []);

  return {
    refills,
    addRefill,
    toggleRefill,
    removeRefill,
    alerts,
    setPriceAlert,
    removePriceAlert,
    notifPrefs,
    updateNotifPrefs,
    giftMeta,
    updateGiftMeta,
    groupCart,
    createGroupCart,
    joinGroupCart,
    addItemToGroupCart,
    removeGroupCartItem,
    leaveGroupCart,
    parkedCarts,
    parkStoreCart,
    removeParkedCart,
    rewardCoupons,
    addUnlockedCoupon,
    referralCount,
    morningSubs,
    addMorningSub,
    updateMorningSubQty,
    toggleMorningSubTomorrowPause,
    toggleMorningSubActive,
    setMorningSubFrequency,
    setMorningSubSlot,
    removeMorningSub,
    vacationMode,
    setVacationMode,
    substitutePref,
    setSubstitutePref,
    seniorMode,
    setSeniorMode,
    replacements,
    recordReplacement,
  };
}
