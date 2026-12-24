import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Banknote,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  FlaskConical,
  Gift,
  Heart,
  Loader2,
  Store,
  Lock,
  MapPin,
  Minus,
  Plus,
  RefreshCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tag,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { useKiko } from '../../context/KikoContext.tsx';
import { apiRequest } from '../../lib/api.ts';
import { useCustomerFeatures } from '../../lib/customerStore.ts';
import { KIKO_COPY, useKikoLang } from '../../lib/i18n.ts';
import { KikoImage } from '../../lib/images.tsx';
import { launchConfettiBurst } from '../../lib/motion.ts';
import { formatMoney, type Order, type PaymentMethod } from '../../shared/types.ts';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, handler: (resp: Record<string, unknown>) => void) => void;
    };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const existing = document.querySelector('script[data-kiko-razorpay]');
    if (existing) {
      existing.addEventListener('load', () => resolve(true));
      existing.addEventListener('error', () => resolve(false));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.setAttribute('data-kiko-razorpay', 'true');
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function CartDrawer({
  open,
  onClose,
  onProceedCheckout,
}: {
  open: boolean;
  onClose: () => void;
  onProceedCheckout: () => void;
}) {
  const [lang] = useKikoLang();
  const t = KIKO_COPY[lang];
  const {
    cartItems,
    cartStoreName,
    cartSubtotal,
    updateCartQty,
    removeCartItem,
    addToCart,
    clearCart,
    settings,
    stores,
    products,
    cartStoreId,
    toast,
  } = useKiko();
  const { parkedCarts, parkStoreCart, removeParkedCart } = useCustomerFeatures();

  const store = stores.find((s) => s.id === cartStoreId);
  const freeThreshold = settings.freeDeliveryThreshold ?? 499;
  const deliveryFee = cartSubtotal >= freeThreshold || cartItems.length === 0 ? 0 : store?.deliveryFee ?? 29;
  const freeProgress = Math.min(100, Math.round((cartSubtotal / Math.max(1, freeThreshold)) * 100));
  const unlocked = cartItems.length > 0 && cartSubtotal >= freeThreshold;
  const prevUnlockedRef = useRef(unlocked);

  useEffect(() => {
    if (open && unlocked && !prevUnlockedRef.current) {
      launchConfettiBurst(window.innerWidth - 200, 140);
    }
    prevUnlockedRef.current = unlocked;
  }, [open, unlocked]);

  const addOnSuggestions = useMemo(() => {
    if (!cartStoreId) return [];
    const inBagIds = new Set(cartItems.map((i) => i.productId));
    return products
      .filter((p) => p.storeId === cartStoreId && p.inStock && !inBagIds.has(p.id))
      .sort((a, b) => a.price - b.price)
      .slice(0, 3);
  }, [cartStoreId, cartItems, products]);

  const totalSavings = useMemo(() => {
    const mrpSaved = cartItems.reduce((sum, item) => {
      const prod = products.find((p) => p.id === item.productId);
      const mrp = prod?.mrp ?? 0;
      return mrp > item.unitPrice ? sum + (mrp - item.unitPrice) * item.quantity : sum;
    }, 0);
    const feeSaved = unlocked ? store?.deliveryFee ?? 29 : 0;
    return Number((mrpSaved + feeSaved).toFixed(2));
  }, [cartItems, products, unlocked, store]);

  if (!open) return null;

  return (
    <div
      className="animate-kiko-backdrop fixed inset-0 z-50 flex justify-end bg-[#191622]/45 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-kiko-drawer flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E8E5F2] px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-extrabold text-[#191622]">Your bag</h2>
            {cartStoreName && (
              <p className="text-xs text-[#777386]">{cartStoreName}</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {cartItems.length > 0 && (
              <button
                type="button"
                onClick={clearCart}
                className="text-xs font-semibold text-[#777386] hover:text-[#DC2626]"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-[#777386] hover:bg-[#F8F7FC] hover:text-[#191622]"
              aria-label="Close bag"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {cartItems.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
            <div className="animate-kiko-float flex h-16 w-16 items-center justify-center rounded-2xl bg-[#5B21B6]/10 text-[#5B21B6]">
              <CreditCard className="h-7 w-7" />
            </div>
            <p className="mt-4 font-display text-base font-extrabold text-[#191622]">Your bag is empty</p>
            <p className="mt-1.5 text-sm text-[#777386]">Browse food, groceries, produce, beauty, or tech essentials to begin an order.</p>
            <button
              type="button"
              onClick={onClose}
              className="kiko-btn-glow mt-5 rounded-full bg-[#5B21B6] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#7C3AED]"
            >
              Start shopping
            </button>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-6 py-4">
              <div
                key={cartSubtotal >= freeThreshold ? 'unlocked' : 'progress'}
                className={`mb-4 rounded-2xl border px-4 py-3.5 text-xs font-semibold text-[#191622] transition-colors ${
                  cartSubtotal >= freeThreshold
                    ? 'animate-kiko-unlock-pop border-[#16A34A]/25 bg-[#D9F99D]/55'
                    : 'border-[#E8E5F2] bg-[#F8F7FC]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5">
                    {cartSubtotal < freeThreshold ? (
                      <>
                        Add <span className="font-mono font-extrabold tabular-nums text-[#5B21B6]">{formatMoney(freeThreshold - cartSubtotal)}</span> more for free delivery
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5 text-[#16A34A]" />
                        <span className="font-bold text-[#16A34A]">{t.freeDeliveryUnlocked}</span>
                      </>
                    )}
                  </span>
                  <span className="font-mono text-[10px] font-bold text-[#5B21B6]">{freeProgress}%</span>
                </div>
                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-white shadow-inner">
                  <div
                    className={`kiko-bar-shine h-full rounded-full transition-all duration-500 ease-out ${cartSubtotal >= freeThreshold ? 'bg-[#16A34A]' : 'bg-gradient-to-r from-[#5B21B6] via-[#7C3AED] to-[#D9F99D]'}`}
                    style={{ width: `${freeProgress}%` }}
                  />
                </div>
              </div>
              {totalSavings > 0 && (
                <div className="mb-4 flex items-center justify-between rounded-xl border border-[#16A34A]/20 bg-gradient-to-r from-[#ECFDF5] to-[#D9F99D]/40 px-3.5 py-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#15803D]">
                    <Sparkles className="h-3.5 w-3.5" />
                    You&apos;re saving on this bag!
                  </span>
                  <span key={totalSavings} className="animate-kiko-price-pop font-mono font-extrabold tabular-nums text-[#15803D]">
                    {formatMoney(totalSavings)}
                  </span>
                </div>
              )}
              {parkedCarts.length > 0 && (
                <div className="mb-4 rounded-xl border border-[#E8E5F2] bg-[#F8F7FC] p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#5B21B6]">
                    <Store className="h-3.5 w-3.5" /> Multi-store carts saved ({parkedCarts.length})
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {parkedCarts.map((pc) => (
                      <button
                        key={pc.storeId}
                        type="button"
                        onClick={() => {
                          if (cartStoreId && cartStoreName && cartItems.length > 0) {
                            parkStoreCart(cartStoreId, cartStoreName, cartItems);
                          }
                          clearCart();
                          pc.items.forEach((it) => {
                            const prod = products.find((p) => p.id === it.productId);
                            if (prod) addToCart(prod, it.variantLabel, it.quantity);
                          });
                          removeParkedCart(pc.storeId);
                          toast(`Switched to ${pc.storeName} bag`, 'success');
                        }}
                        className="rounded-full border border-[#5B21B6]/25 bg-white px-2.5 py-1 text-[10px] font-bold text-[#191622] hover:border-[#5B21B6]"
                      >
                        {pc.storeName} ({pc.items.reduce((s, i) => s + i.quantity, 0)})
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="divide-y divide-[#E8E5F2]">
                {cartItems.map((item, idx) => (
                  <div key={item.id} className={`animate-kiko-stagger stagger-${Math.min(6, idx + 1)} flex gap-3.5 py-4`}>
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-[#F8F7FC]">
                      <KikoImage imageKey={item.imageKey} alt={item.productName} className="h-full w-full object-cover" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-[#191622]">{item.productName}</p>
                          <p className="text-xs text-[#777386]">
                            {item.variantLabel || item.unitLabel}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeCartItem(item.id)}
                          className="text-[#777386] hover:text-[#DC2626]"
                          aria-label={`Remove ${item.productName}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="mt-3 flex items-center justify-between">
                        <div className="flex items-center gap-2 rounded-xl bg-[#5B21B6] px-1 py-0.5 text-white">
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.id, -1)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-[#7C3AED]"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span key={item.quantity} className="animate-kiko-bounce min-w-[18px] text-center font-mono text-xs font-extrabold tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.id, 1)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-[#7C3AED] active:scale-90"
                            aria-label="Increase quantity"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                        <span key={`${item.id}-${item.quantity}`} className="animate-kiko-price-pop font-mono text-sm font-extrabold tabular-nums text-[#191622]">
                          {formatMoney(item.unitPrice * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {addOnSuggestions.length > 0 && (
                <div className="mt-5 rounded-2xl border border-[#E8E5F2] bg-[#F8F7FC] p-3.5">
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-display text-xs font-extrabold text-[#191622]">{t.forgotThese}</p>
                      <p className="text-[11px] text-[#777386]">{t.forgotSub}</p>
                    </div>
                    <Sparkles className="h-4 w-4 text-[#5B21B6]" />
                  </div>
                  <div className="space-y-2">
                    {addOnSuggestions.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-2.5 rounded-xl border border-[#E8E5F2] bg-white p-2"
                      >
                        <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-[#F8F7FC]">
                          <KikoImage imageKey={item.imageKey} alt={item.name} className="h-full w-full object-cover" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-bold text-[#191622]">{item.name}</p>
                          <p className="font-mono text-[11px] font-semibold text-[#777386]">
                            {formatMoney(item.price)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => addToCart(item, item.variants?.[0]?.label, 1)}
                          className="kiko-btn-glow shrink-0 rounded-lg border border-[#5B21B6]/35 bg-[#5B21B6]/5 px-2.5 py-1.5 text-[11px] font-extrabold text-[#5B21B6] hover:bg-[#5B21B6] hover:text-white"
                        >
                          + Add
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="border-t border-[#E8E5F2] bg-gradient-to-b from-[#F8F7FC] to-white px-6 py-5 shadow-[0_-10px_28px_-16px_rgba(91,33,182,0.18)]">
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between text-[#777386]">
                  <span>Subtotal</span>
                  <span key={cartSubtotal} className="animate-kiko-price-pop font-mono tabular-nums text-[#191622]">{formatMoney(cartSubtotal)}</span>
                </div>
                <div className="flex justify-between text-[#777386]">
                  <span>Delivery fee</span>
                  <span className="font-mono tabular-nums text-[#16A34A] font-semibold">{deliveryFee === 0 ? 'Free' : formatMoney(deliveryFee)}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onProceedCheckout();
                }}
                className="kiko-btn-glow group mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#5B21B6] to-[#7C3AED] py-3.5 text-sm font-bold text-white shadow-lg shadow-[#5B21B6]/25 active:scale-[0.98]"
              >
                <span>Proceed to checkout · {formatMoney(cartSubtotal + deliveryFee)}</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

const PAYMENT_OPTIONS: { id: PaymentMethod; label: string; desc: string; icon: typeof CreditCard; online: boolean }[] = [
  { id: 'UPI', label: 'UPI (Razorpay)', desc: 'GPay, PhonePe, Paytm, BHIM', icon: Smartphone, online: true },
  { id: 'CARD', label: 'Credit / Debit Card', desc: 'Visa, Mastercard, RuPay via Razorpay', icon: CreditCard, online: true },
  { id: 'WALLET', label: 'Net Banking & Wallets', desc: 'Secure online checkout via Razorpay', icon: Wallet, online: true },
  { id: 'COD', label: 'Cash on Delivery', desc: 'Pay your delivery partner at handoff', icon: Banknote, online: false },
];

export function CheckoutView({
  onBack,
  onOrderConfirmed,
}: {
  onBack: () => void;
  onOrderConfirmed: (order: Order) => void;
}) {
  const {
    user,
    openAuthModal,
    cartItems,
    cartStoreId,
    cartStoreName,
    cartSubtotal,
    stores,
    addresses,
    selectedAddressId,
    setSelectedAddressId,
    coupons,
    settings,
    clearCart,
    upsertOrder,
    toast,
  } = useKiko();

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [couponError, setCouponError] = useState('');
  const [instructions, setInstructions] = useState('');
  const [customLine1, setCustomLine1] = useState('');
  const [customCity, setCustomCity] = useState('Chennai, Tamil Nadu');
  const [customPostal, setCustomPostal] = useState('600017');
  const [razorpayConfigured, setRazorpayConfigured] = useState<boolean | null>(null);
  const [razorpayMode, setRazorpayMode] = useState<'test' | 'live' | 'unconfigured'>('unconfigured');

  // Explicit checkout lifecycle state to prevent duplicate submissions
  const [phase, setPhase] = useState<'review' | 'processing' | 'success' | 'failure'>('review');
  const [processingLabel, setProcessingLabel] = useState('Preparing secure checkout…');
  const [failureReason, setFailureReason] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const idempotencyKeyRef = useRef<string>(`kiko-${crypto.randomUUID()}`);

  // Razorpay Test Mode sandbox state (used when live gateway keys are not configured)
  const [testModalOpen, setTestModalOpen] = useState(false);
  const [testPaymentRef, setTestPaymentRef] = useState<string | null>(null);
  const [testMethodTab, setTestMethodTab] = useState<'UPI' | 'CARD' | 'NETBANKING' | 'WALLET'>('UPI');
  const [testUpiId, setTestUpiId] = useState('success@razorpay');
  const [testBank, setTestBank] = useState('HDFC Bank');
  const [testWallet, setTestWallet] = useState('Paytm');
  const [testProcessing, setTestProcessing] = useState(false);

  useEffect(() => {
    apiRequest<{ configured: boolean; mode: 'test' | 'live' | 'unconfigured' }>('/api/payments/config')
      .then((res) => {
        setRazorpayConfigured(res.configured);
        setRazorpayMode(res.mode);
      })
      .catch(() => {
        setRazorpayConfigured(false);
        setRazorpayMode('unconfigured');
      });
  }, []);

  // Delivery slot, gift order & optional rider tip state
  const { giftMeta, updateGiftMeta } = useCustomerFeatures();
  const [deliveryMode, setDeliveryMode] = useState<'express' | 'instant' | 'scheduled'>('instant');
  const [scheduledSlot, setScheduledSlot] = useState('Today, 4:00 – 5:00 PM');
  const [riderTip, setRiderTip] = useState<number>(0);

  const store = stores.find((s) => s.id === cartStoreId);
  const freeThreshold = settings.freeDeliveryThreshold ?? 45;
  const deliveryFee = cartSubtotal >= freeThreshold ? 0 : store?.deliveryFee ?? 2.99;
  const platformFee = settings.platformFeeFlat ?? 0.99;
  const taxRate = settings.taxRatePercent ?? 8;
  const taxAmount = useMemo(() => Number(((Math.max(0, cartSubtotal - discountAmount) * taxRate) / 100).toFixed(2)), [cartSubtotal, discountAmount, taxRate]);
  const grandTotal = useMemo(
    () => Number((cartSubtotal + deliveryFee - discountAmount + platformFee + taxAmount + riderTip).toFixed(2)),
    [cartSubtotal, deliveryFee, discountAmount, platformFee, taxAmount, riderTip],
  );

  const selectedOption = PAYMENT_OPTIONS.find((o) => o.id === paymentMethod) || PAYMENT_OPTIONS[0];

  const applyCoupon = async (code: string) => {
    setCouponError('');
    try {
      const res = await apiRequest<{ valid: boolean; code: string; discountAmount: number }>('/api/coupons/validate', {
        method: 'POST',
        body: JSON.stringify({ code, subtotal: cartSubtotal, deliveryFee }),
      });
      setAppliedCoupon(res.code);
      setDiscountAmount(res.discountAmount);
      setCouponInput(res.code);
      toast(`Applied ${res.code} — saved ${formatMoney(res.discountAmount)}`, 'success');
    } catch (err) {
      setAppliedCoupon(null);
      setDiscountAmount(0);
      setCouponError(err instanceof Error ? err.message : 'Coupon invalid.');
    }
  };

  const buildOrderPayload = () => ({
    storeId: cartStoreId,
    items: cartItems.map((i) => ({
      productId: i.productId,
      quantity: i.quantity,
      variantLabel: i.variantLabel,
    })),
    addressId: customLine1.trim() ? undefined : selectedAddressId || undefined,
    customAddress: customLine1.trim()
      ? { label: 'Delivery', line1: customLine1.trim(), city: customCity.trim(), postalCode: customPostal.trim() }
      : undefined,
    paymentMethod,
    couponCode: appliedCoupon || undefined,
    instructions: [
      deliveryMode === 'express' ? 'Express Priority (10–15 min)' : '',
      deliveryMode === 'scheduled' ? `Scheduled slot: ${scheduledSlot}` : '',
      giftMeta.isGift ? `GIFT for ${giftMeta.recipientName || 'Recipient'}${giftMeta.giftWrap ? ' (Gift Wrap)' : ''}${giftMeta.message ? ` — "${giftMeta.message}"` : ''}` : '',
      riderTip > 0 ? `Rider tip: ${formatMoney(riderTip)}` : '',
      instructions.trim(),
    ]
      .filter(Boolean)
      .join(' · ') || undefined,
  });

  const handlePlaceOrder = async () => {
    if (phase === 'processing') return;
    if (!user) {
      openAuthModal('CUSTOMER');
      return;
    }
    if (!cartStoreId || cartItems.length === 0) return;

    setFailureReason('');
    setTestPaymentRef(null);

    // Razorpay Test Mode sandbox when real gateway keys are not configured
    if (selectedOption.online && !razorpayConfigured) {
      setTestMethodTab(paymentMethod === 'CARD' ? 'CARD' : paymentMethod === 'WALLET' ? 'WALLET' : 'UPI');
      setPhase('review');
      setTestModalOpen(true);
      return;
    }

    setPhase('processing');

    // Cash on Delivery path (direct order creation)
    if (paymentMethod === 'COD') {
      setProcessingLabel('Confirming your Cash on Delivery order…');
      try {
        const res = await apiRequest<{ order: Order }>('/api/orders', {
          method: 'POST',
          body: JSON.stringify(buildOrderPayload()),
        });
        upsertOrder(res.order);
        clearCart();
        setConfirmedOrder(res.order);
        setPhase('success');
        launchConfettiBurst();
        idempotencyKeyRef.current = `kiko-${crypto.randomUUID()}`;
        toast(`Order ${res.order.orderNumber} placed`, 'success');
      } catch (err) {
        setFailureReason(err instanceof Error ? err.message : 'Unable to place your order.');
        setPhase('failure');
      }
      return;
    }

    // Razorpay Online Payment Flow (strict server-side order creation + HMAC verification)
    try {
      setProcessingLabel('Creating secure Razorpay order…');
      const rzpInit = await apiRequest<{
        keyId: string;
        orderId: string;
        orderNumber: string;
        razorpayOrderId: string;
        amountSubunits: number;
        currency: string;
      }>('/api/payments/create-order', {
        method: 'POST',
        body: JSON.stringify({
          ...buildOrderPayload(),
          idempotencyKey: idempotencyKeyRef.current,
          currency: 'INR',
        }),
      });

      setProcessingLabel('Loading Razorpay Checkout…');
      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        throw new Error('Could not load Razorpay Checkout script. Check your network connection or select Cash on Delivery.');
      }

      const rzp = new window.Razorpay({
        key: rzpInit.keyId,
        amount: rzpInit.amountSubunits,
        currency: rzpInit.currency,
        name: 'KIKO',
        description: `Order ${rzpInit.orderNumber} · ${cartStoreName || 'KIKO Store'}`,
        order_id: rzpInit.razorpayOrderId,
        prefill: {
          name: user.name,
          email: user.email,
          contact: user.phone,
        },
        theme: { color: '#5B21B6' },
        handler: async (response: Record<string, unknown>) => {
          setProcessingLabel('Verifying payment signature securely…');
          try {
            const verifyRes = await apiRequest<{ verified: boolean; order: Order }>('/api/payments/verify', {
              method: 'POST',
              body: JSON.stringify({
                orderId: rzpInit.orderId,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });
            if (!verifyRes.verified) {
              throw new Error('Server could not verify payment signature.');
            }
            upsertOrder(verifyRes.order);
            clearCart();
            setConfirmedOrder(verifyRes.order);
            setPhase('success');
            launchConfettiBurst();
            idempotencyKeyRef.current = `kiko-${crypto.randomUUID()}`;
            toast(`Payment verified · ${verifyRes.order.orderNumber}`, 'success');
          } catch (verifyErr) {
            setFailureReason(
              verifyErr instanceof Error
                ? verifyErr.message
                : 'Payment verification failed on the server.',
            );
            setPhase('failure');
          }
        },
        modal: {
          ondismiss: () => {
            setFailureReason('Payment window was closed before completing payment.');
            setPhase('failure');
          },
        },
      });

      rzp.on('payment.failed', (resp: Record<string, unknown>) => {
        const errObj = resp.error as { description?: string } | undefined;
        setFailureReason(errObj?.description || 'Payment failed or was declined by your bank.');
        setPhase('failure');
      });

      setProcessingLabel('Waiting for Razorpay payment completion…');
      rzp.open();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to start Razorpay checkout.';
      if (/401|authentication failed|not configured/i.test(msg)) {
        setRazorpayConfigured(false);
        setRazorpayMode('unconfigured');
        setTestMethodTab(paymentMethod === 'CARD' ? 'CARD' : paymentMethod === 'WALLET' ? 'WALLET' : 'UPI');
        setPhase('review');
        setTestModalOpen(true);
        toast('Razorpay key authentication failed — switched to Test Mode sandbox', 'neutral');
        return;
      }
      setFailureReason(msg);
      setPhase('failure');
    }
  };

  const handleTestPaymentSuccess = async () => {
    if (testProcessing || !cartStoreId || cartItems.length === 0) return;
    setTestProcessing(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 650));
      const res = await apiRequest<{ order: Order }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify(buildOrderPayload()),
      });
      const ref = `pay_test_${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
      setTestPaymentRef(ref);
      setTestModalOpen(false);
      upsertOrder(res.order);
      clearCart();
      setConfirmedOrder(res.order);
      setPhase('success');
      launchConfettiBurst();
      idempotencyKeyRef.current = `kiko-${crypto.randomUUID()}`;
      toast(`Payment successful (Test Mode) · ${res.order.orderNumber}`, 'success');
    } catch (err) {
      setTestModalOpen(false);
      setFailureReason(err instanceof Error ? err.message : 'Unable to complete simulated test payment.');
      setPhase('failure');
    } finally {
      setTestProcessing(false);
    }
  };

  const handleTestPaymentFailure = () => {
    setTestModalOpen(false);
    setTestPaymentRef(null);
    setFailureReason('Simulated payment failure (Test Mode): Your bank declined the test authorization. No real charge was created.');
    setPhase('failure');
  };

  if (phase === 'processing') {
    return (
      <div className="mx-auto max-w-lg py-16 animate-kiko-modal">
        <div className="rounded-3xl border border-[#E8E5F2] bg-white p-10 text-center shadow-sm">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#5B21B6]/10 text-[#5B21B6]">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
          <h1 className="mt-5 font-display text-2xl font-extrabold text-[#191622]">Processing payment</h1>
          <p className="mt-2 text-sm text-[#777386]">{processingLabel}</p>
          <p className="mt-5 flex items-center justify-center gap-1.5 text-xs font-semibold text-[#16A34A]">
            <Lock className="h-3.5 w-3.5" /> Server-verified transaction · Do not close this tab
          </p>
        </div>
      </div>
    );
  }

  if (phase === 'success' && confirmedOrder) {
    const isPaid = confirmedOrder.paymentStatus === 'PAID' || Boolean(testPaymentRef);
    return (
      <div className="mx-auto max-w-xl py-10 animate-kiko-modal">
        <div className="rounded-3xl border border-[#16A34A]/20 bg-white p-8 text-center shadow-lg shadow-[#16A34A]/5">
          <div className="relative mx-auto flex h-20 w-20 items-center justify-center">
            <span className="absolute inset-0 animate-ping rounded-full bg-[#16A34A]/20" />
            <div className="animate-kiko-check relative flex h-16 w-16 items-center justify-center rounded-full bg-[#16A34A] text-white shadow-lg shadow-[#16A34A]/30">
              <CheckCircle2 className="h-9 w-9" />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#16A34A]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#16A34A]">
              <ShieldCheck className="h-3.5 w-3.5" />
              {isPaid ? (testPaymentRef ? 'Payment Verified (Test Mode)' : 'Payment Verified & Confirmed') : 'Order Confirmed'}
            </span>
            {testPaymentRef && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F59E0B]/15 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#B45309]">
                <FlaskConical className="h-3 w-3" /> Test Mode
              </span>
            )}
          </div>

          <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-[#191622]">
            {isPaid ? 'Payment Successful!' : 'Order Confirmed!'}
          </h1>
          <p className="mt-1.5 text-sm text-[#777386]">
            Order <span className="font-mono font-bold text-[#191622]">{confirmedOrder.orderNumber}</span> sent to{' '}
            {confirmedOrder.storeName}. Estimated arrival in{' '}
            <span className="font-semibold text-[#5B21B6]">{confirmedOrder.estimatedMinutes} min</span>.
          </p>

          <div className="mt-6 rounded-2xl bg-gradient-to-br from-[#5B21B6] to-[#7C3AED] p-5 text-white shadow-md shadow-[#5B21B6]/20">
            <p className="text-xs font-semibold text-white/80">Delivery verification OTP</p>
            <p className="mt-1 font-mono text-3xl font-extrabold tracking-[0.28em] text-[#D9F99D]">
              {confirmedOrder.deliveryOtp}
            </p>
            <p className="mt-1.5 text-xs text-white/80">
              Share this 4-digit code with your KIKO delivery partner at handoff.
            </p>
          </div>

          <div className="mt-6 divide-y divide-[#E8E5F2] rounded-2xl border border-[#E8E5F2] bg-[#F8F7FC] px-4 text-sm">
            <div className="flex items-center justify-between py-3">
              <span className="text-[#777386]">Order number</span>
              <span className="font-mono font-bold text-[#191622]">{confirmedOrder.orderNumber}</span>
            </div>
            <div className="flex items-center justify-between py-3">
              <span className="text-[#777386]">Payment method</span>
              <span className="font-semibold text-[#191622]">
                {confirmedOrder.paymentMethod}
                {testPaymentRef ? ' · Razorpay Test' : ''}
              </span>
            </div>
            {testPaymentRef && (
              <div className="flex items-center justify-between py-3">
                <span className="text-[#777386]">Test payment ID</span>
                <span className="font-mono text-xs font-bold text-[#5B21B6]">{testPaymentRef}</span>
              </div>
            )}
            <div className="flex items-center justify-between py-3">
              <span className="text-[#777386]">
                Amount ({testPaymentRef ? 'PAID · Test Mode' : confirmedOrder.paymentStatus})
              </span>
              <span className="font-mono font-extrabold tabular-nums text-[#16A34A]">
                {formatMoney(confirmedOrder.totalAmount)}
              </span>
            </div>
            <div className="flex items-center justify-between py-3">
              <span className="text-[#777386]">Estimated delivery</span>
              <span className="font-mono font-bold text-[#5B21B6]">{confirmedOrder.estimatedMinutes} min</span>
            </div>
          </div>

          {testPaymentRef && (
            <p className="mt-4 text-[11px] text-[#777386]">
              Simulated Razorpay Test Mode receipt — no real bank account or card was charged.
            </p>
          )}

          <button
            type="button"
            onClick={() => onOrderConfirmed(confirmedOrder)}
            className="kiko-btn-glow mt-6 w-full rounded-xl bg-gradient-to-r from-[#5B21B6] to-[#7C3AED] py-3.5 text-sm font-bold text-white shadow-lg shadow-[#5B21B6]/25 transition-transform active:scale-[0.98]"
          >
            Track order live
          </button>
        </div>
      </div>
    );
  }

  if (phase === 'failure') {
    return (
      <div className="mx-auto max-w-lg py-12 animate-kiko-modal">
        <div className="rounded-3xl border border-[#DC2626]/20 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-50 text-[#DC2626]">
            <AlertTriangle className="h-8 w-8" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-extrabold text-[#191622]">Payment not completed</h1>
          <p className="mt-2 text-sm leading-relaxed text-[#777386]">
            {failureReason || 'Your payment could not be completed. No duplicate charge will be created.'}
          </p>
          <div className="mt-7 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => handlePlaceOrder()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#5B21B6] py-3 text-sm font-bold text-white hover:bg-[#7C3AED]"
            >
              <RefreshCcw className="h-4 w-4" /> Retry payment
            </button>
            <button
              type="button"
              onClick={() => {
                setPaymentMethod('COD');
                setPhase('review');
              }}
              className="w-full rounded-xl border border-[#E8E5F2] py-3 text-sm font-bold text-[#191622] hover:bg-[#F8F7FC]"
            >
              Change payment method
            </button>
            <button
              type="button"
              onClick={onBack}
              className="w-full py-2 text-xs font-semibold text-[#777386] hover:text-[#5B21B6]"
            >
              Return to cart
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-kiko-in">
      <button
        type="button"
        onClick={onBack}
        className="mb-6 flex items-center gap-1.5 text-sm font-semibold text-[#777386] hover:text-[#5B21B6]"
      >
        <ArrowLeft className="h-4 w-4" /> Back to store
      </button>

      <div className="grid gap-8 lg:grid-cols-[1.45fr_1fr]">
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#191622]">Checkout</h1>
            <p className="mt-1 text-sm text-[#777386]">Single-store order from {cartStoreName || 'KIKO partner'}</p>
          </div>

          {/* Delivery Address */}
          <section className="rounded-2xl border border-[#E8E5F2] bg-white p-6">
            <div className="flex items-center gap-2 text-sm font-bold text-[#191622]">
              <MapPin className="h-4 w-4 text-[#5B21B6]" /> Delivery address
            </div>
            {addresses.length > 0 ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {addresses.map((addr) => (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => {
                      setSelectedAddressId(addr.id);
                      setCustomLine1('');
                    }}
                    className={`rounded-xl border p-4 text-left transition-colors ${selectedAddressId === addr.id && !customLine1 ? 'border-[#5B21B6] bg-[#5B21B6]/[0.04]' : 'border-[#E8E5F2] hover:border-[#7C3AED]/40'}`}
                  >
                    <div className="text-xs font-bold text-[#191622]">{addr.label}</div>
                    <div className="mt-1 text-sm text-[#191622]">{addr.line1}</div>
                    <div className="text-xs text-[#777386]">{addr.city} {addr.postalCode}</div>
                  </button>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-xs text-[#777386]">
                {user ? 'Add an address below to deliver this order.' : 'Sign in or enter your delivery address below.'}
              </p>
            )}

            <div className="mt-4 border-t border-[#E8E5F2] pt-4">
              <p className="mb-2 text-xs font-semibold text-[#777386]">Or deliver to a new address</p>
              <div className="grid gap-2.5 sm:grid-cols-3">
                <input
                  type="text"
                  placeholder="Street address & apt"
                  value={customLine1}
                  onChange={(e) => setCustomLine1(e.target.value)}
                  className="sm:col-span-2 rounded-xl border border-[#E8E5F2] px-3.5 py-2.5 text-sm outline-none focus:border-[#5B21B6]"
                />
                <input
                  type="text"
                  placeholder="Postal code"
                  value={customPostal}
                  onChange={(e) => setCustomPostal(e.target.value)}
                  className="rounded-xl border border-[#E8E5F2] px-3.5 py-2.5 text-sm outline-none focus:border-[#5B21B6]"
                />
              </div>
            </div>

            <div className="mt-4">
              <label htmlFor="delivery-notes" className="mb-1.5 block text-xs font-semibold text-[#777386]">
                Delivery instructions (optional)
              </label>
              <input
                id="delivery-notes"
                type="text"
                placeholder="Gate code, drop-off preference, or call on arrival"
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                className="w-full rounded-xl border border-[#E8E5F2] px-3.5 py-2.5 text-sm outline-none focus:border-[#5B21B6]"
              />
            </div>
          </section>

          {/* Delivery Time Slot & Rider Tip */}
          <section className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#E8E5F2] bg-white p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-[#191622]">
                <Clock className="h-4 w-4 text-[#5B21B6]" /> Delivery speed
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setDeliveryMode('express')}
                  className={`rounded-xl border px-2.5 py-2 text-left text-xs font-bold transition-colors ${
                    deliveryMode === 'express'
                      ? 'border-[#5B21B6] bg-[#5B21B6]/[0.06] text-[#5B21B6]'
                      : 'border-[#E8E5F2] text-[#777386] hover:border-[#7C3AED]/40'
                  }`}
                >
                  <div>Express</div>
                  <div className="text-[10px] font-medium opacity-80">10–15 min</div>
                </button>
                <button
                  type="button"
                  onClick={() => setDeliveryMode('instant')}
                  className={`rounded-xl border px-2.5 py-2 text-left text-xs font-bold transition-colors ${
                    deliveryMode === 'instant'
                      ? 'border-[#5B21B6] bg-[#5B21B6]/[0.06] text-[#5B21B6]'
                      : 'border-[#E8E5F2] text-[#777386] hover:border-[#7C3AED]/40'
                  }`}
                >
                  <div>Standard</div>
                  <div className="text-[10px] font-medium opacity-80">20–30 min</div>
                </button>
                <button
                  type="button"
                  onClick={() => setDeliveryMode('scheduled')}
                  className={`rounded-xl border px-2.5 py-2 text-left text-xs font-bold transition-colors ${
                    deliveryMode === 'scheduled'
                      ? 'border-[#5B21B6] bg-[#5B21B6]/[0.06] text-[#5B21B6]'
                      : 'border-[#E8E5F2] text-[#777386] hover:border-[#7C3AED]/40'
                  }`}
                >
                  <div>Schedule</div>
                  <div className="text-[10px] font-medium opacity-80">Pick a slot</div>
                </button>
              </div>
              {deliveryMode === 'scheduled' && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {[
                    'Today, 4:00 – 5:00 PM',
                    'Today, 6:00 – 7:00 PM',
                    'Today, 8:00 – 9:00 PM',
                    'Tomorrow, 8:00 – 9:00 AM',
                  ].map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setScheduledSlot(slot)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        scheduledSlot === slot
                          ? 'border-[#5B21B6] bg-[#5B21B6] text-white'
                          : 'border-[#E8E5F2] bg-[#F8F7FC] text-[#191622] hover:border-[#7C3AED]/40'
                      }`}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-[#E8E5F2] bg-white p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-[#191622]">
                <Heart className="h-4 w-4 text-[#EC4899]" /> Tip your delivery partner
              </div>
              <p className="mt-0.5 text-[11px] text-[#777386]">100% goes straight to your rider.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {[0, 10, 20, 30, 50].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setRiderTip(amt)}
                    className={`rounded-xl border px-3 py-2 font-mono text-xs font-extrabold transition-all active:scale-95 ${
                      riderTip === amt
                        ? 'border-[#5B21B6] bg-[#5B21B6] text-[#D9F99D] shadow-sm'
                        : 'border-[#E8E5F2] bg-[#F8F7FC] text-[#191622] hover:border-[#7C3AED]/40'
                    }`}
                  >
                    {amt === 0 ? 'None' : `₹${amt}`}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Gift Ordering Panel */}
          <section className="rounded-2xl border border-[#E8E5F2] bg-white p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-bold text-[#191622]">
                <Gift className="h-4 w-4 text-[#5B21B6]" /> Send as a gift
              </div>
              <button
                type="button"
                onClick={() => updateGiftMeta({ isGift: !giftMeta.isGift })}
                className={`h-6 w-11 rounded-full p-0.5 transition ${giftMeta.isGift ? 'bg-[#5B21B6]' : 'bg-[#E8E5F2]'}`}
                aria-label="Toggle gift ordering"
              >
                <span className={`block h-5 w-5 rounded-full bg-white shadow-sm transition ${giftMeta.isGift ? 'translate-x-5' : ''}`} />
              </button>
            </div>
            <p className="mt-1 text-[11px] text-[#777386]">Prices are hidden on the delivery slip. Add a personal greeting card.</p>
            {giftMeta.isGift && (
              <div className="mt-3 space-y-2.5">
                <input
                  value={giftMeta.recipientName}
                  onChange={(e) => updateGiftMeta({ recipientName: e.target.value })}
                  placeholder="Recipient's name"
                  className="w-full rounded-xl border border-[#E8E5F2] px-3.5 py-2 text-sm outline-none focus:border-[#5B21B6]"
                />
                <input
                  value={giftMeta.message}
                  onChange={(e) => updateGiftMeta({ message: e.target.value })}
                  placeholder="Short greeting message (optional)"
                  className="w-full rounded-xl border border-[#E8E5F2] px-3.5 py-2 text-sm outline-none focus:border-[#5B21B6]"
                />
                <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#3C3749]">
                  <input
                    type="checkbox"
                    checked={giftMeta.giftWrap}
                    onChange={(e) => updateGiftMeta({ giftWrap: e.target.checked })}
                    className="h-4 w-4 accent-[#5B21B6]"
                  />
                  Include lilac ribbon gift wrap (Complimentary)
                </label>
              </div>
            )}
          </section>

          {/* Payment Method */}
          <section className="rounded-2xl border border-[#E8E5F2] bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#191622]">Payment method</h2>
                <p className="mt-0.5 text-xs text-[#777386]">
                  Online payments are verified server-side via Razorpay HMAC signature checks.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#16A34A]">
                <ShieldCheck className="h-4 w-4" />
                {razorpayConfigured ? `Razorpay ${razorpayMode} mode` : 'Razorpay Test Mode'}
              </span>
            </div>

            {razorpayConfigured === false && selectedOption.online && (
              <div className="mt-4 flex items-start gap-3 rounded-xl border border-[#5B21B6]/20 bg-[#5B21B6]/[0.05] px-4 py-3 text-xs text-[#191622]">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#5B21B6] text-[#D9F99D]">
                  <FlaskConical className="h-3.5 w-3.5" />
                </span>
                <div>
                  <p className="font-bold text-[#5B21B6]">Razorpay Test Mode Ready</p>
                  <p className="mt-0.5 text-[#777386]">
                    Try UPI, Card, Net Banking, or Wallet right now with a simulated checkout window — no real money is charged. Adding live Razorpay keys switches to real verified payments automatically.
                  </p>
                </div>
              </div>
            )}

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {PAYMENT_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = paymentMethod === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPaymentMethod(opt.id)}
                    className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-all ${active ? 'border-[#5B21B6] bg-[#5B21B6]/[0.05] shadow-sm' : 'border-[#E8E5F2] hover:border-[#7C3AED]/40'}`}
                  >
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${active ? 'bg-[#5B21B6] text-[#D9F99D]' : 'bg-[#F8F7FC] text-[#777386]'}`}>
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#191622]">{opt.label}</div>
                      <div className="text-xs text-[#777386]">{opt.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Summary Column */}
        <aside className="h-fit space-y-5 rounded-2xl border border-[#E8E5F2] bg-white p-6 lg:sticky lg:top-24">
          <h2 className="font-display text-base font-extrabold text-[#191622]">Order summary</h2>
          <div className="divide-y divide-[#E8E5F2] text-sm">
            {cartItems.map((i) => (
              <div key={i.id} className="flex justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <span className="font-semibold text-[#191622]">{i.quantity}× {i.productName}</span>
                  {i.variantLabel && <div className="text-xs text-[#777386]">{i.variantLabel}</div>}
                </div>
                <span className="font-mono tabular-nums text-[#191622]">{formatMoney(i.unitPrice * i.quantity)}</span>
              </div>
            ))}
          </div>

          {/* Coupon */}
          <div className="border-t border-[#E8E5F2] pt-4">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Tag className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#777386]" />
                <input
                  type="text"
                  placeholder="Promo code"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  className="w-full rounded-xl border border-[#E8E5F2] py-2 pl-9 pr-3 font-mono text-xs uppercase outline-none focus:border-[#5B21B6]"
                />
              </div>
              <button
                type="button"
                onClick={() => applyCoupon(couponInput)}
                className="rounded-xl border border-[#5B21B6] px-4 py-2 text-xs font-bold text-[#5B21B6] hover:bg-[#5B21B6]/5"
              >
                Apply
              </button>
            </div>
            {couponError && <p className="mt-1.5 text-xs text-[#DC2626]">{couponError}</p>}
            {appliedCoupon && (
              <p className="mt-1.5 text-xs font-semibold text-[#16A34A]">
                Code {appliedCoupon} saved {formatMoney(discountAmount)}.
              </p>
            )}
            <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#777386]">
              {coupons.slice(0, 3).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => applyCoupon(c.code)}
                  className="underline decoration-[#E8E5F2] underline-offset-2 hover:text-[#5B21B6]"
                >
                  {c.code}
                </button>
              ))}
            </div>
          </div>

          {/* Totals */}
          <div className="space-y-2 border-t border-[#E8E5F2] pt-4 text-sm">
            <div className="flex justify-between text-[#777386]">
              <span>Items subtotal</span>
              <span className="font-mono tabular-nums text-[#191622]">{formatMoney(cartSubtotal)}</span>
            </div>
            <div className="flex justify-between text-[#777386]">
              <span>Delivery fee</span>
              <span className="font-mono tabular-nums text-[#191622]">{deliveryFee === 0 ? 'Free' : formatMoney(deliveryFee)}</span>
            </div>
            <div className="flex justify-between text-[#777386]">
              <span>Platform fee</span>
              <span className="font-mono tabular-nums text-[#191622]">{formatMoney(platformFee)}</span>
            </div>
            <div className="flex justify-between text-[#777386]">
              <span>Estimated tax</span>
              <span className="font-mono tabular-nums text-[#191622]">{formatMoney(taxAmount)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-[#16A34A]">
                <span>Coupon discount</span>
                <span className="font-mono tabular-nums">-{formatMoney(discountAmount)}</span>
              </div>
            )}
            {riderTip > 0 && (
              <div className="flex justify-between text-[#5B21B6]">
                <span>Rider tip</span>
                <span className="font-mono font-semibold tabular-nums">{formatMoney(riderTip)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-[#E8E5F2] pt-3 font-display text-base font-extrabold text-[#191622]">
              <span>Total payable</span>
              <span className="font-mono tabular-nums">{formatMoney(grandTotal)}</span>
            </div>
          </div>

          <button
            type="button"
            disabled={cartItems.length === 0}
            onClick={handlePlaceOrder}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#5B21B6] py-3.5 text-sm font-bold text-white shadow-sm transition-all hover:bg-[#7C3AED] active:scale-[0.98] disabled:opacity-60"
          >
            <Lock className="h-4 w-4" />
            <span>
              {user
                ? paymentMethod === 'COD'
                  ? `Place COD order · ${formatMoney(grandTotal)}`
                  : `Pay securely · ${formatMoney(grandTotal)}`
                : 'Sign in to place order'}
            </span>
          </button>
          <p className="text-center text-[11px] text-[#777386]">
            {selectedOption.online
              ? razorpayConfigured
                ? 'Protected by Razorpay Checkout & server-side signature verification.'
                : 'Opens Razorpay Test Mode sandbox — no real charge.'
              : 'Pay only after verifying your items and 4-digit delivery OTP.'}
          </p>
        </aside>
      </div>

      {/* Razorpay Test Mode Interactive Sandbox Modal */}
      {testModalOpen && (
        <div
          className="animate-kiko-backdrop fixed inset-0 z-50 flex items-center justify-center bg-[#191622]/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Razorpay Test Mode Checkout"
          onClick={(e) => {
            if (e.target === e.currentTarget && !testProcessing) setTestModalOpen(false);
          }}
        >
          <div className="animate-kiko-modal w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl">
            {/* Header */}
            <div className="relative bg-gradient-to-br from-[#5B21B6] via-[#6D28D9] to-[#4C1D95] px-6 py-5 text-white">
              <button
                type="button"
                disabled={testProcessing}
                onClick={() => setTestModalOpen(false)}
                className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 disabled:opacity-50"
                aria-label="Close test payment window"
              >
                <X className="h-4 w-4" />
              </button>
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#D9F99D] font-display text-lg font-black text-[#191622] shadow-sm">
                  K
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-display text-base font-extrabold">Razorpay Checkout</span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FDE047] px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-[#191622]">
                      Test Mode
                    </span>
                  </div>
                  <p className="text-xs text-white/80">{cartStoreName || 'KIKO Express Store'}</p>
                </div>
              </div>
              <div className="mt-4 flex items-end justify-between rounded-2xl bg-white/10 px-4 py-3 backdrop-blur-xs">
                <div>
                  <p className="text-[11px] font-medium text-white/75">Amount payable</p>
                  <p className="font-mono text-2xl font-extrabold tabular-nums text-[#D9F99D]">
                    {formatMoney(grandTotal)}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-white/90">
                  <Lock className="h-3 w-3" /> Simulated
                </span>
              </div>
            </div>

            {/* Method Tabs */}
            <div className="grid grid-cols-4 border-b border-[#E8E5F2] bg-[#F8F7FC] px-2 pt-2">
              {([
                { id: 'UPI', label: 'UPI', icon: Smartphone },
                { id: 'CARD', label: 'Card', icon: CreditCard },
                { id: 'NETBANKING', label: 'Bank', icon: Building2 },
                { id: 'WALLET', label: 'Wallet', icon: Wallet },
              ] as const).map((tab) => {
                const TabIcon = tab.icon;
                const active = testMethodTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    disabled={testProcessing}
                    onClick={() => setTestMethodTab(tab.id)}
                    className={`flex flex-col items-center gap-1 rounded-t-xl border-b-2 px-2 py-2.5 text-[11px] font-bold transition-colors ${
                      active
                        ? 'border-[#5B21B6] bg-white text-[#5B21B6]'
                        : 'border-transparent text-[#777386] hover:text-[#191622]'
                    }`}
                  >
                    <TabIcon className="h-4 w-4" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Method Body */}
            <div className="p-5">
              {testMethodTab === 'UPI' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    {['GPay', 'PhonePe', 'Paytm', 'BHIM'].map((app) => (
                      <span
                        key={app}
                        className="rounded-lg border border-[#E8E5F2] bg-[#F8F7FC] px-3 py-1.5 text-xs font-bold text-[#191622]"
                      >
                        {app}
                      </span>
                    ))}
                  </div>
                  <div>
                    <label htmlFor="rzp-test-upi" className="mb-1 block text-xs font-semibold text-[#777386]">
                      Test UPI ID
                    </label>
                    <input
                      id="rzp-test-upi"
                      type="text"
                      value={testUpiId}
                      onChange={(e) => setTestUpiId(e.target.value)}
                      className="w-full rounded-xl border border-[#E8E5F2] px-3.5 py-2.5 font-mono text-sm text-[#191622] outline-none focus:border-[#5B21B6]"
                    />
                  </div>
                </div>
              )}

              {testMethodTab === 'CARD' && (
                <div className="space-y-3">
                  <div className="rounded-2xl border border-[#E8E5F2] bg-gradient-to-br from-[#F8F7FC] to-white p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#5B21B6]">Test Visa Card</span>
                      <CreditCard className="h-4 w-4 text-[#5B21B6]" />
                    </div>
                    <p className="mt-2 font-mono text-base font-extrabold tracking-widest text-[#191622]">
                      4111 •••• •••• 1111
                    </p>
                    <div className="mt-3 flex justify-between font-mono text-xs text-[#777386]">
                      <span>{user?.name || 'KIKO Tester'}</span>
                      <span>12/28 · CVV 123</span>
                    </div>
                  </div>
                </div>
              )}

              {testMethodTab === 'NETBANKING' && (
                <div className="grid grid-cols-2 gap-2">
                  {['HDFC Bank', 'ICICI Bank', 'SBI', 'Axis Bank', 'Indian Bank', 'Kotak Bank'].map((bank) => (
                    <button
                      key={bank}
                      type="button"
                      onClick={() => setTestBank(bank)}
                      className={`rounded-xl border px-3 py-2.5 text-left text-xs font-bold transition-colors ${
                        testBank === bank
                          ? 'border-[#5B21B6] bg-[#5B21B6]/[0.06] text-[#5B21B6]'
                          : 'border-[#E8E5F2] text-[#191622] hover:border-[#7C3AED]/40'
                      }`}
                    >
                      {bank}
                    </button>
                  ))}
                </div>
              )}

              {testMethodTab === 'WALLET' && (
                <div className="grid grid-cols-2 gap-2">
                  {['Paytm', 'Amazon Pay', 'PhonePe Wallet', 'Mobikwik'].map((wallet) => (
                    <button
                      key={wallet}
                      type="button"
                      onClick={() => setTestWallet(wallet)}
                      className={`rounded-xl border px-3 py-2.5 text-left text-xs font-bold transition-colors ${
                        testWallet === wallet
                          ? 'border-[#5B21B6] bg-[#5B21B6]/[0.06] text-[#5B21B6]'
                          : 'border-[#E8E5F2] text-[#191622] hover:border-[#7C3AED]/40'
                      }`}
                    >
                      {wallet}
                    </button>
                  ))}
                </div>
              )}

              <div className="mt-5 flex flex-col gap-2.5">
                <button
                  type="button"
                  disabled={testProcessing}
                  onClick={handleTestPaymentSuccess}
                  className="kiko-btn-glow flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#16A34A] to-[#15803D] py-3.5 text-sm font-bold text-white shadow-lg shadow-[#16A34A]/25 active:scale-[0.98] disabled:opacity-70"
                >
                  {testProcessing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Completing test payment…</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Pay Now · {formatMoney(grandTotal)} (Test Success)</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={testProcessing}
                  onClick={handleTestPaymentFailure}
                  className="w-full rounded-xl border border-[#E8E5F2] py-2.5 text-xs font-bold text-[#777386] hover:border-[#DC2626]/40 hover:bg-red-50 hover:text-[#DC2626] disabled:opacity-50"
                >
                  Simulate Failure
                </button>
              </div>

              <p className="mt-3 text-center text-[10px] leading-relaxed text-[#777386]">
                Razorpay Test Sandbox · No real money or bank account is charged.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
