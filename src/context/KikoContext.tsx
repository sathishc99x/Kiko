import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { apiRequest, setAuthToken } from '../lib/api.ts';
import type {
  Address,
  AppNotification,
  AppSurface,
  CartItem,
  Category,
  Coupon,
  CustomerProfile,
  DeliveryPartnerProfile,
  Order,
  PlatformSettings,
  Product,
  Review,
  StoreProfile,
  User,
  UserRole,
} from '../shared/types.ts';

interface ToastMessage {
  id: string;
  title: string;
  tone: 'neutral' | 'success' | 'error';
}

interface CartConflict {
  existingStoreName: string;
  newStoreName: string;
  pendingProduct: Product;
  variantLabel?: string;
}

interface KikoContextValue {
  surface: AppSurface;
  setSurface: (s: AppSurface) => void;
  user: User | null;
  customerProfile: CustomerProfile | null;
  partnerProfile: DeliveryPartnerProfile | null;
  myStores: StoreProfile[];
  authModalOpen: boolean;
  authPreferredRole: UserRole;
  openAuthModal: (role?: UserRole) => void;
  closeAuthModal: () => void;
  loginWithToken: (token: string, user: User) => Promise<void>;
  logout: () => void;
  refreshMe: () => Promise<void>;

  catalogLoading: boolean;
  categories: Category[];
  stores: StoreProfile[];
  products: Product[];
  coupons: Coupon[];
  reviews: Review[];
  settings: Partial<PlatformSettings>;
  refreshCatalog: () => Promise<void>;

  orders: Order[];
  refreshOrders: () => Promise<void>;
  upsertOrder: (order: Order) => void;

  addresses: Address[];
  selectedAddressId: string | null;
  setSelectedAddressId: (id: string) => void;
  refreshAddresses: () => Promise<void>;

  notifications: AppNotification[];
  unreadCount: number;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;

  cartStoreId: string | null;
  cartStoreName: string | null;
  cartItems: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  addToCart: (product: Product, variantLabel?: string, quantity?: number) => void;
  updateCartQty: (itemId: string, delta: number) => void;
  removeCartItem: (itemId: string) => void;
  clearCart: () => void;
  cartConflict: CartConflict | null;
  resolveCartConflict: (replace: boolean) => void;

  wishlistProductIds: string[];
  wishlistStoreIds: string[];
  toggleWishlist: (type: 'product' | 'store', id: string) => Promise<void>;

  socketConnected: boolean;
  toast: (title: string, tone?: ToastMessage['tone']) => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
}

const KikoContext = createContext<KikoContextValue | null>(null);

