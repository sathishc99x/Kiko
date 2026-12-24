import { useEffect, useMemo, useState, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react';
import {
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  ArrowUpRight,
  Bell,
  Bike,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Eye,
  Flame,
  Grid,
  Heart,
  History,
  Home,
  LayoutGrid,
  LocateFixed,
  MapPin,
  Mic,
  Minus,
  Moon,
  Package,
  Plus,
  Receipt,
  RefreshCw,
  Scale,
  Search,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Star,
  Store,
  Sun,
  Sunrise,
  Sunset,
  Tag,
  TrendingUp,
  Truck,
  User as UserIcon,
  Users,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { useKiko } from '../../context/KikoContext.tsx';
import { CATEGORY_EXPERIENCES, VIRTUAL_CATEGORY_PRODUCT_MAP } from '../../lib/categoryMeta.ts';
import { useCustomerFeatures } from '../../lib/customerStore.ts';
import { KIKO_COPY, useKikoLang } from '../../lib/i18n.ts';
import { getCategoryIcon, KikoImage } from '../../lib/images.tsx';
import { flyToBag, useScrollReveal } from '../../lib/motion.ts';
import {
  formatMoney,
  ORDER_STATUS_META,
  type Order,
  type Product,
} from '../../shared/types.ts';
import { AiAssistantModal, PriceCompareModal, VisualSearchModal } from './AiAndDiscovery.tsx';
import { CategoryDetailPanels } from './CategoryDetailPanels.tsx';
import { CustomerHubDrawer, type SmartHubTab } from './CustomerHubDrawer.tsx';
import { CartDrawer, CheckoutView } from './CartDrawerAndCheckout.tsx';
import {
  NotificationsView,
  OrdersHistoryView,
  ParcelBookingView,
  ProfileAndSupportView,
  WishlistView,
} from './CustomerAccountViews.tsx';
import { LiveTrackingView } from './LiveTrackingView.tsx';
import {
  AboutPage,
  AllStoresPage,
  ContactPage,
  NotFoundPage,
  SeoBreadcrumbs,
} from './SeoPages.tsx';
import { SplashAndOnboarding } from './SplashAndOnboarding.tsx';
import {
  buildBreadcrumbSchema,
  buildOrganizationSchema,
  buildProductSchema,
  buildStoreSchema,
  buildWebPageSchema,
  buildWebSiteSchema,
  getCategoryRouteSlug,
  getCategorySeo,
  SEO_STATIC_PAGES,
  slugify,
  trackSeoEvent,
  useSeoHead,
  type SeoPageConfig,
} from '../../lib/seo.ts';

type CustomerRoute =
  | { view: 'home' }
  | { view: 'categories' }
  | { view: 'category'; categoryId: string }
  | { view: 'stores' }
  | { view: 'store'; storeId: string }
  | { view: 'product'; productId: string }
  | { view: 'search' }
  | { view: 'checkout' }
  | { view: 'tracking'; orderId: string }
  | { view: 'orders' }
  | { view: 'wishlist' }
  | { view: 'notifications' }
  | { view: 'profile' }
  | { view: 'parcel' }
  | { view: 'about' }
  | { view: 'contact' }
  | { view: 'notFound' };

const SEARCH_SUGGESTIONS = [
  'Search "organic avocados"',
  'Search "wood-fired pizza"',
  'Search "vitamin D3 drops"',
  'Search "wireless earbuds"',
  'Search "hydrating serum"',
  'Search "fresh berries"',
  'Search "express parcel"',
];

interface HeroSlide {
  id: string;
  eyebrow: string;
  title: string;
  highlight: string;
  body: string;
  cta: string;
  imageKey: Product['imageKey'];
  accentClass: string;
  target: 'category' | 'search' | 'parcel';
  categorySlug?: string;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    id: 'groceries-flash',
    eyebrow: 'CHENNAI QUICK COMMERCE · UP TO 30% OFF',
    title: 'Everything You Need.',
    highlight: 'Delivered with KIKO.',
    body: 'Order food, groceries, fruits, pharmacy essentials and everyday products from participating local stores in Chennai.',
    cta: 'Shop groceries',
    imageKey: 'produce',
    accentClass: 'bg-[#D9F99D] text-[#191622]',
    target: 'category',
    categorySlug: 'produce',
  },
  {
    id: 'tech-beauty-edit',
    eyebrow: 'CURATED ESSENTIALS',
    title: 'Beauty, audio & fashion',
    highlight: 'in one quick bag.',
    body: 'Upgrade your desk, skincare shelf, or weekend rotation with verified local studios and instant checkout.',
    cta: 'Explore offers',
    imageKey: 'beauty',
    accentClass: 'bg-[#FDE047] text-[#191622]',
    target: 'search',
  },
  {
    id: 'express-parcel',
    eyebrow: 'KIKO EXPRESS COURIER',
    title: 'Send keys, files & gifts',
    highlight: 'across town now.',
    body: 'Book a verified rider with live route tracking and mandatory 4-digit OTP verification at drop-off.',
    cta: 'Book pickup',
    imageKey: 'parcel',
    accentClass: 'bg-[#D9F99D] text-[#191622]',
    target: 'parcel',
  },
];

function discountPercent(p: Product) {
  if (!p.mrp || p.mrp <= p.price) return 0;
  return Math.round(((p.mrp - p.price) / p.mrp) * 100);
}

export function CustomerApp({
  cartOpen,
  setCartOpen,
}: {
  cartOpen: boolean;
  setCartOpen: (v: boolean) => void;
}) {
  const {
    user,
    openAuthModal,
    categories,
    stores,
    products,
    reviews,
    orders,
    coupons,
    addresses,
    selectedAddressId,
    setSelectedAddressId,
    unreadCount,
    cartItems,
    cartCount,
    cartSubtotal,
    cartStoreName,
    addToCart,
    updateCartQty,
    wishlistProductIds,
    wishlistStoreIds,
    toggleWishlist,
    catalogLoading,
    settings,
    toast,
  } = useKiko();
  const [lang, setLang] = useKikoLang();
  const t = KIKO_COPY[lang];
  const { refills, addRefill, alerts, setPriceAlert, groupCart, addItemToGroupCart } = useCustomerFeatures();
  const [aiOpen, setAiOpen] = useState(false);
  const [visualSearchOpen, setVisualSearchOpen] = useState(false);
  const [compareProduct, setCompareProduct] = useState<Product | null>(null);
  const [hubOpen, setHubOpen] = useState(false);
  const [hubTab, setHubTab] = useState<SmartHubTab>('basket');
  const [scrollPct, setScrollPct] = useState(0);
  const [headerScrolled, setHeaderScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      setScrollPct(max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0);
      setHeaderScrolled(window.scrollY > 10);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const [route, setRouteState] = useState<CustomerRoute>({ view: 'home' });
  const [urlSynced, setUrlSynced] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [addressOpen, setAddressOpen] = useState(false);
  const [searchCategory, setSearchCategory] = useState<string>('ALL');
  const [vegOnly, setVegOnly] = useState(false);
  const [maxPrice, setMaxPrice] = useState<number>(25000);
  const [sortBy, setSortBy] = useState<'popular' | 'priceLow' | 'priceHigh' | 'discount'>('popular');
  const [selectedVariant, setSelectedVariant] = useState<string | undefined>(undefined);
  const [detailQty, setDetailQty] = useState(1);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [heroIndex, setHeroIndex] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const [heroTilt, setHeroTilt] = useState({ x: 0, y: 0 });
  const [copiedCoupon, setCopiedCoupon] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [quickViewVariant, setQuickViewVariant] = useState<string | undefined>(undefined);
  const [quickViewQty, setQuickViewQty] = useState(1);
  const [flashTime, setFlashTime] = useState(() => {
    const now = new Date();
    const end = new Date(now);
    end.setHours(23, 59, 59, 999);
    const diff = Math.max(0, Math.floor((end.getTime() - now.getTime()) / 1000));
    return {
      h: Math.floor(diff / 3600),
      m: Math.floor((diff % 3600) / 60),
      s: diff % 60,
    };
  });
  const [placeholderIndex, setPlaceholderIndex] = useState(0);
  const [recentSearches, setRecentSearches] = useState<string[]>([
    'Sourdough',
    'Avocados',
    'Vitamin D3',
    'Earbuds',
  ]);
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>([]);
  const [quickArea, setQuickArea] = useState<{ label: string; city: string; eta: string } | null>(() => {
    try {
      const raw = localStorage.getItem('kiko_quick_area');
      return raw ? (JSON.parse(raw) as { label: string; city: string; eta: string }) : null;
    } catch {
      return null;
    }
  });
  const [gpsLocating, setGpsLocating] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 520);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const selectQuickArea = (area: { label: string; city: string; eta: string }) => {
    setQuickArea(area);
    try {
      localStorage.setItem('kiko_quick_area', JSON.stringify(area));
    } catch {
      // ignore storage errors
    }
    setAddressOpen(false);
    toast(`Delivering to ${area.label} (${area.eta})`, 'success');
  };

  const handleUseGpsLocation = () => {
    if (!navigator.geolocation) {
      toast('GPS location is not supported on this device.', 'error');
      return;
    }
    setGpsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const area = {
          label: 'Current GPS',
          city: `${pos.coords.latitude.toFixed(3)}, ${pos.coords.longitude.toFixed(3)}`,
          eta: '12–18 min',
        };
        setGpsLocating(false);
        selectQuickArea(area);
      },
      () => {
        setGpsLocating(false);
        toast('Allow location access or pick a Chennai area below.', 'neutral');
      },
      { timeout: 8000 },
    );
  };

  useEffect(() => {
    const id = window.setInterval(() => {
      setPlaceholderIndex((i) => (i + 1) % SEARCH_SUGGESTIONS.length);
    }, 2800);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      const now = new Date();
      const end = new Date(now);
      end.setHours(23, 59, 59, 999);
      const diff = Math.max(0, Math.floor((end.getTime() - now.getTime()) / 1000));
      setFlashTime({
        h: Math.floor(diff / 3600),
        m: Math.floor((diff % 3600) / 60),
        s: diff % 60,
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const startVoiceSearch = () => {
    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
      };
    };
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) {
      toast(t.voiceUnsupported, 'error');
      return;
    }
    try {
      const rec = new SR();
      rec.lang = lang === 'ta' ? 'ta-IN' : 'en-IN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      setIsListening(true);
      rec.onresult = (ev) => {
        const spoken = ev.results?.[0]?.[0]?.transcript?.trim();
        if (spoken) {
          setSearchQuery(spoken);
          recordSearch(spoken);
          setSearchFocused(false);
          setRoute({ view: 'search' });
          toast(`Searching “${spoken}”`, 'success');
        }
      };
      rec.onerror = () => {
        setIsListening(false);
        toast('Could not capture voice. Try again.', 'error');
      };
      rec.onend = () => setIsListening(false);
      rec.start();
    } catch {
      setIsListening(false);
    }
  };

  const timeGreeting = useMemo(() => {
    const hr = new Date().getHours();
    if (hr >= 5 && hr < 12) return { icon: Sunrise, title: t.morningTitle, sub: t.morningSub, tone: 'from-[#FEF3C7] via-[#FFFBEB] to-white border-[#FDE68A]/70 text-[#92400E]' };
    if (hr >= 12 && hr < 17) return { icon: Sun, title: t.afternoonTitle, sub: t.afternoonSub, tone: 'from-[#EDE9FE] via-[#F5F3FF] to-white border-[#DDD6FE] text-[#5B21B6]' };
    if (hr >= 17 && hr < 21) return { icon: Sunset, title: t.eveningTitle, sub: t.eveningSub, tone: 'from-[#FCE7F3]/70 via-[#F5F3FF] to-white border-[#E9D5FF] text-[#6B21A8]' };
    return { icon: Moon, title: t.nightTitle, sub: t.nightSub, tone: 'from-[#3B0764] via-[#5B21B6] to-[#4C1D95] border-[#5B21B6] text-white' };
  }, [t]);

  const flashDeals = useMemo(() => {
    return products
      .filter((p) => p.inStock && p.mrp > p.price)
      .sort((a, b) => (b.mrp - b.price) / b.mrp - (a.mrp - a.price) / a.mrp)
      .slice(0, 4);
  }, [products]);

  const openQuickView = (p: Product) => {
    setQuickViewProduct(p);
    setQuickViewVariant(p.variants?.[0]?.label);
    setQuickViewQty(1);
  };

  useEffect(() => {
    if (heroPaused || route.view !== 'home') return;
    const id = window.setInterval(() => {
      setHeroIndex((i) => (i + 1) % HERO_SLIDES.length);
    }, 5200);
    return () => window.clearInterval(id);
  }, [heroPaused, route.view]);

  const routeToPath = (next: CustomerRoute): string => {
    switch (next.view) {
      case 'home':
        return '/';
      case 'categories':
        return '/categories';
      case 'category': {
        const cat = categories.find((c) => c.id === next.categoryId);
        return cat ? getCategoryRouteSlug(cat) : '/categories';
      }
      case 'stores':
        return '/stores';
      case 'store': {
        const st = stores.find((s) => s.id === next.storeId);
        return st ? `/stores/${slugify(st.slug || st.name)}` : '/stores';
      }
      case 'product': {
        const pr = products.find((p) => p.id === next.productId);
        return pr ? `/products/${slugify(pr.name)}` : '/';
      }
      case 'search':
        return '/search';
      case 'parcel':
        return '/parcel';
      case 'about':
        return '/about';
      case 'contact':
        return '/contact';
      case 'checkout':
        return '/checkout';
      case 'tracking':
        return `/orders/${next.orderId}`;
      case 'orders':
        return '/orders';
      case 'wishlist':
        return '/wishlist';
      case 'notifications':
        return '/notifications';
      case 'profile':
        return '/account';
      case 'notFound':
        return '/404';
    }
  };

  const setRoute = (next: CustomerRoute, pathOverride?: string) => {
    setRouteState(next);
    if (typeof window !== 'undefined') {
      const targetPath = pathOverride || routeToPath(next);
      if (next.view !== 'notFound' && window.location.pathname !== targetPath) {
        window.history.pushState({}, '', targetPath);
      }
    }
  };

  const resolvePathname = (rawPathname: string): CustomerRoute => {
    const clean = rawPathname.length > 1 ? rawPathname.replace(/\/+$/, '') : rawPathname;
    const lower = clean.toLowerCase();

    if (lower === '/' || lower === '/home') return { view: 'home' };
    if (lower === '/categories') return { view: 'categories' };
    if (lower === '/stores' || lower === '/shop') return { view: 'stores' };
    if (lower === '/about') return { view: 'about' };
    if (lower === '/contact') return { view: 'contact' };
    if (lower === '/search') return { view: 'search' };
    if (lower === '/parcel') return { view: 'parcel' };
    if (lower === '/checkout') return { view: 'checkout' };
    if (lower === '/orders') return { view: 'orders' };
    if (lower === '/wishlist') return { view: 'wishlist' };
    if (lower === '/notifications') return { view: 'notifications' };
    if (lower === '/account' || lower === '/profile') return { view: 'profile' };

    const shortCategoryMap: Record<string, string> = {
      '/food': 'food',
      '/groceries': 'grocery',
      '/grocery': 'grocery',
      '/pharmacy': 'pharmacy',
      '/electronics': 'electronics',
      '/local-shopping': 'shopping',
      '/local': 'shopping',
    };
    if (shortCategoryMap[lower]) {
      const cat = categories.find((c) => c.slug === shortCategoryMap[lower]);
      return cat ? { view: 'category', categoryId: cat.id } : { view: 'categories' };
    }

    if (lower.startsWith('/categories/')) {
      const slug = decodeURIComponent(lower.slice('/categories/'.length));
      const cat = categories.find(
        (c) =>
          slugify(c.slug) === slug ||
          slugify(c.name) === slug ||
          ((slug === 'fruits-and-veg' || slug === 'fruits-veg') && c.slug === 'produce'),
      );
      return cat ? { view: 'category', categoryId: cat.id } : { view: 'notFound' };
    }

    if (lower.startsWith('/stores/')) {
      const slug = decodeURIComponent(lower.slice('/stores/'.length));
      const st = stores.find(
        (s) => slugify(s.slug || s.name) === slug || slugify(s.name) === slug || s.id === slug,
      );
      return st ? { view: 'store', storeId: st.id } : { view: 'notFound' };
    }

    if (lower.startsWith('/products/')) {
      const slug = decodeURIComponent(lower.slice('/products/'.length));
      const pr = products.find((p) => slugify(p.name) === slug || p.id === slug);
      return pr ? { view: 'product', productId: pr.id } : { view: 'notFound' };
    }

    if (lower.startsWith('/orders/')) {
      const orderId = decodeURIComponent(clean.slice('/orders/'.length));
      return { view: 'tracking', orderId };
    }

    return { view: 'notFound' };
  };

  // Initial URL sync once catalog is loaded (prevents flashing 404 on deep links)
  useEffect(() => {
    if (catalogLoading || urlSynced) return;
    const params = new URLSearchParams(window.location.search);
    const q = params.get('q');
    if (q && window.location.pathname === '/') {
      setSearchQuery(q);
      setRouteState({ view: 'search' });
    } else {
      setRouteState(resolvePathname(window.location.pathname));
    }
    setUrlSynced(true);
  }, [catalogLoading, urlSynced, categories, stores, products]);

  // Browser Back/Forward + Footer SPA navigation events
  useEffect(() => {
    const onPopState = () => {
      setRouteState(resolvePathname(window.location.pathname));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    const onCustomNav = (ev: Event) => {
      const detail = (ev as CustomEvent<{ path?: string }>).detail;
      if (!detail?.path) return;
      const targetPath = detail.path;
      if (window.location.pathname !== targetPath) {
        window.history.pushState({}, '', targetPath);
      }
      setRouteState(resolvePathname(targetPath));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('popstate', onPopState);
    window.addEventListener('kiko:navigate', onCustomNav);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('kiko:navigate', onCustomNav);
    };
  }, [categories, stores, products]);

  const activeAddress = addresses.find((a) => a.id === selectedAddressId) || addresses[0];
  const liveOrder = orders.find((o) =>
    ['PLACED', 'STORE_ACCEPTED', 'PREPARING', 'READY_FOR_PICKUP', 'PARTNER_ASSIGNED', 'PICKED_UP', 'OUT_FOR_DELIVERY'].includes(o.status),
  );

  const etaRange = useMemo(() => {
    const openStores = stores.filter((s) => s.isOpen && s.slug !== 'kiko-express-hub');
    if (openStores.length === 0) return '10–20 minutes';
    const min = Math.min(...openStores.map((s) => s.deliveryTimeMin));
    const max = Math.min(35, min + 10);
    return `${min}–${max} minutes`;
  }, [stores]);

  const maxCatalogPrice = useMemo(() => {
    if (products.length === 0) return 5000;
    return Math.ceil(Math.max(...products.map((p) => p.price)) / 500) * 500;
  }, [products]);

  const getCartEntry = (product: Product) => {
    const defaultVariant = product.variants?.[0]?.label;
    const itemId = `${product.id}::${defaultVariant || 'base'}`;
    return cartItems.find((ci) => ci.id === itemId);
  };

  const recordSearch = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setRecentSearches((prev) => [clean, ...prev.filter((t) => t.toLowerCase() !== clean.toLowerCase())].slice(0, 6));
  };

  const autocompleteMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter((p) => {
        const store = stores.find((s) => s.id === p.storeId);
        return (
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          store?.name.toLowerCase().includes(q)
        );
      })
      .slice(0, 6);
  }, [products, stores, searchQuery]);

  // Quick-commerce product shelves
  const storeReviewCount = (storeId: string) =>
    stores.find((s) => s.id === storeId)?.reviewCount ?? 0;

  const trendingProducts = useMemo(
    () => [...products].sort((a, b) => storeReviewCount(b.storeId) - storeReviewCount(a.storeId) || b.rating - a.rating).slice(0, 8),
    [products, stores],
  );
  const bestSellerProducts = useMemo(
    () => [...products].sort((a, b) => b.rating - a.rating || storeReviewCount(b.storeId) - storeReviewCount(a.storeId)).slice(0, 8),
    [products, stores],
  );
  const todaysOffers = useMemo(
    () =>
      [...products]
        .filter((p) => discountPercent(p) > 0)
        .sort((a, b) => discountPercent(b) - discountPercent(a))
        .slice(0, 8),
    [products],
  );
  const recommendedProducts = useMemo(() => {
    const favCategories = new Set(
      products.filter((p) => wishlistProductIds.includes(p.id)).map((p) => p.categoryId),
    );
    const prioritized = [...products].sort((a, b) => {
      const aFav = favCategories.has(a.categoryId) ? 1 : 0;
      const bFav = favCategories.has(b.categoryId) ? 1 : 0;
      if (aFav !== bFav) return bFav - aFav;
      return b.price - a.price;
    });
    return prioritized.slice(0, 4);
  }, [products, wishlistProductIds]);

  const recentlyViewedProducts = useMemo(
    () =>
      recentlyViewedIds
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p))
        .slice(0, 4),
    [products, recentlyViewedIds],
  );

  const buyAgainProducts = useMemo(() => {
    const seen = new Set<string>();
    const out: Product[] = [];
    for (const order of orders) {
      for (const item of order.items) {
        if (!seen.has(item.productId)) {
          const p = products.find((prod) => prod.id === item.productId && prod.inStock);
          if (p) {
            seen.add(p.id);
            out.push(p);
          }
        }
        if (out.length >= 4) return out;
      }
    }
    return out;
  }, [orders, products]);

  const popularNearYou = useMemo(() => {
    const fastStoreIds = new Set(
      [...stores]
        .filter((s) => s.slug !== 'kiko-express-hub')
        .sort((a, b) => a.deliveryTimeMin - b.deliveryTimeMin)
        .slice(0, 4)
        .map((s) => s.id),
    );
    return products.filter((p) => fastStoreIds.has(p.storeId)).slice(0, 8);
  }, [products, stores]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = products.filter((p) => {
      if (searchCategory !== 'ALL' && p.categoryId !== searchCategory) return false;
      if (vegOnly && !p.isVeg) return false;
      if (p.price > maxPrice) return false;
      if (!q) return true;
      const store = stores.find((s) => s.id === p.storeId);
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        store?.name.toLowerCase().includes(q)
      );
    });
    if (sortBy === 'priceLow') list = [...list].sort((a, b) => a.price - b.price);
    if (sortBy === 'priceHigh') list = [...list].sort((a, b) => b.price - a.price);
    if (sortBy === 'discount') list = [...list].sort((a, b) => discountPercent(b) - discountPercent(a));
    if (sortBy === 'popular') list = [...list].sort((a, b) => b.rating - a.rating || storeReviewCount(b.storeId) - storeReviewCount(a.storeId));
    return list;
  }, [products, stores, searchQuery, searchCategory, vegOnly, maxPrice, sortBy]);

  const openProduct = (p: Product) => {
    setSearchFocused(false);
    setSelectedVariant(p.variants?.[0]?.label);
    setDetailQty(1);
    setGalleryIndex(0);
    setRecentlyViewedIds((prev) => [p.id, ...prev.filter((id) => id !== p.id)].slice(0, 8));
    setRoute({ view: 'product', productId: p.id }, `/products/${slugify(p.name)}`);
    trackSeoEvent('view_item', {
      items: [{ item_id: p.id, item_name: p.name, price: p.price }],
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openCategory = (categoryId: string, slug?: string) => {
    if (slug === 'parcel') {
      setRoute({ view: 'parcel' }, '/parcel');
    } else {
      const cat = categories.find((c) => c.id === categoryId);
      setRoute({ view: 'category', categoryId }, cat ? getCategoryRouteSlug(cat) : '/categories');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleHeroCta = (slide: HeroSlide) => {
    if (slide.target === 'parcel') {
      setRoute({ view: 'parcel' });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (slide.target === 'category' && slide.categorySlug) {
      const cat = categories.find((c) => c.slug === slide.categorySlug);
      if (cat) {
        openCategory(cat.id, cat.slug);
        return;
      }
    }
    setSortBy('discount');
    setSearchCategory('ALL');
    setRoute({ view: 'search' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const trackedOrder: Order | undefined =
    route.view === 'tracking' ? orders.find((o) => o.id === route.orderId) : undefined;
  const currentStore =
    route.view === 'store' ? stores.find((s) => s.id === route.storeId) : undefined;
  const currentProduct =
    route.view === 'product' ? products.find((p) => p.id === route.productId) : undefined;
  const currentCategory =
    route.view === 'category' ? categories.find((c) => c.id === route.categoryId) : undefined;

  const activeCoupon = coupons[0];
  const heroSlide = HERO_SLIDES[heroIndex];

  const seoConfig = useMemo<SeoPageConfig>(() => {
    if (route.view === 'home') {
      return {
        ...SEO_STATIC_PAGES.home,
        jsonLd: [
          buildOrganizationSchema(),
          buildWebSiteSchema(),
          buildWebPageSchema(SEO_STATIC_PAGES.home),
        ],
      };
    }
    if (route.view === 'categories') {
      const cfg = {
        title: 'All Delivery Categories in Chennai | KIKO',
        description:
          'Browse food, groceries, fresh produce, pharmacy, electronics, beauty, fashion, local shops, and parcel delivery categories on KIKO Chennai.',
        path: '/categories',
        ogType: 'website' as const,
      };
      return {
        ...cfg,
        jsonLd: [
          buildWebPageSchema(cfg),
          buildBreadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Categories', path: '/categories' },
          ]),
        ],
      };
    }
    if (route.view === 'category' && currentCategory) {
      const cfg = getCategorySeo(currentCategory);
      return {
        ...cfg,
        jsonLd: [
          buildWebPageSchema(cfg),
          buildBreadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Categories', path: '/categories' },
            { name: currentCategory.name, path: cfg.path },
          ]),
        ],
      };
    }
    if (route.view === 'stores') {
      return {
        ...SEO_STATIC_PAGES.stores,
        jsonLd: [
          buildWebPageSchema(SEO_STATIC_PAGES.stores),
          buildBreadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Stores', path: '/stores' },
          ]),
        ],
      };
    }
    if (route.view === 'store' && currentStore) {
      const path = `/stores/${slugify(currentStore.slug || currentStore.name)}`;
      const cfg = {
        title: `${currentStore.name} – Order Online in Chennai | KIKO`,
        description: `${currentStore.description} Browse ${currentStore.name} products for local delivery through KIKO.`,
        path,
        ogType: 'website' as const,
      };
      return {
        ...cfg,
        jsonLd: [
          buildStoreSchema(currentStore),
          buildBreadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Stores', path: '/stores' },
            { name: currentStore.name, path },
          ]),
        ],
      };
    }
    if (route.view === 'product' && currentProduct) {
      const st = stores.find((s) => s.id === currentProduct.storeId);
      const path = `/products/${slugify(currentProduct.name)}`;
      const cfg = {
        title: `${currentProduct.name} | Order Online on KIKO Chennai`,
        description: `${currentProduct.description} Available from ${st?.name || 'participating local stores'} on KIKO.`,
        path,
        ogType: 'product' as const,
      };
      return {
        ...cfg,
        jsonLd: [
          buildProductSchema(currentProduct, st),
          buildBreadcrumbSchema([
            { name: 'Home', path: '/' },
            ...(st
              ? [{ name: st.name, path: `/stores/${slugify(st.slug || st.name)}` }]
              : [{ name: 'Stores', path: '/stores' }]),
            { name: currentProduct.name, path },
          ]),
        ],
      };
    }
    if (route.view === 'about') {
      return {
        ...SEO_STATIC_PAGES.about,
        jsonLd: [
          buildWebPageSchema(SEO_STATIC_PAGES.about),
          buildBreadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'About KIKO', path: '/about' },
          ]),
        ],
      };
    }
    if (route.view === 'contact') {
      return {
        ...SEO_STATIC_PAGES.contact,
        jsonLd: [
          buildWebPageSchema(SEO_STATIC_PAGES.contact),
          buildBreadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Contact KIKO', path: '/contact' },
          ]),
        ],
      };
    }
    if (route.view === 'parcel') {
      return {
        title: 'Express Parcel & Document Delivery in Chennai | KIKO',
        description:
          'Book local parcel, document, and package delivery across Chennai with OTP-verified rider handoff on KIKO.',
        path: '/parcel',
        ogType: 'website',
      };
    }
    if (route.view === 'search') {
      return {
        title: 'Search Products & Local Stores in Chennai | KIKO',
        description:
          'Search food, groceries, pharmacy items, electronics, and local shops delivering in Chennai on KIKO.',
        path: '/search',
        noindex: true,
      };
    }
    if (route.view === 'notFound') {
      return SEO_STATIC_PAGES.notFound;
    }
    // Private/account/checkout/tracking routes
    return {
      title: 'KIKO Account & Order Management',
      description: 'Manage your KIKO orders, checkout, saved items, and delivery preferences.',
      path: routeToPath(route),
      noindex: true,
    };
  }, [route, currentCategory, currentStore, currentProduct, stores]);

  useSeoHead(seoConfig);

  const similarProducts = useMemo(() => {
    if (!currentProduct) return [];
    return products
      .filter((p) => p.id !== currentProduct.id && (p.categoryId === currentProduct.categoryId || p.storeId === currentProduct.storeId))
      .slice(0, 4);
  }, [products, currentProduct]);

  const productGalleryFrames = useMemo(() => {
    if (!currentProduct) return [];
    const store = stores.find((s) => s.id === currentProduct.storeId);
    const frames = [
      { label: 'Product', imageKey: currentProduct.imageKey, productName: currentProduct.name, transform: '' },
      { label: 'Close-up', imageKey: currentProduct.imageKey, productName: currentProduct.name, transform: 'scale-125 object-center' },
      { label: store?.name || 'Store', imageKey: store?.imageKey || currentProduct.imageKey, productName: store?.name, transform: 'object-center' },
    ];
    return frames;
  }, [currentProduct, stores]);

  const renderShelf = (
    title: string,
    subtitle: string,
    items: Product[],
    onSeeAll?: () => void,
    badgeMode?: 'auto' | 'offer' | 'bestseller',
    Icon?: typeof TrendingUp,
  ) => {
    if (items.length === 0) return null;
    return (
      <RevealSection className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div className="flex items-center gap-3">
            {Icon && (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#5B21B6]/10 text-[#5B21B6]">
                <Icon className="h-5 w-5" />
              </span>
            )}
            <div>
              <h2 className="font-display text-xl font-extrabold tracking-[-0.025em] text-[#191622] sm:text-2xl">
                {title}
              </h2>
              <p className="text-xs text-[#777386] sm:text-sm">{subtitle}</p>
            </div>
          </div>
          {onSeeAll && (
            <button
              type="button"
              onClick={onSeeAll}
              className="flex shrink-0 items-center gap-1 text-xs font-bold text-[#5B21B6] transition-colors hover:text-[#7C3AED] whitespace-nowrap"
            >
              See all <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="no-scrollbar flex gap-4 overflow-x-auto pb-2 sm:grid sm:grid-cols-2 sm:overflow-visible lg:grid-cols-4">
          {items.map((p, idx) => {
            const st = stores.find((s) => s.id === p.storeId);
            const entry = getCartEntry(p);
            const pct = discountPercent(p);
            const cornerLabel =
              badgeMode === 'offer' && pct > 0
                ? `${pct}% OFF`
                : badgeMode === 'bestseller'
                  ? 'Bestseller'
                  : idx === 0 && pct >= 15
                    ? `${pct}% OFF`
                    : p.rating >= 4.9
                      ? 'Bestseller'
                      : idx % 5 === 3
                        ? 'New'
                        : undefined;
            return (
              <div
                key={p.id}
                className={`w-[228px] shrink-0 sm:w-auto animate-kiko-stagger stagger-${Math.min(8, (idx % 4) + 1)}`}
              >
                <QuickCommerceCard
                  product={p}
                  storeName={st?.name || ''}
                  etaMin={st?.deliveryTimeMin || 15}
                  saved={wishlistProductIds.includes(p.id)}
                  quantity={entry?.quantity || 0}
                  cornerLabel={cornerLabel}
                  onToggleSave={() => toggleWishlist('product', p.id)}
                  onOpen={() => openProduct(p)}
                  onQuickView={() => openQuickView(p)}
                  onAdd={(e) => {
                    flyToBag(e.currentTarget);
                    addToCart(p, p.variants?.[0]?.label, 1);
                  }}
                  onDecrement={() => entry && updateCartQty(entry.id, -1)}
                  onIncrement={() => entry && updateCartQty(entry.id, 1)}
                />
              </div>
            );
          })}
        </div>
      </RevealSection>
    );
  };

  return (
    <div className={cartCount > 0 ? 'pb-36 md:pb-28' : 'pb-24 md:pb-16'}>
      {showOnboarding && <SplashAndOnboarding onFinish={() => setShowOnboarding(false)} />}

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        onProceedCheckout={() => {
          setRoute({ view: 'checkout' });
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {/* Unified Two-Tier Flagship Quick-Commerce Sticky Header */}
      <header
        className={`sticky top-0 z-40 bg-white/96 backdrop-blur-xl transition-shadow duration-300 ${
          headerScrolled ? 'shadow-[0_10px_30px_-18px_rgba(91,33,182,0.28)]' : ''
        }`}
      >
        {/* Top gradient scroll progress bar */}
        <div
          className="pointer-events-none absolute left-0 top-0 h-[2.5px] w-full origin-left bg-gradient-to-r from-[#5B21B6] via-[#7C3AED] to-[#D9F99D] transition-transform duration-100 ease-out"
          style={{ transform: `scaleX(${scrollPct})` }}
          aria-hidden="true"
        />

        {/* Row 1: Brand + Delivery ETA / Select Location + Wide Search + Icon-over-Label Actions */}
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 py-2.5 lg:flex-nowrap lg:gap-6 lg:py-3">
            {/* Brand Wordmark */}
            <button
              type="button"
              onClick={() => {
                setRoute({ view: 'home' }, '/');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="group flex shrink-0 items-center gap-2 whitespace-nowrap transition-opacity hover:opacity-95"
              aria-label="KIKO Home"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#5B21B6] to-[#7C3AED] text-[#D9F99D] shadow-md shadow-[#5B21B6]/25 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6">
                <Zap className="h-4 w-4 fill-current" />
              </span>
              <span className="font-display text-[22px] font-extrabold tracking-[-0.045em] text-[#6D28D9]">
                kiko
              </span>
            </button>

            {/* Delivery in minutes + Select Location dropdown */}
            <div className="relative min-w-0 shrink-0">
              <button
                type="button"
                onClick={() => setAddressOpen((o) => !o)}
                className="flex flex-col items-start text-left transition-opacity hover:opacity-85"
              >
                <div className="flex items-center gap-1.5 leading-none">
                  <Zap className="h-3.5 w-3.5 fill-[#191622] text-[#191622]" />
                  <span className="font-display text-[13px] font-extrabold tracking-[-0.02em] text-[#191622]">
                    {lang === 'ta' ? `${etaRange}-ல் டெலிவரி` : `Delivery in ${etaRange}`}
                  </span>
                  <span className="relative ml-0.5 flex h-2 w-2 shrink-0" aria-hidden="true">
                    <span className="animate-kiko-pulse-ring absolute inline-flex h-full w-full rounded-full bg-[#16A34A]" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-[#16A34A]" />
                  </span>
                </div>
                <span className="mt-1 flex max-w-[165px] items-center gap-0.5 truncate text-[12px] font-medium text-[#777386] sm:max-w-[205px]">
                  <span className="truncate">
                    {activeAddress
                      ? `${activeAddress.label} · ${activeAddress.city}`
                      : quickArea
                        ? `${quickArea.label} · ${quickArea.city}`
                        : lang === 'ta'
                          ? 'இடத்தைத் தேர்க'
                          : 'Select Location'}
                  </span>
                  <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${addressOpen ? 'rotate-180 text-[#5B21B6]' : ''}`} />
                </span>
              </button>

              {addressOpen && (
                <div className="animate-kiko-modal absolute left-0 top-12 z-50 w-80 rounded-2xl border border-[#E8E5F2] bg-white p-3.5 shadow-2xl">
                  <div className="flex items-center justify-between px-1 pb-2.5">
                    <span className="font-display text-xs font-extrabold text-[#191622]">Select delivery location</span>
                    <button type="button" onClick={() => setAddressOpen(false)} className="text-[#777386] hover:text-[#191622]">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Real Browser GPS Button */}
                  <button
                    type="button"
                    disabled={gpsLocating}
                    onClick={handleUseGpsLocation}
                    className="mb-3 flex w-full items-center justify-center gap-2 rounded-xl border border-[#5B21B6]/25 bg-[#5B21B6]/[0.06] py-2.5 text-xs font-bold text-[#5B21B6] transition-colors hover:bg-[#5B21B6] hover:text-white disabled:opacity-60"
                  >
                    <LocateFixed className={`h-3.5 w-3.5 ${gpsLocating ? 'animate-spin' : ''}`} />
                    <span>{gpsLocating ? 'Detecting GPS location…' : 'Use my current GPS location'}</span>
                  </button>

                  {/* Quick Chennai Areas */}
                  <p className="px-1 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#777386]">
                    Popular areas (Chennai)
                  </p>
                  <div className="mb-3 grid grid-cols-2 gap-1.5">
                    {[
                      { label: 'T. Nagar', city: '600017', eta: '10–15 min' },
                      { label: 'Anna Nagar', city: '600040', eta: '12–18 min' },
                      { label: 'Adyar', city: '600020', eta: '14–20 min' },
                      { label: 'Velachery', city: '600042', eta: '15–22 min' },
                      { label: 'Mylapore', city: '600004', eta: '12–18 min' },
                      { label: 'Guindy', city: '600032', eta: '15–20 min' },
                    ].map((area) => {
                      const active = !activeAddress && quickArea?.label === area.label;
                      return (
                        <button
                          key={area.label}
                          type="button"
                          onClick={() => selectQuickArea(area)}
                          className={`rounded-xl border px-2.5 py-2 text-left transition-colors ${
                            active
                              ? 'border-[#5B21B6] bg-[#5B21B6]/8 text-[#5B21B6]'
                              : 'border-[#E8E5F2] hover:border-[#7C3AED]/40 hover:bg-[#F8F7FC]'
                          }`}
                        >
                          <div className="text-[11px] font-bold text-[#191622]">{area.label}</div>
                          <div className="font-mono text-[10px] text-[#777386]">{area.eta}</div>
                        </button>
                      );
                    })}
                  </div>

                  {addresses.length > 0 && (
                    <>
                      <p className="px-1 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#777386]">
                        Saved addresses
                      </p>
                      <div className="divide-y divide-[#E8E5F2]">
                        {addresses.map((addr) => (
                          <button
                            key={addr.id}
                            type="button"
                            onClick={() => {
                              setSelectedAddressId(addr.id);
                              setAddressOpen(false);
                            }}
                            className={`flex w-full items-start gap-2.5 rounded-xl px-2.5 py-2 text-left hover:bg-[#F8F7FC] ${selectedAddressId === addr.id ? 'bg-[#5B21B6]/5' : ''}`}
                          >
                            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#5B21B6]" />
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#191622]">{addr.label}</p>
                              <p className="truncate text-xs text-[#777386]">{addr.line1}, {addr.city}</p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setAddressOpen(false);
                      setRoute({ view: 'profile' });
                    }}
                    className="kiko-btn-glow mt-2.5 w-full rounded-xl bg-[#5B21B6] py-2 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                  >
                    Manage addresses
                  </button>
                </div>
              )}
            </div>

            {/* Right Icon-over-Label Actions (stays right beside logo on mobile, right edge on desktop) */}
            <div className="ml-auto flex shrink-0 items-center gap-3 sm:gap-5 lg:order-3">
              {/* Compact EN | தமிழ் toggle */}
              <button
                type="button"
                onClick={() => setLang(lang === 'en' ? 'ta' : 'en')}
                className="flex h-8 items-center gap-1 rounded-full border border-[#E8E5F2] bg-[#F8F7FC] px-2.5 text-[10px] font-bold transition-all hover:border-[#7C3AED] hover:bg-white active:scale-95 whitespace-nowrap"
                aria-label="Toggle English or Tamil"
                title={lang === 'en' ? 'Switch to Tamil' : 'Switch to English'}
              >
                <span className={lang === 'en' ? 'text-[#5B21B6]' : 'text-[#777386]'}>EN</span>
                <span className="text-[#CFC9E2]">|</span>
                <span className={lang === 'ta' ? 'text-[#5B21B6]' : 'text-[#777386]'}>த</span>
              </button>

              {/* Alerts Bell */}
              <button
                type="button"
                onClick={() => setRoute({ view: 'notifications' })}
                className="hidden sm:flex group relative flex-col items-center justify-center gap-0.5 text-[#191622] transition-colors hover:text-[#5B21B6]"
                aria-label="Notifications"
              >
                <span className="relative flex h-6 w-6 items-center justify-center">
                  <Bell className="h-[19px] w-[19px] transition-transform group-hover:-rotate-12" strokeWidth={1.9} />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1.5 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#DC2626] px-1 font-mono text-[9px] font-bold text-white">
                      {unreadCount}
                    </span>
                  )}
                </span>
                <span className="text-[10px] font-semibold text-[#777386] group-hover:text-[#5B21B6]">
                  {lang === 'ta' ? 'தகவல்' : 'Alerts'}
                </span>
              </button>

              {/* My Orders (Direct access to live tracking & order history) */}
              <button
                type="button"
                onClick={() => setRoute({ view: 'orders' }, '/orders')}
                className="group relative flex flex-col items-center justify-center gap-0.5 text-[#191622] transition-colors hover:text-[#5B21B6]"
                aria-label="My Orders"
              >
                <span className="relative flex h-6 w-6 items-center justify-center">
                  <Package className="h-[19px] w-[19px] transition-transform group-hover:scale-110" strokeWidth={1.9} />
                  {liveOrder && (
                    <span className="absolute -right-1 -top-0.5 flex h-2.5 w-2.5">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#7C3AED] opacity-75" />
                      <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#7C3AED] ring-2 ring-white" />
                    </span>
                  )}
                </span>
                <span className="text-[10px] font-semibold text-[#777386] group-hover:text-[#5B21B6]">
                  {lang === 'ta' ? 'ஆர்டர்' : 'Orders'}
                </span>
              </button>

              {/* Login / Profile */}
              <button
                type="button"
                onClick={() => {
                  if (user) {
                    setRoute({ view: 'profile' }, '/account');
                  } else {
                    openAuthModal('CUSTOMER');
                  }
                }}
                className="group flex flex-col items-center justify-center gap-0.5 text-[#191622] transition-colors hover:text-[#5B21B6]"
                aria-label={user ? 'Account' : 'Login'}
              >
                <span className="flex h-6 w-6 items-center justify-center">
                  <UserIcon className="h-[19px] w-[19px] transition-transform group-hover:scale-110" strokeWidth={1.9} />
                </span>
                <span className="text-[10px] font-semibold text-[#777386] group-hover:text-[#5B21B6]">
                  {user ? (lang === 'ta' ? 'கணக்கு' : 'Account') : (lang === 'ta' ? 'உள்நுழை' : 'Login')}
                </span>
              </button>

              {/* Cart Icon-over-Label (Throw-to-Bag target!) */}
              <button
                type="button"
                data-kiko-bag-target="true"
                onClick={() => setCartOpen(true)}
                className="group relative flex flex-col items-center justify-center gap-0.5 text-[#191622] transition-colors hover:text-[#5B21B6]"
                aria-label="Open Cart"
              >
                <span className="relative flex h-6 w-6 items-center justify-center">
                  <ShoppingCart className="h-[19px] w-[19px] transition-transform group-hover:scale-110" strokeWidth={1.9} />
                  {cartCount > 0 && (
                    <span
                      key={cartCount}
                      className="animate-kiko-bounce absolute -right-2.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#5B21B6] px-1 font-mono text-[10px] font-extrabold tabular-nums text-[#D9F99D] shadow-sm ring-2 ring-white"
                    >
                      {cartCount}
                    </span>
                  )}
                </span>
                <span className="text-[10px] font-semibold text-[#777386] group-hover:text-[#5B21B6]">
                  {lang === 'ta' ? 'கூடை' : 'Cart'}
                </span>
              </button>
            </div>

            {/* Center Wide Search Bar with Animated Rotating Placeholder & Voice Mic */}
            <div className="relative w-full lg:order-2 lg:flex-1">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  recordSearch(searchQuery);
                  setSearchFocused(false);
                  setRoute({ view: 'search' });
                }}
                className="flex h-11 items-center gap-2 rounded-xl border border-[#DDD7EE] bg-white px-3 shadow-[0_1px_2px_rgba(25,22,34,0.03)] transition-all focus-within:border-[#7C3AED] focus-within:ring-3 focus-within:ring-[#7C3AED]/10"
              >
                <Search className="h-[18px] w-[18px] shrink-0 text-[#191622]" strokeWidth={2} />
                <div className="relative flex-1 min-w-0">
                  <input
                    type="text"
                    value={searchQuery}
                    onFocus={() => setSearchFocused(true)}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    aria-label="Search products and stores"
                    className="w-full bg-transparent py-1.5 text-sm text-[#191622] outline-none"
                  />
                  {!searchQuery && (
                    <span
                      key={placeholderIndex}
                      className="animate-kiko-slide pointer-events-none absolute inset-y-0 left-0 flex items-center truncate text-sm text-[#777386]"
                    >
                      Search for “{SEARCH_SUGGESTIONS[placeholderIndex].replace(/^Search\s+/i, '')}”
                    </span>
                  )}
                </div>
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#777386] hover:bg-[#F8F7FC]"
                    aria-label="Clear search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setVisualSearchOpen(true)}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#5B21B6] transition-all hover:bg-[#5B21B6]/10"
                  aria-label="Visual image search"
                  title={lang === 'ta' ? 'படம் மூலம் தேடு' : 'Search by photo'}
                >
                  <Camera className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={startVoiceSearch}
                  className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-all ${
                    isListening
                      ? 'bg-[#5B21B6] text-[#D9F99D]'
                      : 'text-[#5B21B6] hover:bg-[#5B21B6]/10'
                  }`}
                  aria-label="Voice search"
                  title={isListening ? t.voiceListening : lang === 'ta' ? 'குரல் தேடல் (தமிழ்)' : 'Voice search (EN/TA)'}
                >
                  {isListening && (
                    <span className="animate-kiko-pulse-ring pointer-events-none absolute inset-0 rounded-lg bg-[#7C3AED]" />
                  )}
                  <Mic className="relative h-4 w-4" />
                </button>
              </form>

            {searchFocused && (
              <div className="absolute left-0 right-0 top-[54px] z-40 overflow-hidden rounded-2xl border border-[#E8E5F2] bg-white shadow-2xl">
                {searchQuery.trim() ? (
                  autocompleteMatches.length > 0 ? (
                    <div className="divide-y divide-[#E8E5F2]">
                      {autocompleteMatches.map((p) => {
                        const entry = getCartEntry(p);
                        const st = stores.find((s) => s.id === p.storeId);
                        return (
                          <div key={p.id} className="flex items-center gap-3 p-3 hover:bg-[#F8F7FC]">
                            <button type="button" onClick={() => openProduct(p)} className="h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-[#F8F7FC]">
                              <KikoImage imageKey={p.imageKey} alt={p.name} />
                            </button>
                            <button type="button" onClick={() => openProduct(p)} className="min-w-0 flex-1 text-left">
                              <p className="truncate text-sm font-bold text-[#191622]">{p.name}</p>
                              <p className="truncate text-xs text-[#777386]">
                                {st?.name} · <span className="font-mono font-semibold text-[#191622]">{formatMoney(p.price)}</span>
                              </p>
                            </button>
                            <StepperControl
                              quantity={entry?.quantity || 0}
                              inStock={p.inStock}
                              onAdd={(e) => {
                                flyToBag(e.currentTarget);
                                addToCart(p, p.variants?.[0]?.label, 1);
                              }}
                              onDecrement={() => entry && updateCartQty(entry.id, -1)}
                              onIncrement={() => entry && updateCartQty(entry.id, 1)}
                              compact
                            />
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="p-4 text-xs text-[#777386]">No instant matches for “{searchQuery.trim()}”. Press Search for filters.</p>
                  )
                ) : (
                  <div className="p-4 space-y-2.5">
                    <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#777386]">
                      <History className="h-3.5 w-3.5 text-[#5B21B6]" /> Recent searches
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {recentSearches.map((term) => (
                        <button
                          key={term}
                          type="button"
                          onClick={() => {
                            setSearchQuery(term);
                            setSearchFocused(false);
                            setRoute({ view: 'search' });
                          }}
                          className="flex items-center gap-1.5 rounded-xl border border-[#E8E5F2] bg-[#F8F7FC] px-3 py-1.5 text-xs font-semibold text-[#191622] hover:border-[#7C3AED] hover:text-[#5B21B6]"
                        >
                          <Search className="h-3 w-3 text-[#777386]" />
                          {term}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
            </div>
          </div>
        </div>

        {/* Row 2: Horizontal Icon Category Tab Rail (matching clean quick-commerce strip + KIKO animated underline) */}
        <div className="border-t border-[#ECE9F5]">
          <nav
            aria-label="Category tabs"
            className="no-scrollbar mx-auto flex max-w-7xl items-center gap-5 overflow-x-auto px-4 sm:gap-7 sm:px-6 lg:px-8"
          >
            {/* "All" Home Tab */}
            <button
              type="button"
              onClick={() => {
                setRoute({ view: 'home' }, '/');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`group relative flex shrink-0 items-center gap-1.5 whitespace-nowrap py-3 text-[13px] font-bold transition-colors ${
                route.view === 'home'
                  ? 'text-[#6D28D9]'
                  : 'text-[#5B566B] hover:text-[#6D28D9]'
              }`}
            >
              <ShoppingBag
                className={`h-[17px] w-[17px] transition-transform duration-200 group-hover:scale-110 ${
                  route.view === 'home' ? 'text-[#6D28D9]' : 'text-[#6F6A80]'
                }`}
                strokeWidth={2}
              />
              <span>{lang === 'ta' ? 'அனைத்தும்' : 'All'}</span>
              {route.view === 'home' && (
                <span
                  className="animate-kiko-nav-pill absolute bottom-0 left-0 right-0 h-[3px] rounded-t-full bg-gradient-to-r from-[#5B21B6] via-[#7C3AED] to-[#D9F99D]"
                  aria-hidden="true"
                />
              )}
            </button>

            {/* Live KIKO Categories Rail */}
            {categories.map((cat) => {
              const CatIcon = getCategoryIcon(cat.imageKey);
              const isActive =
                route.view === 'category' && route.categoryId === cat.id;
              const shortName =
                cat.name === 'Fruits & Vegetables'
                  ? 'Fresh'
                  : cat.name === 'Beauty & Personal Care'
                    ? 'Beauty'
                    : cat.name === 'Local Shopping'
                      ? 'Local'
                      : cat.name === 'Parcel Delivery'
                        ? 'Parcel'
                        : cat.name;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => openCategory(cat.id, cat.slug)}
                  className={`group relative flex shrink-0 items-center gap-1.5 whitespace-nowrap py-3 text-[13px] font-semibold transition-colors ${
                    isActive
                      ? 'text-[#6D28D9] font-bold'
                      : 'text-[#5B566B] hover:text-[#6D28D9]'
                  }`}
                >
                  <CatIcon
                    className={`h-[17px] w-[17px] transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-6 ${
                      isActive ? 'text-[#6D28D9]' : 'text-[#6F6A80]'
                    }`}
                    strokeWidth={1.85}
                  />
                  <span>{shortName}</span>
                  {isActive && (
                    <span
                      key={cat.id}
                      className="animate-kiko-nav-pill absolute bottom-0 left-0 right-0 h-[3px] rounded-t-full bg-gradient-to-r from-[#5B21B6] via-[#7C3AED] to-[#D9F99D]"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}

            {/* Creative KIKO Quick-Link: Hot Deals */}
            <button
              type="button"
              onClick={() => {
                setSortBy('discount');
                setSearchCategory('ALL');
                setRoute({ view: 'search' }, '/search');
              }}
              className="group relative flex shrink-0 items-center gap-1.5 whitespace-nowrap py-3 text-[13px] font-bold text-[#5B21B6] transition-colors hover:text-[#7C3AED]"
            >
              <Flame className="h-[17px] w-[17px] text-[#EA580C] transition-transform duration-200 group-hover:scale-110" strokeWidth={2} />
              <span>{lang === 'ta' ? 'சலுகைகள்' : 'Deals'}</span>
            </button>
          </nav>
        </div>
      </header>

      {/* Click-away layer */}
      {(searchFocused || addressOpen) && (
        <div
          className="fixed inset-0 z-30"
          onClick={() => {
            setSearchFocused(false);
            setAddressOpen(false);
          }}
          aria-hidden="true"
        />
      )}

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 pt-5 sm:px-6 lg:px-8 lg:pt-7">
        {route.view === 'home' && (
          <div className="space-y-12 animate-kiko-in">
            <div className="space-y-4">
              {/* Time-of-Day Dynamic Greeting Strip */}
              {(() => {
                const GreetIcon = timeGreeting.icon;
                const isNight = new Date().getHours() >= 21 || new Date().getHours() < 5;
                return (
                  <div className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-gradient-to-r px-4 py-3 sm:px-5 ${timeGreeting.tone}`}>
                    <div className="flex min-w-0 items-center gap-3.5">
                      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${isNight ? 'bg-white/15 text-[#D9F99D]' : 'bg-white text-[#5B21B6] shadow-sm'}`}>
                        <GreetIcon className="h-5 w-5" />
                      </span>
                      <div className="min-w-0 leading-tight">
                        <p className="font-display text-sm font-extrabold">{timeGreeting.title}</p>
                        <p className={`mt-0.5 truncate text-xs ${isNight ? 'text-white/80' : 'text-[#777386]'}`}>{timeGreeting.sub}</p>
                      </div>
                    </div>
                    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-bold ${isNight ? 'bg-[#D9F99D] text-[#191622]' : 'bg-[#5B21B6]/10 text-[#5B21B6]'}`}>
                      <Zap className="h-3 w-3 fill-current" /> {etaRange}
                    </span>
                  </div>
                );
              })()}

              {/* Live Order Ticker */}
              {liveOrder && (
                <button
                  type="button"
                  onClick={() => setRoute({ view: 'tracking', orderId: liveOrder.id })}
                  className="flex w-full items-center justify-between gap-4 rounded-2xl border border-[#5B21B6]/20 bg-[#5B21B6]/[0.04] px-4 py-3 text-left transition-all hover:border-[#5B21B6] sm:px-5"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#5B21B6] text-[#D9F99D]">
                      <span className="animate-kiko-pulse-ring pointer-events-none absolute inset-0 rounded-xl bg-[#7C3AED]" aria-hidden="true" />
                      <Bike className="relative h-5 w-5" />
                    </span>
                    <div className="min-w-0 leading-tight">
                      <p className="truncate text-xs text-[#777386]">
                        {liveOrder.orderNumber} · <span className="font-bold text-[#5B21B6]">{ORDER_STATUS_META[liveOrder.status].label}</span> · Delivery OTP <span className="font-mono font-bold text-[#191622]">{liveOrder.deliveryOtp}</span>
                      </p>
                      <p className="mt-0.5 truncate font-display text-sm font-bold text-[#191622]">
                        {liveOrder.storeName} arriving in {liveOrder.estimatedMinutes} min
                      </p>
                    </div>
                  </div>
                  <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-[#5B21B6] shadow-sm">
                    Track live <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </button>
              )}

            {/* AUTO-SLIDING PROMOTIONAL HERO CAROUSEL */}
            <section
              className="relative overflow-hidden rounded-[30px] bg-gradient-to-br from-[#2E0650] via-[#5B21B6] to-[#7C3AED] text-white shadow-[0_28px_60px_-22px_rgba(91,33,182,0.58)] ring-1 ring-white/10"
              onMouseEnter={() => setHeroPaused(true)}
              onMouseLeave={() => {
                setHeroPaused(false);
                setHeroTilt({ x: 0, y: 0 });
              }}
              onMouseMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
                const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
                setHeroTilt({ x: nx * 14, y: ny * 10 });
              }}
            >
              {/* Soft ambient floating glow orbs */}
              <div className="animate-kiko-float pointer-events-none absolute -left-20 -top-20 h-72 w-72 rounded-full bg-[#D9F99D]/18 blur-3xl" aria-hidden="true" />
              <div className="animate-kiko-float pointer-events-none absolute bottom-0 right-1/3 h-56 w-56 rounded-full bg-[#FDE047]/16 blur-3xl" aria-hidden="true" />

              <div key={heroSlide.id} className="relative grid items-stretch lg:grid-cols-[1.15fr_0.95fr]">
                <div className="animate-kiko-slide flex flex-col justify-between p-7 sm:p-10 lg:p-12">
                  <div>
                    <p className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-[11px] font-bold tracking-wider text-[#D9F99D] backdrop-blur-md">
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>{heroSlide.eyebrow}</span>
                    </p>
                    {heroIndex === 0 ? (
                      <h1 className="mt-4 font-display text-[clamp(2rem,4vw,3.45rem)] font-extrabold leading-[1.03] tracking-[-0.035em] text-white text-balance">
                        {heroSlide.title}{' '}
                        <span className="animate-kiko-text-shimmer bg-gradient-to-r from-[#D9F99D] via-[#FDE047] to-[#D9F99D] bg-clip-text text-transparent">
                          {heroSlide.highlight}
                        </span>
                      </h1>
                    ) : (
                      <h2 className="mt-4 font-display text-[clamp(2rem,4vw,3.45rem)] font-extrabold leading-[1.03] tracking-[-0.035em] text-white text-balance">
                        {heroSlide.title}{' '}
                        <span className="animate-kiko-text-shimmer bg-gradient-to-r from-[#D9F99D] via-[#FDE047] to-[#D9F99D] bg-clip-text text-transparent">
                          {heroSlide.highlight}
                        </span>
                      </h2>
                    )}
                    <p className="mt-3.5 max-w-md text-sm leading-relaxed text-white/85 sm:text-[15px]">
                      {heroSlide.body}
                    </p>

                    <div className="mt-7 flex flex-wrap items-center gap-3.5">
                      <button
                        type="button"
                        onClick={() => handleHeroCta(heroSlide)}
                        className={`kiko-btn-glow group inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-xs font-extrabold shadow-lg hover:scale-[1.03] ${heroSlide.accentClass}`}
                      >
                        {heroSlide.cta} <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                      </button>
                      {activeCoupon && (
                        <button
                          type="button"
                          onClick={() => {
                            if (navigator.clipboard?.writeText) {
                              navigator.clipboard.writeText(activeCoupon.code).catch(() => {});
                            }
                            setCopiedCoupon(true);
                            window.setTimeout(() => setCopiedCoupon(false), 2000);
                          }}
                          className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-medium text-white/95 backdrop-blur-md transition-all hover:border-[#D9F99D]/60 hover:bg-white/15 active:scale-95"
                          title="Copy coupon code"
                        >
                          <span className="font-mono font-bold tracking-wide text-[#FDE047]">{activeCoupon.code}</span>
                          <span className="text-white/60">·</span>
                          <span>{copiedCoupon ? 'Copied!' : activeCoupon.title}</span>
                          {copiedCoupon ? (
                            <Check className="h-3.5 w-3.5 animate-kiko-check text-[#D9F99D]" />
                          ) : (
                            <Copy className="h-3.5 w-3.5 text-white/75" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Carousel controls + animated progress indicator */}
                  <div className="mt-8 flex items-center justify-between gap-4 border-t border-white/15 pt-4">
                    <div className="flex items-center gap-2">
                      {HERO_SLIDES.map((s, idx) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setHeroIndex(idx)}
                          className={`relative h-2 overflow-hidden rounded-full transition-all duration-300 ${idx === heroIndex ? 'w-10 bg-white/25' : 'w-2 bg-white/35 hover:bg-white/60'}`}
                          aria-label={`Show banner ${idx + 1}`}
                        >
                          {idx === heroIndex && !heroPaused && (
                            <span
                              key={`${heroIndex}-prog`}
                              className="animate-kiko-progress absolute inset-0 rounded-full bg-[#D9F99D]"
                            />
                          )}
                          {idx === heroIndex && heroPaused && (
                            <span className="absolute inset-0 rounded-full bg-[#D9F99D]" />
                          )}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowOnboarding(true)}
                        className="mr-2 text-xs font-semibold text-white/80 transition-colors hover:text-[#D9F99D]"
                      >
                        Take tour
                      </button>
                      <button
                        type="button"
                        onClick={() => setHeroIndex((i) => (i - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)}
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white transition-all hover:scale-105 hover:bg-white/25 active:scale-95"
                        aria-label="Previous banner"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setHeroIndex((i) => (i + 1) % HERO_SLIDES.length)}
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white transition-all hover:scale-105 hover:bg-white/25 active:scale-95"
                        aria-label="Next banner"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Right artwork panel with Ken Burns + gentle pointer parallax + floating glass ETA card */}
                <div className="relative min-h-[250px] overflow-hidden bg-[#3B0764] lg:min-h-[410px]">
                  <div
                    className="h-full w-full transition-transform duration-300 ease-out will-change-transform"
                    style={{ transform: `translate3d(${heroTilt.x}px, ${heroTilt.y}px, 0) scale(1.04)` }}
                  >
                    <KikoImage
                      imageKey={heroSlide.imageKey}
                      alt={`${heroSlide.title} ${heroSlide.highlight}`}
                      className="animate-kiko-kenburns h-full w-full object-cover"
                      priority={heroIndex === 0}
                    />
                  </div>
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#2E0650]/60 via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#5B21B6]/55 lg:via-transparent lg:to-transparent" />

                  {/* Floating glassmorphic live delivery chip */}
                  <div className="animate-kiko-float pointer-events-none absolute bottom-4 right-4 flex items-center gap-3 rounded-2xl border border-white/40 bg-white/90 px-3.5 py-2.5 text-[#191622] shadow-xl shadow-[#2E0650]/25 backdrop-blur-md sm:bottom-5 sm:right-5">
                    <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#5B21B6] text-[#D9F99D]">
                      <Zap className="h-4 w-4 fill-current" />
                      <span className="animate-kiko-pulse-ring absolute -right-1 -top-1 h-3 w-3 rounded-full bg-[#16A34A]" />
                      <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-white bg-[#16A34A]" />
                    </span>
                    <div className="leading-tight">
                      <p className="font-display text-xs font-extrabold text-[#191622]">
                        {etaRange} delivery
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-[#777386]">
                        <Star className="h-3 w-3 fill-[#FDE047] text-[#FDE047]" />
                        <span className="text-[#191622]">4.9</span>
                        <span aria-hidden="true">·</span>
                        <span>Chennai Live</span>
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Smooth Promotional Marquee Ticker with soft edge fades */}
            <div className="kiko-marquee-wrap kiko-marquee-mask overflow-hidden rounded-2xl border border-[#E8E5F2] bg-white py-3.5 shadow-[0_8px_24px_-16px_rgba(91,33,182,0.2)]">
              <div className="animate-kiko-marquee flex w-max items-center gap-10 whitespace-nowrap text-xs font-bold text-[#191622]">
                {[0, 1].map((dup) => (
                  <div key={dup} className="flex items-center gap-10 pr-10">
                    <span className="inline-flex items-center gap-2"><Zap className="h-3.5 w-3.5 text-[#5B21B6] fill-[#D9F99D]" /> Fast local delivery across Chennai</span>
                    <span className="inline-flex items-center gap-2"><Tag className="h-3.5 w-3.5 text-[#5B21B6]" /> Free delivery on orders above ₹499</span>
                    <span className="inline-flex items-center gap-2"><Sparkles className="h-3.5 w-3.5 text-[#5B21B6]" /> Use code <span className="font-mono text-[#5B21B6]">KIKO15</span> for 15% off</span>
                    <span className="inline-flex items-center gap-2"><Package className="h-3.5 w-3.5 text-[#5B21B6]" /> Express parcel pickup from ₹49</span>
                    <span className="inline-flex items-center gap-2"><Store className="h-3.5 w-3.5 text-[#5B21B6]" /> Verified local stores in T. Nagar, Anna Nagar &amp; Adyar</span>
                  </div>
                ))}
              </div>
            </div>
            </div>

            {/* 9 VISUAL CATEGORY CARDS */}
            <section className="space-y-4">
              <div className="flex items-end justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#5B21B6]/10 text-[#5B21B6]">
                    <LayoutGrid className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="font-display text-xl font-extrabold tracking-[-0.025em] text-[#191622] sm:text-2xl">
                      {t.categoriesHeading}
                    </h2>
                    <p className="text-xs text-[#777386] sm:text-sm">{t.categoriesSub}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setRoute({ view: 'categories' })}
                  className="flex shrink-0 items-center gap-1 text-xs font-bold text-[#5B21B6] hover:text-[#7C3AED] whitespace-nowrap"
                >
                  {t.allCategories} <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-3 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-9">
                {categories.map((cat, idx) => {
                  const CatIcon = getCategoryIcon(cat.imageKey);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => openCategory(cat.id, cat.slug)}
                      className={`kiko-cat-card animate-kiko-stagger stagger-${Math.min(9, idx + 1)} group flex flex-col items-center rounded-2xl border border-[#E8E5F2] bg-white p-2 text-center`}
                    >
                      <div className="kiko-photo-shine relative aspect-square w-full overflow-hidden rounded-xl bg-[#F8F7FC]">
                        <KikoImage
                          imageKey={cat.imageKey}
                          alt={cat.name}
                          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.1]"
                        />
                        <span className="absolute bottom-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-lg bg-white/95 text-[#5B21B6] shadow-sm transition-transform duration-300 group-hover:scale-115 group-hover:-rotate-6 group-hover:bg-[#5B21B6] group-hover:text-[#D9F99D]">
                          <CatIcon className="h-3.5 w-3.5" strokeWidth={2.2} />
                        </span>
                      </div>
                      <span className="mt-2 line-clamp-2 text-[11px] font-bold leading-tight text-[#191622] transition-colors group-hover:text-[#5B21B6]">
                        {cat.name}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Lifestyle expansion categories (Home & Living, Pet Supplies, Gifts & Flowers, Books & Stationery) */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {(['cat-home', 'cat-pets', 'cat-gifts', 'cat-books'] as const).map((cid) => {
                  const exp = CATEGORY_EXPERIENCES[cid];
                  if (!exp) return null;
                  return (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => {
                        const mapped = VIRTUAL_CATEGORY_PRODUCT_MAP[cid] || [];
                        const first = products.find((p) => mapped.includes(p.id));
                        setSearchQuery(exp.key === 'home' ? 'ceramic' : exp.key === 'pets' ? 'kit' : exp.key === 'gifts' ? 'candle' : 'tote');
                        setSearchCategory('ALL');
                        setRoute({ view: 'search' });
                        if (first) toast(`Exploring ${exp.titleEn}`);
                      }}
                      className="group relative flex items-center gap-3 overflow-hidden rounded-2xl border border-[#E8E5F2] bg-white p-2.5 text-left transition hover:border-[#5B21B6]/40 hover:shadow-md"
                    >
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[#F8F7FC]">
                        <KikoImage imageKey={exp.imageKey} alt={exp.titleEn} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold text-[#191622] group-hover:text-[#5B21B6]">
                          {lang === 'ta' ? exp.titleTa : exp.titleEn}
                        </p>
                        <p className="mt-0.5 text-[10px] font-semibold text-[#777386]">{exp.deliveryEta}</p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* KIKO Smart Tools Strip */}
              <div className="flex gap-2.5 overflow-x-auto pb-1 pt-1">
                <button
                  type="button"
                  onClick={() => setAiOpen(true)}
                  className="inline-flex shrink-0 items-center gap-2 rounded-full bg-gradient-to-r from-[#5B21B6] to-[#7C3AED] px-4 py-2 text-xs font-extrabold text-white shadow-md shadow-[#5B21B6]/20 transition hover:scale-[1.03]"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#D9F99D]" />
                  {lang === 'ta' ? 'AI உதவியாளர்' : 'AI Assistant'}
                </button>
                <button
                  type="button"
                  onClick={() => setVisualSearchOpen(true)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#E8E5F2] bg-white px-3.5 py-2 text-xs font-bold text-[#191622] transition hover:border-[#5B21B6] hover:text-[#5B21B6]"
                >
                  <Camera className="h-3.5 w-3.5 text-[#5B21B6]" />
                  {lang === 'ta' ? 'படம் தேடல்' : 'Visual Search'}
                </button>
                {[
                  { id: 'basket' as const, label: lang === 'ta' ? 'ஸ்மார்ட் கூடை' : 'Smart Basket', icon: Sparkles },
                  { id: 'group' as const, label: lang === 'ta' ? 'குழு கூடை' : 'Group Cart', icon: Users, badge: groupCart?.items.length },
                  { id: 'refills' as const, label: lang === 'ta' ? 'ரீஃபில்' : 'Refills', icon: RefreshCw, badge: refills.length },
                  { id: 'alerts' as const, label: lang === 'ta' ? 'விலை எச்சரிக்கை' : 'Price Alerts', icon: Bell, badge: alerts.length },
                  { id: 'wallet' as const, label: lang === 'ta' ? 'கூப்பன்' : 'Coupon Wallet', icon: Wallet },
                ].map((tool) => {
                  const ToolIcon = tool.icon;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => {
                        setHubTab(tool.id);
                        setHubOpen(true);
                      }}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#E8E5F2] bg-white px-3.5 py-2 text-xs font-bold text-[#191622] transition hover:border-[#5B21B6] hover:text-[#5B21B6]"
                    >
                      <ToolIcon className="h-3.5 w-3.5 text-[#5B21B6]" />
                      {tool.label}
                      {tool.badge ? (
                        <span className="rounded-full bg-[#D9F99D] px-1.5 py-0.2 text-[10px] font-extrabold text-[#191622]">
                          {tool.badge}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* FLASH DEALS WITH LIVE COUNTDOWN TIMER */}
            {!catalogLoading && flashDeals.length > 0 && (
              <RevealSection className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#2E0650] via-[#5B21B6] to-[#4C1D95] p-5 text-white shadow-[0_24px_54px_-22px_rgba(91,33,182,0.5)] sm:p-7">
                <div className="animate-kiko-float pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#D9F99D]/18 blur-3xl" aria-hidden="true" />
                <div className="relative mb-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#D9F99D] text-[#191622] shadow-md">
                      <Zap className="h-5 w-5 fill-current" />
                    </span>
                    <div>
                      <h2 className="font-display text-lg font-extrabold tracking-tight text-white sm:text-2xl">
                        {t.flashTitle}
                      </h2>
                      <p className="text-xs text-white/80">{t.flashSub}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-3.5 py-2 backdrop-blur-md">
                    <Clock className="h-3.5 w-3.5 text-[#D9F99D]" />
                    <span className="text-[11px] font-semibold text-white/85">{t.endsIn}</span>
                    <div className="flex items-center gap-1 font-mono text-xs font-extrabold tabular-nums">
                      {[flashTime.h, flashTime.m, flashTime.s].map((unit, idx) => (
                        <span key={idx} className="inline-flex items-center gap-1">
                          <span className="min-w-[26px] rounded-md bg-[#D9F99D] px-1.5 py-0.5 text-center text-[#191622]">
                            {String(unit).padStart(2, '0')}
                          </span>
                          {idx < 2 && <span className="text-[#D9F99D]">:</span>}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="relative grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                  {flashDeals.map((deal) => {
                    const entry = getCartEntry(deal);
                    const pct = discountPercent(deal);
                    const claimedPct = Math.min(92, Math.max(38, 100 - Math.min(60, deal.stockQty)));
                    return (
                      <div
                        key={deal.id}
                        className="group flex flex-col overflow-hidden rounded-2xl bg-white p-3 text-[#191622] shadow-lg transition-transform duration-300 hover:-translate-y-1"
                      >
                        <div className="kiko-photo-shine relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#F8F7FC]">
                          <button type="button" onClick={() => openProduct(deal)} className="block h-full w-full">
                            <KikoImage imageKey={deal.imageKey} alt={deal.name} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                          </button>
                          <span className="absolute left-2 top-2 rounded-lg bg-[#D9F99D] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#191622] shadow-sm">
                            {pct}% OFF
                          </span>
                          <button
                            type="button"
                            onClick={() => openQuickView(deal)}
                            className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/95 text-[#5B21B6] shadow-sm transition-transform hover:scale-110"
                            aria-label={t.quickView}
                            title={t.quickView}
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <button type="button" onClick={() => openProduct(deal)} className="mt-2.5 line-clamp-1 text-left font-display text-sm font-extrabold text-[#191622] hover:text-[#5B21B6]">
                          {deal.name}
                        </button>
                        <div className="mt-2 space-y-1">
                          <div className="flex items-center justify-between text-[10px] font-bold">
                            <span className="text-[#DC2626]">{deal.stockQty <= 12 ? `Only ${deal.stockQty} left!` : `${claimedPct}% claimed`}</span>
                            <span className="text-[#777386]">{deal.unitLabel}</span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EDE9FE]">
                            <div
                              className="kiko-bar-shine h-full rounded-full bg-gradient-to-r from-[#5B21B6] to-[#FDE047]"
                              style={{ width: `${claimedPct}%` }}
                            />
                          </div>
                        </div>
                        <div className="mt-3 flex items-center justify-between gap-2">
                          <div className="leading-tight">
                            <span className="block font-mono text-[10px] text-[#777386] line-through">{formatMoney(deal.mrp)}</span>
                            <span className="font-mono text-sm font-extrabold text-[#191622]">{formatMoney(deal.price)}</span>
                          </div>
                          <StepperControl
                            quantity={entry?.quantity || 0}
                            inStock={deal.inStock}
                            onAdd={(e) => {
                              flyToBag(e.currentTarget);
                              addToCart(deal, deal.variants?.[0]?.label, 1);
                            }}
                            onDecrement={() => entry && updateCartQty(entry.id, -1)}
                            onIncrement={() => entry && updateCartQty(entry.id, 1)}
                            compact
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </RevealSection>
            )}

            {/* Quick-Commerce Product Shelves */}
            {catalogLoading ? (
              <div className="space-y-6">
                <div className="h-7 w-48 rounded-xl kiko-skeleton" />
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="overflow-hidden rounded-2xl border border-[#E8E5F2] bg-white p-3 space-y-3">
                      <div className="aspect-[4/3] w-full rounded-xl kiko-skeleton" />
                      <div className="h-3 w-2/5 rounded-md kiko-skeleton" />
                      <div className="h-4 w-4/5 rounded-md kiko-skeleton" />
                      <div className="flex items-center justify-between pt-2">
                        <div className="h-5 w-16 rounded-md kiko-skeleton" />
                        <div className="h-8 w-16 rounded-xl kiko-skeleton" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-12">
                {renderShelf(
                  t.popularNearYou,
                  t.popularNearYouSub,
                  trendingProducts,
                  () => { setSortBy('popular'); setSearchCategory('ALL'); setRoute({ view: 'search' }); },
                  'auto',
                  TrendingUp,
                )}

                {renderShelf(
                  t.todaysOffers,
                  t.todaysOffersSub,
                  todaysOffers,
                  () => { setSortBy('discount'); setSearchCategory('ALL'); setRoute({ view: 'search' }); },
                  'offer',
                  Tag,
                )}

                {/* Highlight Lime/Purple Express Courier Banner */}
                <RevealSection className="group grid items-stretch overflow-hidden rounded-[26px] border border-[#E8E5F2] bg-white lg:grid-cols-[1.15fr_0.85fr]">
                  <div className="flex flex-col justify-center p-7 sm:p-10">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#5B21B6]">
                      <Zap className="h-3.5 w-3.5 fill-current animate-kiko-float" />
                      <span>KIKO Express Parcel</span>
                    </div>
                    <h2 className="mt-2 font-display text-2xl font-extrabold tracking-[-0.03em] text-[#191622] sm:text-3xl text-balance">
                      Fast and Convenient Local Delivery
                    </h2>
                    <p className="mt-2.5 max-w-md text-sm leading-relaxed text-[#777386]">
                      Need documents, keys, or gifts sent across town? Dispatch a verified courier with live route tracking and 4-digit OTP handoff.
                    </p>
                    <div className="mt-6 flex flex-wrap items-center gap-4">
                      <button
                        type="button"
                        onClick={() => setRoute({ view: 'parcel' })}
                        className="kiko-btn-glow inline-flex items-center gap-2 rounded-full bg-[#5B21B6] px-6 py-3 text-xs font-bold text-white transition-colors hover:bg-[#7C3AED]"
                      >
                        <Package className="h-3.5 w-3.5" /> Send a parcel
                      </button>
                      <span className="font-mono text-xs font-semibold text-[#777386]">From ₹49 base fare</span>
                    </div>
                  </div>
                  <div className="min-h-[210px] overflow-hidden bg-[#F8F7FC]">
                    <KikoImage imageKey="parcel" alt="KIKO express parcel delivery" className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]" />
                  </div>
                </RevealSection>

                {renderShelf(
                  t.bestSellers,
                  t.bestSellersSub,
                  bestSellerProducts,
                  () => { setSortBy('popular'); setSearchCategory('ALL'); setRoute({ view: 'search' }); },
                  'bestseller',
                  Flame,
                )}

                {renderShelf(
                  t.recommended,
                  wishlistProductIds.length > 0
                    ? 'Picked from the categories you saved.'
                    : t.recommendedSub,
                  recommendedProducts,
                  undefined,
                  undefined,
                  Sparkles,
                )}

                {buyAgainProducts.length > 0 &&
                  renderShelf(
                    lang === 'ta' ? 'மீண்டும் வாங்க' : 'Buy Again',
                    lang === 'ta' ? 'உங்கள் முந்தைய ஆர்டர்களிலிருந்து விரைவு சேர்ப்பு.' : 'Quick 1-tap reorder from your past deliveries.',
                    buyAgainProducts,
                    undefined,
                    undefined,
                    RefreshCw,
                  )}

                {recentlyViewedProducts.length > 0 &&
                  renderShelf(
                    t.recentlyViewed,
                    t.recentlyViewedSub,
                    recentlyViewedProducts,
                    undefined,
                    undefined,
                    History,
                  )}

                {renderShelf(
                  'Popular Near You',
                  `Quickest dispatch options delivering in ${etaRange}.`,
                  popularNearYou,
                  () => { setSortBy('popular'); setSearchCategory('ALL'); setRoute({ view: 'search' }); },
                  undefined,
                  MapPin,
                )}
              </div>
            )}

            {/* SEO VALUE SECTION: Why Choose KIKO? */}
            <RevealSection className="rounded-[28px] border border-[#E8E5F2] bg-white p-7 sm:p-10 space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className="font-display text-xl font-extrabold tracking-[-0.025em] text-[#191622] sm:text-2xl">
                    Why Choose KIKO?
                  </h2>
                  <p className="mt-1 text-xs text-[#777386] sm:text-sm">
                    Convenient multi-category local shopping designed for everyday life in Chennai.
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs font-bold text-[#5B21B6]">
                  <button type="button" onClick={() => setRoute({ view: 'about' }, '/about')} className="hover:text-[#7C3AED] whitespace-nowrap">
                    About KIKO
                  </button>
                  <button type="button" onClick={() => setRoute({ view: 'categories' }, '/categories')} className="hover:text-[#7C3AED] whitespace-nowrap">
                    All Categories
                  </button>
                  <button type="button" onClick={() => setRoute({ view: 'contact' }, '/contact')} className="hover:text-[#7C3AED] whitespace-nowrap">
                    Contact Support
                  </button>
                </div>
              </div>
              <div className="grid gap-5 sm:grid-cols-3">
                {[
                  {
                    icon: Store,
                    title: 'Participating Local Stores',
                    desc: 'Order meals, groceries, pharmacy items, and accessories directly from verified stores near you.',
                  },
                  {
                    icon: Truck,
                    title: 'Live Order Tracking',
                    desc: 'Follow preparation and courier progress in real time with a 4-digit OTP delivery verification.',
                  },
                  {
                    icon: Zap,
                    title: 'One Unified App',
                    desc: 'Shop across food, groceries, fresh produce, electronics, beauty, and express parcel courier.',
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.title} className="kiko-card-lift rounded-2xl bg-[#F8F7FC] p-5">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#5B21B6]/10 text-[#5B21B6]">
                        <Icon className="h-5 w-5" />
                      </span>
                      <h3 className="mt-3 font-display text-sm font-extrabold text-[#191622]">{item.title}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-[#777386]">{item.desc}</p>
                    </div>
                  );
                })}
              </div>
            </RevealSection>
          </div>
        )}

        {/* Dedicated All Categories View */}
        {route.view === 'categories' && (
          <div className="animate-kiko-in space-y-6">
            <SeoBreadcrumbs
              items={[
                { label: 'Home', onClick: () => setRoute({ view: 'home' }, '/') },
                { label: 'Categories' },
              ]}
            />
            <div>
              <h1 className="font-display text-3xl font-extrabold tracking-[-0.03em] text-[#191622]">All categories</h1>
              <p className="mt-1 text-sm text-[#777386]">Tap any department to browse fresh stock and fast-delivery stores.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((cat) => {
                const CatIcon = getCategoryIcon(cat.imageKey);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => openCategory(cat.id, cat.slug)}
                    className="group flex items-center gap-4 overflow-hidden rounded-2xl border border-[#E8E5F2] bg-white p-3 text-left transition-all hover:border-[#7C3AED]/40 hover:shadow-md"
                  >
                    <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-[#F8F7FC]">
                      <KikoImage imageKey={cat.imageKey} alt={cat.name} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                      <span className="absolute bottom-1.5 right-1.5 flex h-7 w-7 items-center justify-center rounded-lg bg-white/95 text-[#5B21B6] shadow-sm">
                        <CatIcon className="h-3.5 w-3.5" strokeWidth={2.2} />
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1 font-mono text-[11px] font-semibold text-[#5B21B6]">
                        <Clock className="h-3 w-3" /> {cat.deliveryEta}
                      </p>
                      <h2 className="mt-0.5 font-display text-lg font-extrabold text-[#191622]">{cat.name}</h2>
                      <p className="mt-0.5 line-clamp-2 text-xs text-[#777386]">{cat.description}</p>
                    </div>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-[#777386] group-hover:text-[#5B21B6]" />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Category Listing */}
        {route.view === 'category' && currentCategory && (
          <div className="animate-kiko-in space-y-6">
            <SeoBreadcrumbs
              items={[
                { label: 'Home', onClick: () => setRoute({ view: 'home' }, '/') },
                { label: 'Categories', onClick: () => setRoute({ view: 'categories' }, '/categories') },
                { label: currentCategory.name },
              ]}
            />
            <div>
              <h1 className="font-display text-3xl font-extrabold tracking-[-0.03em] text-[#191622]">{currentCategory.name}</h1>
              <p className="mt-1 text-sm text-[#777386]">{currentCategory.description} · Delivery in {currentCategory.deliveryEta}</p>
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {products.filter((p) => p.categoryId === currentCategory.id).map((p) => {
                const st = stores.find((s) => s.id === p.storeId);
                const entry = getCartEntry(p);
                const pct = discountPercent(p);
                return (
                  <QuickCommerceCard
                    key={p.id}
                    product={p}
                    storeName={st?.name || ''}
                    etaMin={st?.deliveryTimeMin || 15}
                    saved={wishlistProductIds.includes(p.id)}
                    quantity={entry?.quantity || 0}
                    cornerLabel={pct > 0 ? `${pct}% OFF` : undefined}
                    onToggleSave={() => toggleWishlist('product', p.id)}
                    onOpen={() => openProduct(p)}
                    onQuickView={() => openQuickView(p)}
                    onAdd={(e) => {
                      flyToBag(e.currentTarget);
                      addToCart(p, p.variants?.[0]?.label, 1);
                    }}
                    onDecrement={() => entry && updateCartQty(entry.id, -1)}
                    onIncrement={() => entry && updateCartQty(entry.id, 1)}
                  />
                );
              })}
            </div>
          </div>
        )}

        {/* Store Details */}
        {route.view === 'store' && currentStore && (
          <div className="animate-kiko-in space-y-8">
            <SeoBreadcrumbs
              items={[
                { label: 'Home', onClick: () => setRoute({ view: 'home' }, '/') },
                { label: 'Stores', onClick: () => setRoute({ view: 'stores' }, '/stores') },
                { label: currentStore.name },
              ]}
            />
            <div className="grid items-stretch overflow-hidden rounded-[28px] bg-gradient-to-br from-[#5B21B6] to-[#7C3AED] text-white lg:grid-cols-[1.15fr_1fr]">
              <div className="h-64 lg:h-80">
                <KikoImage imageKey={currentStore.imageKey} alt={currentStore.name} />
              </div>
              <div className="flex flex-col justify-center p-8 sm:p-10">
                <p className="text-xs font-semibold text-[#D9F99D]">
                  {currentStore.isOpen ? 'Open now' : 'Closed'} · {currentStore.verificationStatus === 'VERIFIED' ? 'Verified partner' : 'New partner'}
                </p>
                <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-white">{currentStore.name}</h1>
                <p className="mt-2 text-sm leading-relaxed text-white/85">{currentStore.description}</p>
                <div className="mt-5 flex flex-wrap gap-5 text-xs text-white/95">
                  <span className="flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-[#FDE047] text-[#FDE047]" /> {currentStore.rating.toFixed(1)} ({currentStore.reviewCount})</span>
                  <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5 text-[#D9F99D]" /> {currentStore.deliveryTimeMin} min</span>
                  <span className="font-mono tabular-nums">{formatMoney(currentStore.deliveryFee)} delivery</span>
                </div>
                <p className="mt-4 text-xs text-white/70">{currentStore.address}</p>
              </div>
            </div>

            <div className="space-y-4">
              <h2 className="font-display text-xl font-extrabold text-[#191622]">Store catalog</h2>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {products.filter((p) => p.storeId === currentStore.id).map((p) => {
                  const entry = getCartEntry(p);
                  const pct = discountPercent(p);
                  return (
                    <QuickCommerceCard
                      key={p.id}
                      product={p}
                      storeName={currentStore.name}
                      etaMin={currentStore.deliveryTimeMin}
                      saved={wishlistProductIds.includes(p.id)}
                      quantity={entry?.quantity || 0}
                      cornerLabel={pct > 0 ? `${pct}% OFF` : undefined}
                      onToggleSave={() => toggleWishlist('product', p.id)}
                      onOpen={() => openProduct(p)}
                      onQuickView={() => openQuickView(p)}
                      onAdd={(e) => {
                        flyToBag(e.currentTarget);
                        addToCart(p, p.variants?.[0]?.label, 1);
                      }}
                      onDecrement={() => entry && updateCartQty(entry.id, -1)}
                      onIncrement={() => entry && updateCartQty(entry.id, 1)}
                    />
                  );
                })}
              </div>
            </div>

            {reviews.filter((r) => r.storeId === currentStore.id).length > 0 && (
              <div className="space-y-4 border-t border-[#E8E5F2] pt-8">
                <h2 className="font-display text-lg font-extrabold text-[#191622]">Customer reviews</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  {reviews.filter((r) => r.storeId === currentStore.id).map((r) => (
                    <div key={r.id} className="rounded-2xl border border-[#E8E5F2] bg-white p-5">
                      <p className="text-xs text-[#777386]">{r.customerName} · {r.storeRating}/5</p>
                      <p className="mt-2 text-sm text-[#191622]">{r.comment}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Product Detail View with Image Gallery & Similar Products */}
        {route.view === 'product' && currentProduct && (
          <div className="animate-kiko-in space-y-10">
            <SeoBreadcrumbs
              items={[
                { label: 'Home', onClick: () => setRoute({ view: 'home' }, '/') },
                {
                  label: stores.find((s) => s.id === currentProduct.storeId)?.name || 'Stores',
                  onClick: () => {
                    const st = stores.find((s) => s.id === currentProduct.storeId);
                    if (st) {
                      setRoute({ view: 'store', storeId: st.id }, `/stores/${slugify(st.slug || st.name)}`);
                    } else {
                      setRoute({ view: 'stores' }, '/stores');
                    }
                  },
                },
                { label: currentProduct.name },
              ]}
            />

            <div className="grid gap-8 lg:grid-cols-2">
              <div className="space-y-3">
                <div className="relative aspect-[4/3] overflow-hidden rounded-[26px] border border-[#E8E5F2] bg-white">
                  <KikoImage
                    imageKey={productGalleryFrames[galleryIndex]?.imageKey || currentProduct.imageKey}
                    productName={productGalleryFrames[galleryIndex]?.productName}
                    alt={currentProduct.name}
                    className={`h-full w-full object-cover transition-transform duration-300 ${productGalleryFrames[galleryIndex]?.transform || ''}`}
                  />
                  {discountPercent(currentProduct) > 0 && (
                    <span className="absolute left-4 top-4 rounded-lg bg-[#D9F99D] px-2.5 py-1 font-mono text-xs font-bold text-[#191622]">
                      {discountPercent(currentProduct)}% OFF
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-3">
                  {productGalleryFrames.map((frame, i) => (
                    <button
                      key={frame.label}
                      type="button"
                      onClick={() => setGalleryIndex(i)}
                      className={`overflow-hidden rounded-xl border-2 bg-white transition-all ${galleryIndex === i ? 'border-[#5B21B6] shadow-sm' : 'border-[#E8E5F2] hover:border-[#7C3AED]/40'}`}
                    >
                      <div className="aspect-[16/10] w-full overflow-hidden">
                        <KikoImage
                          imageKey={frame.imageKey}
                          productName={frame.productName}
                          alt={frame.label}
                          className={`h-full w-full object-cover ${frame.transform}`}
                        />
                      </div>
                      <p className="py-1 text-center text-[11px] font-semibold text-[#777386]">{frame.label}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col justify-center rounded-[26px] border border-[#E8E5F2] bg-white p-7 sm:p-10">
                <p className="text-xs font-medium text-[#777386]">
                  {stores.find((s) => s.id === currentProduct.storeId)?.name} · {currentProduct.unitLabel} ·{' '}
                  <span className={currentProduct.inStock ? 'font-semibold text-[#16A34A]' : 'font-semibold text-[#DC2626]'}>
                    {currentProduct.inStock ? `${currentProduct.stockQty} in stock` : 'Out of stock'}
                  </span>
                </p>
                <h1 className="mt-2 font-display text-3xl font-extrabold tracking-[-0.03em] text-[#191622]">
                  {currentProduct.name}
                </h1>
                <p className="mt-3 text-sm leading-relaxed text-[#777386]">{currentProduct.description}</p>

                <div className="mt-5 flex items-baseline gap-3">
                  <span
                    key={selectedVariant || 'base'}
                    className="animate-kiko-price-pop inline-block font-mono text-2xl font-extrabold tabular-nums text-[#191622]"
                  >
                    {formatMoney(
                      currentProduct.price +
                        (currentProduct.variants?.find((v) => v.label === selectedVariant)?.priceDelta ?? 0),
                    )}
                  </span>
                  {currentProduct.mrp > currentProduct.price && (
                    <span className="font-mono text-sm tabular-nums text-[#777386] line-through">
                      {formatMoney(currentProduct.mrp)}
                    </span>
                  )}
                  {discountPercent(currentProduct) > 0 && (
                    <span className="font-mono text-xs font-bold text-[#16A34A]">
                      Save {discountPercent(currentProduct)}%
                    </span>
                  )}
                </div>

                {currentProduct.variants && currentProduct.variants.length > 0 && (
                  <div className="mt-6">
                    <p className="mb-2 text-xs font-bold text-[#191622]">Select pack / option</p>
                    <div className="flex flex-wrap gap-2">
                      {currentProduct.variants.map((v) => (
                        <button
                          key={v.label}
                          type="button"
                          onClick={() => setSelectedVariant(v.label)}
                          className={`rounded-xl border px-4 py-2 text-xs font-bold transition-colors ${selectedVariant === v.label ? 'border-[#5B21B6] bg-[#5B21B6] text-white' : 'border-[#E8E5F2] text-[#191622] hover:border-[#7C3AED]/50'}`}
                        >
                          {v.label}{v.priceDelta > 0 ? ` (+${formatMoney(v.priceDelta)})` : ''}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-7 flex items-center gap-3">
                  <div className="flex items-center rounded-xl border border-[#E8E5F2] px-1">
                    <button type="button" onClick={() => setDetailQty((q) => Math.max(1, q - 1))} className="h-12 w-10 text-lg text-[#5B21B6]">−</button>
                    <span className="min-w-[28px] text-center font-mono text-sm font-bold tabular-nums">{detailQty}</span>
                    <button type="button" onClick={() => setDetailQty((q) => q + 1)} className="h-12 w-10 text-lg text-[#5B21B6]">+</button>
                  </div>
                  <button
                    type="button"
                    disabled={!currentProduct.inStock}
                    onClick={(e) => {
                      flyToBag(e.currentTarget);
                      addToCart(currentProduct, selectedVariant, detailQty);
                    }}
                    className="kiko-btn-glow flex-1 rounded-xl bg-[#5B21B6] py-3.5 text-sm font-bold text-white transition-all hover:bg-[#7C3AED] active:scale-[0.98] disabled:opacity-50"
                  >
                    {currentProduct.inStock ? 'Add to bag' : 'Out of stock'}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleWishlist('product', currentProduct.id)}
                    className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#E8E5F2] text-[#191622] transition-transform hover:bg-[#F8F7FC] active:scale-90"
                    aria-label="Save product"
                  >
                    <Heart
                      key={wishlistProductIds.includes(currentProduct.id) ? 'saved' : 'unsaved'}
                      className={`h-4 w-4 ${wishlistProductIds.includes(currentProduct.id) ? 'animate-kiko-heart fill-[#5B21B6] text-[#5B21B6]' : ''}`}
                    />
                  </button>
                </div>

                {/* Smart actions: Compare, Price Drop Alert, Refill Reminder, Group Cart */}
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setCompareProduct(currentProduct)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8E5F2] bg-[#F8F7FC] px-3 py-2 text-xs font-bold text-[#191622] hover:border-[#5B21B6] hover:text-[#5B21B6]"
                  >
                    <Scale className="h-3.5 w-3.5 text-[#5B21B6]" /> Compare prices
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const target = Math.max(1, Math.round(currentProduct.price * 0.85));
                      setPriceAlert({
                        productId: currentProduct.id,
                        productName: currentProduct.name,
                        imageKey: currentProduct.imageKey,
                        currentPrice: currentProduct.price,
                        targetPrice: target,
                      });
                      toast(`Price alert set at ${formatMoney(target)}!`, 'success');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8E5F2] bg-[#F8F7FC] px-3 py-2 text-xs font-bold text-[#191622] hover:border-[#5B21B6] hover:text-[#5B21B6]"
                  >
                    <Bell className="h-3.5 w-3.5 text-[#5B21B6]" /> Price alert
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      addRefill({
                        productId: currentProduct.id,
                        productName: currentProduct.name,
                        imageKey: currentProduct.imageKey,
                        unitLabel: currentProduct.unitLabel,
                        price: currentProduct.price,
                        cadenceDays: currentProduct.categoryId === 'cat-grocery' || currentProduct.categoryId === 'cat-produce' ? 7 : 30,
                      });
                      toast('Smart refill reminder scheduled!', 'success');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8E5F2] bg-[#F8F7FC] px-3 py-2 text-xs font-bold text-[#191622] hover:border-[#5B21B6] hover:text-[#5B21B6]"
                  >
                    <RefreshCw className="h-3.5 w-3.5 text-[#5B21B6]" /> Refill reminder
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      addItemToGroupCart({
                        productId: currentProduct.id,
                        productName: currentProduct.name,
                        imageKey: currentProduct.imageKey,
                        unitPrice: currentProduct.price,
                        addedBy: user?.name || 'You',
                      });
                      toast('Added to Group Cart!', 'success');
                      setHubTab('group');
                      setHubOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8E5F2] bg-[#F8F7FC] px-3 py-2 text-xs font-bold text-[#191622] hover:border-[#5B21B6] hover:text-[#5B21B6]"
                  >
                    <Users className="h-3.5 w-3.5 text-[#5B21B6]" /> + Group cart
                  </button>
                </div>
              </div>
            </div>

            <CategoryDetailPanels categoryId={currentProduct.categoryId} />

            {similarProducts.length > 0 && renderShelf('Similar products', 'More quick picks from the same aisle and partner stores.', similarProducts)}
          </div>
        )}

        {/* Full Catalog / Search with Price Filter & Recent Searches */}
        {route.view === 'search' && (
          <div className="animate-kiko-in space-y-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h1 className="font-display text-3xl font-extrabold tracking-[-0.03em] text-[#191622]">
                  {searchQuery.trim() ? `“${searchQuery.trim()}”` : 'Browse everything'}
                </h1>
                <p className="text-sm text-[#777386]">{filteredProducts.length} items ready across partner stores</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {recentSearches.slice(0, 4).map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => setSearchQuery(term)}
                    className="rounded-xl border border-[#E8E5F2] bg-white px-3 py-1.5 text-xs font-semibold text-[#777386] hover:border-[#7C3AED] hover:text-[#5B21B6]"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-4 rounded-2xl border border-[#E8E5F2] bg-white p-4">
              <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setSearchCategory('ALL')}
                  className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${searchCategory === 'ALL' ? 'bg-[#5B21B6] text-white' : 'bg-[#F8F7FC] text-[#777386] hover:text-[#191622]'}`}
                >
                  All
                </button>
                {categories.filter((c) => c.slug !== 'parcel').map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSearchCategory(c.id)}
                    className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${searchCategory === c.id ? 'bg-[#5B21B6] text-white' : 'bg-[#F8F7FC] text-[#777386] hover:text-[#191622]'}`}
                  >
                    {c.name}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E8E5F2] pt-3 text-xs">
                <div className="flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => setVegOnly((v) => !v)}
                    className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 font-bold ${vegOnly ? 'border-[#16A34A] bg-[#16A34A]/5 text-[#16A34A]' : 'border-[#E8E5F2] bg-[#F8F7FC] text-[#777386]'}`}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" /> Veg only
                  </button>
                  <label className="flex items-center gap-2 font-semibold text-[#777386]">
                    <span>Max price: <span className="font-mono text-[#191622]">{formatMoney(maxPrice)}</span></span>
                    <input
                      type="range"
                      min={50}
                      max={Math.max(500, maxCatalogPrice)}
                      step={50}
                      value={Math.min(maxPrice, Math.max(500, maxCatalogPrice))}
                      onChange={(e) => setMaxPrice(Number(e.target.value))}
                      className="w-28 accent-[#5B21B6]"
                    />
                  </label>
                </div>

                <div className="flex items-center gap-1.5 rounded-xl border border-[#E8E5F2] bg-[#F8F7FC] px-3 py-1.5 focus-within:border-[#7C3AED]">
                  <ArrowUpDown className="h-3.5 w-3.5 text-[#5B21B6]" />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                    className="bg-transparent font-bold text-[#191622] outline-none"
                  >
                    <option value="popular">Most popular</option>
                    <option value="discount">Biggest discount</option>
                    <option value="priceLow">Price: Low to high</option>
                    <option value="priceHigh">Price: High to low</option>
                  </select>
                </div>
              </div>
            </div>

            {filteredProducts.length === 0 ? (
              <div className="rounded-2xl border border-[#E8E5F2] bg-white p-12 text-center text-sm text-[#777386]">
                No items match your current filters. Try raising the max price or clearing your search.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {filteredProducts.map((p) => {
                  const st = stores.find((s) => s.id === p.storeId);
                  const entry = getCartEntry(p);
                  const pct = discountPercent(p);
                  return (
                    <QuickCommerceCard
                      key={p.id}
                      product={p}
                      storeName={st?.name || ''}
                      etaMin={st?.deliveryTimeMin || 15}
                      saved={wishlistProductIds.includes(p.id)}
                      quantity={entry?.quantity || 0}
                      cornerLabel={pct > 0 ? `${pct}% OFF` : undefined}
                      onToggleSave={() => toggleWishlist('product', p.id)}
                      onOpen={() => openProduct(p)}
                      onQuickView={() => openQuickView(p)}
                      onAdd={(e) => {
                        flyToBag(e.currentTarget);
                        addToCart(p, p.variants?.[0]?.label, 1);
                      }}
                      onDecrement={() => entry && updateCartQty(entry.id, -1)}
                      onIncrement={() => entry && updateCartQty(entry.id, 1)}
                    />
                  );
                })}
              </div>
            )}
          </div>
        )}

        {route.view === 'checkout' && (
          <CheckoutView
            onBack={() => setRoute({ view: 'home' })}
            onOrderConfirmed={(ord) => setRoute({ view: 'tracking', orderId: ord.id })}
          />
        )}

        {route.view === 'tracking' && trackedOrder && (
          <LiveTrackingView order={trackedOrder} onBack={() => setRoute({ view: 'orders' })} />
        )}

        {route.view === 'tracking' && !trackedOrder && (
          <div className="rounded-2xl border border-[#E8E5F2] bg-white p-12 text-center">
            <p className="text-sm text-[#777386]">Order not found or signed out.</p>
            <button type="button" onClick={() => setRoute({ view: 'orders' })} className="mt-4 rounded-xl bg-[#5B21B6] px-5 py-2.5 text-xs font-bold text-white">
              View orders
            </button>
          </div>
        )}

        {route.view === 'orders' && (
          <OrdersHistoryView
            onSelectOrder={(ord) => setRoute({ view: 'tracking', orderId: ord.id })}
            onBrowse={() => setRoute({ view: 'home' })}
          />
        )}

        {route.view === 'wishlist' && (
          <WishlistView
            onSelectStore={(storeId) => setRoute({ view: 'store', storeId })}
            onSelectProduct={(productId) => {
              const p = products.find((x) => x.id === productId);
              if (p) openProduct(p);
            }}
          />
        )}

        {route.view === 'notifications' && (
          <NotificationsView onOpenOrder={(orderId) => setRoute({ view: 'tracking', orderId })} />
        )}

        {route.view === 'profile' && <ProfileAndSupportView onShowTour={() => setShowOnboarding(true)} />}

        {route.view === 'parcel' && (
          <ParcelBookingView
            onBack={() => setRoute({ view: 'home' }, '/')}
            onBooked={(order) => setRoute({ view: 'tracking', orderId: order.id })}
          />
        )}

        {route.view === 'stores' && (
          <AllStoresPage
            stores={stores}
            onHome={() => setRoute({ view: 'home' }, '/')}
            onSelectStore={(storeId) => {
              const st = stores.find((s) => s.id === storeId);
              setRoute({ view: 'store', storeId }, st ? `/stores/${slugify(st.slug || st.name)}` : '/stores');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {route.view === 'about' && (
          <AboutPage
            onHome={() => setRoute({ view: 'home' }, '/')}
            onStores={() => setRoute({ view: 'categories' }, '/categories')}
          />
        )}

        {route.view === 'contact' && (
          <ContactPage
            supportEmail={settings.supportEmail || 'support@kiko.delivery'}
            supportPhone={settings.supportPhone || '+91 93630 64319'}
            onHome={() => setRoute({ view: 'home' }, '/')}
            onProfileSupport={() => setRoute({ view: 'profile' }, '/account')}
          />
        )}

        {route.view === 'notFound' && (
          <NotFoundPage
            onHome={() => setRoute({ view: 'home' }, '/')}
            onSearch={() => setRoute({ view: 'search' }, '/search')}
          />
        )}
      </main>

      {/* FLOATING CREATIVE PURPLE & LIME BAG DOCK */}
      {cartCount > 0 && route.view !== 'checkout' && !cartOpen && (() => {
        const freeTarget = settings.freeDeliveryThreshold ?? 499;
        const pct = Math.min(100, Math.round((cartSubtotal / Math.max(1, freeTarget)) * 100));
        const freeUnlocked = cartSubtotal >= freeTarget;
        const previewItems = cartItems.slice(0, 3);
        return (
          <div className="animate-kiko-dock fixed bottom-[76px] left-3 right-3 z-40 mx-auto max-w-[540px] md:bottom-6">
            {/* Soft breathing violet-lime aura behind the dock */}
            <div
              aria-hidden="true"
              className="animate-kiko-dock-glow pointer-events-none absolute -inset-1.5 rounded-[28px] bg-gradient-to-r from-[#7C3AED]/55 via-[#5B21B6]/40 to-[#D9F99D]/55 blur-xl"
            />

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="group relative flex w-full flex-col overflow-hidden rounded-[22px] border border-white/20 bg-gradient-to-r from-[#2E1065] via-[#5B21B6] to-[#6D28D9] text-left text-white shadow-[0_22px_48px_-12px_rgba(76,29,149,0.68),inset_0_1px_0_rgba(255,255,255,0.22)] transition-transform duration-300 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.985]"
            >
              {/* Slim live free-delivery progress ribbon along top edge */}
              <div className="h-[3.5px] w-full bg-white/10">
                <div
                  className={`kiko-bar-shine h-full transition-all duration-500 ease-out ${
                    freeUnlocked
                      ? 'bg-gradient-to-r from-[#4ADE80] via-[#D9F99D] to-[#4ADE80]'
                      : 'bg-gradient-to-r from-[#D9F99D] via-[#FDE047] to-[#D9F99D]'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>

              <div className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 sm:px-4 sm:py-3">
                {/* Left: Overlapping Mini Product Thumbnails + Popping Counter */}
                <div className="flex min-w-0 items-center gap-3">
                  <div className="relative flex shrink-0 items-center">
                    <div className="flex -space-x-3">
                      {previewItems.map((item, idx) => (
                        <div
                          key={`${item.id}-${item.quantity}`}
                          className="animate-kiko-thumb-pop relative h-10 w-10 overflow-hidden rounded-xl border-2 border-white/90 bg-white shadow-md"
                          style={{
                            zIndex: 10 - idx,
                            animationDelay: `${idx * 45}ms`,
                          }}
                        >
                          <KikoImage
                            imageKey={item.imageKey}
                            alt={item.productName}
                            className="h-full w-full object-cover"
                          />
                        </div>
                      ))}
                    </div>
                    <span
                      key={cartCount}
                      className="animate-kiko-bounce relative z-20 -ml-2 -mt-6 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#D9F99D] px-1 font-mono text-[10px] font-black tabular-nums text-[#191622] shadow-md ring-2 ring-[#3B0764]"
                    >
                      {cartCount}
                    </span>
                  </div>

                  {/* Center: Animated Total + Store + Free Delivery Hint */}
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span
                        key={cartSubtotal}
                        className="animate-kiko-price-pop font-mono text-base font-extrabold tabular-nums tracking-tight text-white"
                      >
                        {formatMoney(cartSubtotal)}
                      </span>
                      <span className="hidden text-[10px] font-bold text-[#D9F99D] sm:inline">
                        {cartCount} {cartCount === 1 ? 'item' : 'items'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] leading-tight text-white/80">
                      <span className="truncate max-w-[115px] sm:max-w-[150px] font-medium">
                        {cartStoreName}
                      </span>
                      <span className="text-white/35">·</span>
                      {freeUnlocked ? (
                        <span className="inline-flex shrink-0 items-center gap-0.5 font-bold text-[#D9F99D]">
                          <Sparkles className="h-3 w-3" /> Free delivery
                        </span>
                      ) : (
                        <span className="shrink-0 font-semibold text-[#FDE047]">
                          +{formatMoney(freeTarget - cartSubtotal)} free
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right: Shimmering Electric Lime CTA Pill */}
                <span className="kiko-pill-shine flex shrink-0 items-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#D9F99D] via-[#ECFCCB] to-[#BEF264] px-3.5 py-2.5 text-xs font-extrabold text-[#191622] shadow-[0_8px_20px_-6px_rgba(217,249,157,0.6)] transition-all duration-200 group-hover:scale-[1.04] sm:px-4">
                  <ShoppingBag
                    key={`bag-icon-${cartCount}`}
                    className="animate-kiko-bag-wiggle h-3.5 w-3.5 shrink-0 text-[#3B0764] transition-transform duration-200 group-hover:-rotate-12"
                  />
                  <span className="whitespace-nowrap">View bag</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
                </span>
              </div>
            </button>
          </div>
        );
      })()}

      {/* Smooth Back-to-Top Floating Button */}
      {showScrollTop && !cartOpen && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Scroll back to top"
          className="animate-kiko-modal fixed bottom-24 right-4 z-30 flex h-10 w-10 items-center justify-center rounded-full border border-[#E8E5F2] bg-white/95 text-[#5B21B6] shadow-lg backdrop-blur-sm transition-all hover:-translate-y-1 hover:bg-[#5B21B6] hover:text-white sm:bottom-24 sm:right-6"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      )}

      {/* Mobile Bottom Tab Bar: Home, Categories, Search, Orders, Profile */}
      <nav
        aria-label="Customer navigation"
        className="fixed bottom-0 left-0 right-0 z-40 grid h-16 grid-cols-5 border-t border-[#E8E5F2] bg-white/95 backdrop-blur-md md:hidden"
      >
        {[
          { id: 'home' as const, label: 'Home', icon: Home },
          { id: 'categories' as const, label: 'Categories', icon: Grid },
          { id: 'search' as const, label: 'Search', icon: Search },
          { id: 'orders' as const, label: 'Orders', icon: Package },
          { id: 'profile' as const, label: 'Profile', icon: UserIcon },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = route.view === tab.id || (tab.id === 'categories' && route.view === 'category');
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setRoute({ view: tab.id })}
              className={`relative flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition-colors ${active ? 'text-[#5B21B6]' : 'text-[#777386]'}`}
            >
              {active && (
                <span className="animate-kiko-modal absolute top-0 h-0.5 w-8 rounded-full bg-[#5B21B6]" aria-hidden="true" />
              )}
              <Icon className={`h-5 w-5 transition-transform ${active ? 'scale-105' : ''}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Product Quick-View Sheet Modal */}
      {quickViewProduct && (() => {
        const qvStore = stores.find((s) => s.id === quickViewProduct.storeId);
        const variantDelta = quickViewProduct.variants?.find((v) => v.label === quickViewVariant)?.priceDelta ?? 0;
        const unitPrice = quickViewProduct.price + variantDelta;
        return (
          <div
            className="animate-kiko-backdrop fixed inset-0 z-50 flex items-end justify-center bg-[#191622]/50 p-0 backdrop-blur-[3px] sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label={quickViewProduct.name}
            onClick={(e) => {
              if (e.target === e.currentTarget) setQuickViewProduct(null);
            }}
          >
            <div className="animate-kiko-modal relative grid w-full max-w-2xl overflow-hidden rounded-t-[28px] bg-white shadow-2xl sm:grid-cols-[0.95fr_1.05fr] sm:rounded-[28px]">
              <button
                type="button"
                onClick={() => setQuickViewProduct(null)}
                className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-[#191622] shadow-md transition-transform hover:scale-105"
                aria-label="Close quick view"
              >
                <X className="h-4 w-4" />
              </button>
              <div className="relative aspect-[4/3] w-full bg-[#F8F7FC] sm:aspect-auto sm:h-full">
                <KikoImage imageKey={quickViewProduct.imageKey} alt={quickViewProduct.name} className="h-full w-full object-cover" />
                {discountPercent(quickViewProduct) > 0 && (
                  <span className="absolute left-3 top-3 rounded-lg bg-[#D9F99D] px-2.5 py-1 font-mono text-[11px] font-extrabold text-[#191622]">
                    {discountPercent(quickViewProduct)}% OFF
                  </span>
                )}
              </div>
              <div className="flex flex-col p-6">
                <p className="text-xs font-semibold text-[#777386]">
                  {qvStore?.name} · {quickViewProduct.unitLabel} ·{' '}
                  <span className="text-[#16A34A]">{qvStore?.deliveryTimeMin || 15} min</span>
                </p>
                <h3 className="mt-1.5 font-display text-xl font-extrabold text-[#191622]">
                  {quickViewProduct.name}
                </h3>
                <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[#777386]">
                  {quickViewProduct.description}
                </p>
                <div className="mt-4 flex items-baseline gap-2.5">
                  <span key={quickViewVariant || 'base'} className="animate-kiko-price-pop font-mono text-2xl font-extrabold tabular-nums text-[#191622]">
                    {formatMoney(unitPrice)}
                  </span>
                  {quickViewProduct.mrp > quickViewProduct.price && (
                    <span className="font-mono text-xs text-[#777386] line-through">
                      {formatMoney(quickViewProduct.mrp)}
                    </span>
                  )}
                </div>
                {quickViewProduct.variants && quickViewProduct.variants.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {quickViewProduct.variants.map((v) => (
                      <button
                        key={v.label}
                        type="button"
                        onClick={() => setQuickViewVariant(v.label)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${quickViewVariant === v.label ? 'border-[#5B21B6] bg-[#5B21B6] text-white' : 'border-[#E8E5F2] text-[#191622] hover:border-[#7C3AED]'}`}
                      >
                        {v.label}{v.priceDelta > 0 ? ` (+${formatMoney(v.priceDelta)})` : ''}
                      </button>
                    ))}
                  </div>
                )}
                <div className="mt-5 flex items-center gap-2.5">
                  <div className="flex items-center rounded-xl border border-[#E8E5F2]">
                    <button type="button" onClick={() => setQuickViewQty((q) => Math.max(1, q - 1))} className="h-11 w-9 text-base text-[#5B21B6]">−</button>
                    <span className="min-w-[24px] text-center font-mono text-xs font-bold tabular-nums">{quickViewQty}</span>
                    <button type="button" onClick={() => setQuickViewQty((q) => q + 1)} className="h-11 w-9 text-base text-[#5B21B6]">+</button>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      flyToBag(e.currentTarget);
                      addToCart(quickViewProduct, quickViewVariant, quickViewQty);
                      window.setTimeout(() => setQuickViewProduct(null), 220);
                    }}
                    className="kiko-btn-glow flex-1 rounded-xl bg-[#5B21B6] py-3 text-xs font-bold text-white hover:bg-[#7C3AED]"
                  >
                    {t.addToBag} · {formatMoney(unitPrice * quickViewQty)}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const prod = quickViewProduct;
                    setQuickViewProduct(null);
                    openProduct(prod);
                  }}
                  className="mt-3 text-center text-xs font-bold text-[#5B21B6] hover:text-[#7C3AED]"
                >
                  View full details →
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Customer Innovation Modals & Smart Hub */}
      <AiAssistantModal
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        onSelectProduct={openProduct}
      />
      <VisualSearchModal
        open={visualSearchOpen}
        onClose={() => setVisualSearchOpen(false)}
        onSelectProduct={openProduct}
        onApplyQuery={(q) => {
          setSearchQuery(q);
          recordSearch(q);
          setRoute({ view: 'search' });
        }}
      />
      <PriceCompareModal
        product={compareProduct}
        onClose={() => setCompareProduct(null)}
        onSelectProduct={openProduct}
      />
      <CustomerHubDrawer
        open={hubOpen}
        initialTab={hubTab}
        onClose={() => setHubOpen(false)}
      />
    </div>
  );
}

// Smooth quick-commerce ADD -> - [qty] + stepper
function StepperControl({
  quantity,
  inStock,
  onAdd,
  onDecrement,
  onIncrement,
  compact = false,
}: {
  quantity: number;
  inStock: boolean;
  onAdd: (e: ReactMouseEvent<HTMLButtonElement>) => void;
  onDecrement: () => void;
  onIncrement: () => void;
  compact?: boolean;
}) {
  if (!inStock) {
    return <span className="shrink-0 text-[11px] font-semibold text-[#777386]">Sold out</span>;
  }
  if (quantity > 0) {
    return (
      <div className="animate-kiko-check inline-flex shrink-0 items-center rounded-xl bg-[#5B21B6] text-white shadow-md shadow-[#5B21B6]/20">
        <button
          type="button"
          onClick={onDecrement}
          className={`flex items-center justify-center rounded-l-xl transition-all hover:bg-[#7C3AED] active:scale-90 ${compact ? 'h-8 w-7' : 'h-9 w-8'}`}
          aria-label="Decrease quantity"
        >
          <Minus className="h-3 w-3" />
        </button>
        <span
          key={quantity}
          className="animate-kiko-bounce min-w-[22px] text-center font-mono text-xs font-extrabold tabular-nums"
        >
          {quantity}
        </span>
        <button
          type="button"
          onClick={(e) => {
            flyToBag(e.currentTarget);
            onIncrement();
          }}
          className={`flex items-center justify-center rounded-r-xl transition-all hover:bg-[#7C3AED] active:scale-90 ${compact ? 'h-8 w-7' : 'h-9 w-8'}`}
          aria-label="Increase quantity"
        >
          <Plus className="h-3 w-3" />
        </button>
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={onAdd}
      className={`kiko-btn-glow inline-flex shrink-0 items-center justify-center gap-1 rounded-xl border border-[#5B21B6]/35 bg-[#5B21B6]/5 font-extrabold uppercase tracking-wide text-[#5B21B6] hover:border-[#5B21B6] hover:bg-[#5B21B6] hover:text-white ${compact ? 'px-3 py-1.5 text-[11px]' : 'px-4 py-2 text-xs'}`}
    >
      <Plus className="h-3 w-3" strokeWidth={2.75} />
      <span>ADD</span>
    </button>
  );
}

// Zepto-inspired quick-commerce rounded product card
function QuickCommerceCard({
  product,
  storeName,
  etaMin,
  saved,
  quantity,
  cornerLabel,
  onToggleSave,
  onOpen,
  onQuickView,
  onAdd,
  onDecrement,
  onIncrement,
}: {
  product: Product;
  storeName: string;
  etaMin: number;
  saved: boolean;
  quantity: number;
  cornerLabel?: string;
  onToggleSave: () => void;
  onOpen: () => void;
  onQuickView?: () => void;
  onAdd: (e: ReactMouseEvent<HTMLButtonElement>) => void;
  onDecrement: () => void;
  onIncrement: () => void;
}) {
  const savings = product.mrp > product.price ? product.mrp - product.price : 0;
  return (
    <div
      className={`kiko-card-lift group flex h-full flex-col overflow-hidden rounded-[22px] border bg-white transition-all ${
        quantity > 0 ? 'kiko-in-bag' : 'border-[#E8E5F2]'
      }`}
    >
      <div className="kiko-photo-shine relative aspect-[4/3] w-full overflow-hidden bg-[#F8F7FC]">
        <button type="button" onClick={onOpen} className="block h-full w-full">
          <KikoImage
            imageKey={product.imageKey}
            alt={product.name}
            className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.09]"
          />
        </button>
        {cornerLabel && (
          <span
            className={`absolute left-2.5 top-2.5 rounded-lg px-2.5 py-0.5 font-mono text-[10px] font-extrabold tracking-tight shadow-sm transition-transform duration-300 group-hover:scale-105 ${
              cornerLabel.includes('OFF')
                ? 'bg-[#D9F99D] text-[#191622]'
                : cornerLabel === 'New'
                  ? 'bg-[#FDE047] text-[#191622]'
                  : 'bg-[#5B21B6] text-white'
            }`}
          >
            {cornerLabel}
          </span>
        )}
        <div className="absolute right-2.5 top-2.5 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={onToggleSave}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-[#191622] shadow-sm transition-transform duration-200 hover:scale-110 active:scale-90"
            aria-label={`Save ${product.name}`}
          >
            <Heart
              key={saved ? 'saved' : 'unsaved'}
              className={`h-3.5 w-3.5 ${saved ? 'animate-kiko-heart fill-[#5B21B6] text-[#5B21B6]' : ''}`}
            />
          </button>
          {onQuickView && (
            <button
              type="button"
              onClick={onQuickView}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-[#5B21B6] opacity-90 shadow-sm transition-all duration-200 hover:scale-110 hover:opacity-100 active:scale-90 sm:opacity-0 sm:group-hover:opacity-100"
              aria-label={`Quick view ${product.name}`}
              title="Quick view"
            >
              <Eye className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-3.5 sm:p-4">
        <p className="flex items-center gap-1.5 truncate text-[11px] font-medium text-[#777386]">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3 text-[#5B21B6]" /> {etaMin}m
          </span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{product.unitLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-0.5 font-semibold text-[#16A34A]">
            <Star className="h-2.5 w-2.5 fill-current" /> {product.rating.toFixed(1)}
          </span>
        </p>
        <button
          type="button"
          onClick={onOpen}
          className="mt-1 line-clamp-2 text-left font-display text-sm font-extrabold leading-snug tracking-tight text-[#191622] hover:text-[#5B21B6]"
        >
          {product.name}
        </button>
        <p className="mt-0.5 truncate text-[11px] text-[#777386]">{storeName}</p>

        <div className="mt-auto flex items-end justify-between gap-2 pt-3.5">
          <div className="flex flex-col leading-tight">
            {savings > 0 && (
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[10px] tabular-nums text-[#777386] line-through">
                  {formatMoney(product.mrp)}
                </span>
                <span className="font-mono text-[9px] font-bold text-[#16A34A]">
                  Save {formatMoney(savings)}
                </span>
              </div>
            )}
            <span className="font-mono text-sm font-extrabold tabular-nums text-[#191622]">
              {formatMoney(product.price)}
            </span>
          </div>
          <StepperControl
            quantity={quantity}
            inStock={product.inStock}
            onAdd={onAdd}
            onDecrement={onDecrement}
            onIncrement={onIncrement}
            compact
          />
        </div>
      </div>
    </div>
  );
}

// Lightweight viewport scroll-reveal section wrapper
function RevealSection({ children, className = '' }: { children: ReactNode; className?: string }) {
  const { ref, visible } = useScrollReveal<HTMLElement>();
  return (
    <section ref={ref} className={`kiko-reveal ${visible ? 'is-visible' : ''} ${className}`}>
      {children}
    </section>
  );
}