export function KikoProvider({ children }: { children: React.ReactNode }) {
  const [surface, setSurface] = useState<AppSurface>('customer');
  const [user, setUser] = useState<User | null>(null);
  const [customerProfile, setCustomerProfile] = useState<CustomerProfile | null>(null);
  const [partnerProfile, setPartnerProfile] = useState<DeliveryPartnerProfile | null>(null);
  const [myStores, setMyStores] = useState<StoreProfile[]>([]);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authPreferredRole, setAuthPreferredRole] = useState<UserRole>('CUSTOMER');

  const [catalogLoading, setCatalogLoading] = useState(true);
  const [categories, setCategories] = useState<Category[]>([]);
  const [stores, setStores] = useState<StoreProfile[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [settings, setSettings] = useState<Partial<PlatformSettings>>({});

  const [orders, setOrders] = useState<Order[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const [cartStoreId, setCartStoreId] = useState<string | null>(null);
  const [cartStoreName, setCartStoreName] = useState<string | null>(null);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [cartConflict, setCartConflict] = useState<CartConflict | null>(null);

  const [socketConnected, setSocketConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback((title: string, tone: ToastMessage['tone'] = 'neutral') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, title, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const refreshCatalog = useCallback(async () => {
    try {
      const data = await apiRequest<{
        categories: Category[];
        stores: StoreProfile[];
        products: Product[];
        coupons: Coupon[];
        reviews: Review[];
        settings: Partial<PlatformSettings>;
      }>('/api/catalog');
      setCategories(data.categories);
      setStores(data.stores);
      setProducts(data.products);
      setCoupons(data.coupons);
      setReviews(data.reviews);
      setSettings(data.settings);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to load catalog', 'error');
    } finally {
      setCatalogLoading(false);
    }
  }, [toast]);

  const refreshOrders = useCallback(async () => {
    if (!user) return;
    try {
      const data = await apiRequest<{ orders: Order[] }>('/api/orders');
      setOrders(data.orders);
    } catch {
      // Quietly ignore if role doesn't have orders yet
    }
  }, [user]);

  const refreshAddresses = useCallback(async () => {
    if (!user) return;
    try {
      const data = await apiRequest<{ addresses: Address[] }>('/api/addresses');
      setAddresses(data.addresses);
      if (data.addresses.length > 0 && !selectedAddressId) {
        const def = data.addresses.find((a) => a.isDefault) || data.addresses[0];
        setSelectedAddressId(def.id);
      }
    } catch {
      // noop
    }
  }, [user, selectedAddressId]);

  const refreshNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const data = await apiRequest<{ notifications: AppNotification[] }>('/api/notifications');
      setNotifications(data.notifications);
    } catch {
      // noop
    }
  }, [user]);

  const refreshMe = useCallback(async () => {
    try {
      const data = await apiRequest<{
        user: User;
        customerProfile?: CustomerProfile;
        partnerProfile?: DeliveryPartnerProfile;
        stores: StoreProfile[];
      }>('/api/auth/me');
      setUser(data.user);
      setCustomerProfile(data.customerProfile || null);
      setPartnerProfile(data.partnerProfile || null);
      setMyStores(data.stores || []);
    } catch {
      // noop
    }
  }, []);

  const upsertOrder = useCallback((updated: Order) => {
    setOrders((prev) => {
      const idx = prev.findIndex((o) => o.id === updated.id);
      if (idx === -1) return [updated, ...prev];
      const next = [...prev];
      next[idx] = updated;
      return next;
    });
  }, []);

  useEffect(() => {
    refreshCatalog();
  }, [refreshCatalog]);

  useEffect(() => {
    if (user) {
      refreshOrders();
      refreshAddresses();
      refreshNotifications();
    } else {
      setOrders([]);
      setAddresses([]);
      setNotifications([]);
    }
  }, [user, refreshOrders, refreshAddresses, refreshNotifications]);

  // Real-time Socket.IO connection
  useEffect(() => {
    const socket = io({ path: '/socket.io', transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    socket.on('connect', () => setSocketConnected(true));
    socket.on('disconnect', () => setSocketConnected(false));

    socket.on('order:created', (order: Order) => {
      setOrders((prev) => (prev.some((o) => o.id === order.id) ? prev : [order, ...prev]));
    });

    socket.on('order:updated', (order: Order) => {
      upsertOrder(order);
    });

    socket.on('delivery:location', (loc: { orderId: string; lat: number; lng: number; progress: number; etaMinutes: number; status?: Order['status'] }) => {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === loc.orderId
            ? {
                ...o,
                partnerLat: loc.lat,
                partnerLng: loc.lng,
                routeProgress: loc.progress,
                estimatedMinutes: loc.etaMinutes,
                status: loc.status || o.status,
              }
            : o,
        ),
      );
    });

    socket.on('store:updated', (store: StoreProfile) => {
      setStores((prev) => prev.map((s) => (s.id === store.id ? store : s)));
      setMyStores((prev) => prev.map((s) => (s.id === store.id ? store : s)));
    });

    socket.on('partner:status', (partner: DeliveryPartnerProfile) => {
      setPartnerProfile((prev) => (prev && prev.userId === partner.userId ? partner : prev));
    });

    socket.on('notification:new', (notif: AppNotification) => {
      setNotifications((prev) => [notif, ...prev.slice(0, 39)]);
    });

    socket.on('catalog:updated', () => {
      refreshCatalog();
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [upsertOrder, refreshCatalog]);

  const openAuthModal = useCallback((role: UserRole = 'CUSTOMER') => {
    setAuthPreferredRole(role);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => setAuthModalOpen(false), []);

  const loginWithToken = useCallback(async (token: string, nextUser: User) => {
    setAuthToken(token);
    setUser(nextUser);
    setAuthModalOpen(false);
    await Promise.resolve();
    try {
      const me = await apiRequest<{
        user: User;
        customerProfile?: CustomerProfile;
        partnerProfile?: DeliveryPartnerProfile;
        stores: StoreProfile[];
      }>('/api/auth/me');
      setCustomerProfile(me.customerProfile || null);
      setPartnerProfile(me.partnerProfile || null);
      setMyStores(me.stores || []);
    } catch {
      // noop
    }
    toast(`Signed in as ${nextUser.name}`, 'success');
  }, [toast]);

  const logout = useCallback(() => {
    setAuthToken(null);
    setUser(null);
    setCustomerProfile(null);
    setPartnerProfile(null);
    setMyStores([]);
    setOrders([]);
    setAddresses([]);
    setSelectedAddressId(null);
    setNotifications([]);
    toast('Signed out');
  }, [toast]);

  const pushCartItem = useCallback((product: Product, storeName: string, variantLabel?: string, quantity = 1) => {
    const variant = variantLabel ? product.variants?.find((v) => v.label === variantLabel) : undefined;
    const unitPrice = Number((product.price + (variant?.priceDelta ?? 0)).toFixed(2));
    const itemId = `${product.id}::${variantLabel || 'base'}`;
    setCartStoreId(product.storeId);
    setCartStoreName(storeName);
    setCartItems((prev) => {
      const existing = prev.find((i) => i.id === itemId);
      if (existing) {
        return prev.map((i) => (i.id === itemId ? { ...i, quantity: i.quantity + quantity } : i));
      }
      return [
        ...prev,
        {
          id: itemId,
          productId: product.id,
          productName: product.name,
          unitLabel: product.unitLabel,
          variantLabel,
          unitPrice,
          quantity,
          imageKey: product.imageKey,
        },
      ];
    });
    toast(`Added ${product.name} to bag`, 'success');
  }, [toast]);

  const addToCart = useCallback((product: Product, variantLabel?: string, quantity = 1) => {
    const store = stores.find((s) => s.id === product.storeId);
    const storeName = store?.name || 'KIKO Store';
    if (!product.inStock || product.stockQty <= 0) {
      toast('This item is currently out of stock', 'error');
      return;
    }
    if (cartStoreId && cartStoreId !== product.storeId && cartItems.length > 0) {
      setCartConflict({
        existingStoreName: cartStoreName || 'another store',
        newStoreName: storeName,
        pendingProduct: product,
        variantLabel,
      });
      return;
    }
    pushCartItem(product, storeName, variantLabel, quantity);
  }, [stores, cartStoreId, cartStoreName, cartItems.length, pushCartItem, toast]);

  const resolveCartConflict = useCallback((replace: boolean) => {
    if (replace && cartConflict) {
      const store = stores.find((s) => s.id === cartConflict.pendingProduct.storeId);
      setCartItems([]);
      setCartStoreId(null);
      setCartStoreName(null);
      pushCartItem(cartConflict.pendingProduct, store?.name || cartConflict.newStoreName, cartConflict.variantLabel, 1);
    }
    setCartConflict(null);
  }, [cartConflict, stores, pushCartItem]);

  const updateCartQty = useCallback((itemId: string, delta: number) => {
    setCartItems((prev) => {
      const next = prev
        .map((i) => (i.id === itemId ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0);
      if (next.length === 0) {
        setCartStoreId(null);
        setCartStoreName(null);
      }
      return next;
    });
  }, []);

  const removeCartItem = useCallback((itemId: string) => {
    setCartItems((prev) => {
      const next = prev.filter((i) => i.id !== itemId);
      if (next.length === 0) {
        setCartStoreId(null);
        setCartStoreName(null);
      }
      return next;
    });
  }, []);

  const clearCart = useCallback(() => {
    setCartItems([]);
    setCartStoreId(null);
    setCartStoreName(null);
  }, []);

  const toggleWishlist = useCallback(async (type: 'product' | 'store', id: string) => {
    if (!user) {
      openAuthModal('CUSTOMER');
      return;
    }
    try {
      const res = await apiRequest<{ wishlistProductIds: string[]; wishlistStoreIds: string[] }>('/api/wishlist/toggle', {
        method: 'POST',
        body: JSON.stringify({ type, id }),
      });
      setCustomerProfile((prev) =>
        prev
          ? { ...prev, wishlistProductIds: res.wishlistProductIds, wishlistStoreIds: res.wishlistStoreIds }
          : { userId: user.id, loyaltyPoints: 0, wishlistProductIds: res.wishlistProductIds, wishlistStoreIds: res.wishlistStoreIds },
      );
      toast('Saved list updated');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to update wishlist', 'error');
    }
  }, [user, openAuthModal, toast]);

  const markNotificationRead = useCallback(async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    try {
      await apiRequest(`/api/notifications/${id}/read`, { method: 'POST' });
    } catch {
      // noop
    }
  }, []);

  const cartCount = useMemo(() => cartItems.reduce((sum, i) => sum + i.quantity, 0), [cartItems]);
  const cartSubtotal = useMemo(
    () => Number(cartItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0).toFixed(2)),
    [cartItems],
  );
  const unreadCount = useMemo(() => notifications.filter((n) => !n.isRead).length, [notifications]);

  const value: KikoContextValue = {
    surface,
    setSurface,
    user,
    customerProfile,
    partnerProfile,
    myStores,
    authModalOpen,
    authPreferredRole,
    openAuthModal,
    closeAuthModal,
    loginWithToken,
    logout,
    refreshMe,
    catalogLoading,
    categories,
    stores,
    products,
    coupons,
    reviews,
    settings,
    refreshCatalog,
    orders,
    refreshOrders,
    upsertOrder,
    addresses,
    selectedAddressId,
    setSelectedAddressId,
    refreshAddresses,
    notifications,
    unreadCount,
    refreshNotifications,
    markNotificationRead,
    cartStoreId,
    cartStoreName,
    cartItems,
    cartCount,
    cartSubtotal,
    addToCart,
    updateCartQty,
    removeCartItem,
    clearCart,
    cartConflict,
    resolveCartConflict,
    wishlistProductIds: customerProfile?.wishlistProductIds || [],
    wishlistStoreIds: customerProfile?.wishlistStoreIds || [],
    toggleWishlist,
    socketConnected,
    toast,
    toasts,
    dismissToast,
  };

  return <KikoContext.Provider value={value}>{children}</KikoContext.Provider>;
}

export function useKiko() {
  const ctx = useContext(KikoContext);
  if (!ctx) throw new Error('useKiko must be used inside KikoProvider');
  return ctx;
}
