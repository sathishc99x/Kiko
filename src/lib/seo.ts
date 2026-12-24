import { useEffect } from 'react';
import type { Category, Product, StoreProfile } from '../shared/types.ts';

export const KIKO_SITE_NAME = 'KIKO';
export const KIKO_OG_IMAGE_PATH = '/src/assets/images/kiko_og_share_1798021146820.jpg';
export const KIKO_DEFAULT_MARKET = 'Chennai, Tamil Nadu, India';

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function getCanonicalBase(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return '';
}

export function buildCanonicalUrl(path: string): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${getCanonicalBase()}${clean}`;
}

export interface SeoPageConfig {
  title: string;
  description: string;
  keywords?: string;
  path: string;
  ogType?: 'website' | 'product' | 'article';
  image?: string;
  noindex?: boolean;
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>;
}

export const SEO_STATIC_PAGES: Record<string, Omit<SeoPageConfig, 'jsonLd'>> = {
  home: {
    title: 'KIKO – Food, Grocery & Online Shopping Delivery in Chennai',
    description:
      'Order food, groceries, fruits, pharmacy essentials and everyday products with KIKO. Discover convenient local shopping and fast delivery in Chennai.',
    keywords:
      'KIKO delivery, Online delivery Chennai, Grocery delivery Chennai, Food delivery Chennai, Online shopping Chennai, Quick commerce Chennai',
    path: '/',
    ogType: 'website',
  },
  food: {
    title: 'Food Delivery in Chennai | Order Online with KIKO',
    description:
      'Discover local restaurants and order your favourite meals through KIKO. Browse menus and enjoy convenient food delivery in Chennai.',
    keywords: 'Food delivery Chennai, order food online Chennai, KIKO food delivery',
    path: '/food',
    ogType: 'website',
  },
  groceries: {
    title: 'Online Grocery Delivery in Chennai | KIKO',
    description:
      'Shop groceries, fruits, vegetables and daily essentials online with KIKO. Explore products from local stores in Chennai.',
    keywords: 'Grocery delivery Chennai, fruits and vegetables Chennai, daily essentials delivery Chennai',
    path: '/groceries',
    ogType: 'website',
  },
  pharmacy: {
    title: 'Pharmacy & Healthcare Essentials Delivery | KIKO',
    description:
      'Explore pharmacy and healthcare essentials through KIKO. Product availability and prescription requirements apply.',
    keywords: 'Pharmacy delivery Chennai, healthcare essentials online, KIKO pharmacy',
    path: '/pharmacy',
    ogType: 'website',
  },
  electronics: {
    title: 'Electronics & Accessories Online | KIKO Chennai',
    description:
      'Discover electronics, gadgets and accessories from participating local stores with KIKO.',
    keywords: 'Electronics online Chennai, accessories delivery Chennai, KIKO electronics',
    path: '/electronics',
    ogType: 'website',
  },
  localShopping: {
    title: 'Local Shopping & Store Delivery in Chennai | KIKO',
    description:
      'Discover nearby participating stores and shop local products with KIKO.',
    keywords: 'Local shopping Chennai, local store delivery Chennai, KIKO local shops',
    path: '/local-shopping',
    ogType: 'website',
  },
  stores: {
    title: 'Participating Local Stores in Chennai | KIKO',
    description:
      'Browse local restaurants, grocers, pharmacies, and specialty stores delivering across Chennai with KIKO.',
    path: '/stores',
    ogType: 'website',
  },
  about: {
    title: 'About KIKO | Your Local Multi-Category Delivery Platform',
    description:
      'Learn about KIKO, our multi-category shopping platform connecting customers with local stores and delivery partners.',
    path: '/about',
    ogType: 'article',
  },
  contact: {
    title: 'Contact KIKO | Customer Support & Assistance',
    description:
      'Contact KIKO for order assistance, delivery enquiries, store partnerships and customer support.',
    path: '/contact',
    ogType: 'article',
  },
  notFound: {
    title: 'Page Not Found | KIKO',
    description:
      'The page you requested could not be found. Continue browsing food, groceries, pharmacy, and local stores on KIKO.',
    path: '/404',
    noindex: true,
  },
};

export function buildOrganizationSchema(): Record<string, unknown> {
  const url = buildCanonicalUrl('/');
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: KIKO_SITE_NAME,
    url,
    description: 'Everything You Need. Delivered. Multi-category local shopping, food, grocery, pharmacy, electronics, and parcel delivery platform serving Chennai.',
    areaServed: {
      '@type': 'City',
      name: 'Chennai',
      containedInPlace: { '@type': 'AdministrativeArea', name: 'Tamil Nadu' },
    },
  };
}

export function buildWebSiteSchema(): Record<string, unknown> {
  const url = buildCanonicalUrl('/');
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: KIKO_SITE_NAME,
    url,
    potentialAction: {
      '@type': 'SearchAction',
      target: `${url}?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };
}

export function buildWebPageSchema(config: Pick<SeoPageConfig, 'title' | 'description' | 'path'>): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: config.title,
    description: config.description,
    url: buildCanonicalUrl(config.path),
    isPartOf: {
      '@type': 'WebSite',
      name: KIKO_SITE_NAME,
      url: buildCanonicalUrl('/'),
    },
  };
}

export function buildBreadcrumbSchema(items: { name: string; path: string }[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: buildCanonicalUrl(item.path),
    })),
  };
}

export function buildProductSchema(product: Product, store?: StoreProfile): Record<string, unknown> {
  const productUrl = buildCanonicalUrl(`/products/${slugify(product.name)}`);
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    sku: product.id,
    brand: store ? { '@type': 'Brand', name: store.name } : undefined,
    offers: {
      '@type': 'Offer',
      url: productUrl,
      priceCurrency: 'INR',
      price: product.price.toFixed(2),
      availability: product.inStock
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
      seller: store ? { '@type': 'Organization', name: store.name } : { '@type': 'Organization', name: KIKO_SITE_NAME },
    },
  };
}

export function buildStoreSchema(store: StoreProfile): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: store.name,
    description: store.description,
    url: buildCanonicalUrl(`/stores/${slugify(store.slug || store.name)}`),
    address: {
      '@type': 'PostalAddress',
      streetAddress: store.address,
    },
  };
}

export function getCategoryRouteSlug(category: Category): string {
  switch (category.slug) {
    case 'food':
      return '/food';
    case 'grocery':
      return '/groceries';
    case 'pharmacy':
      return '/pharmacy';
    case 'electronics':
      return '/electronics';
    case 'shopping':
      return '/local-shopping';
    default:
      return `/categories/${slugify(category.slug || category.name)}`;
  }
}

export function getCategorySeo(category: Category): Omit<SeoPageConfig, 'jsonLd'> {
  if (category.slug === 'food') return SEO_STATIC_PAGES.food;
  if (category.slug === 'grocery') return SEO_STATIC_PAGES.groceries;
  if (category.slug === 'pharmacy') return SEO_STATIC_PAGES.pharmacy;
  if (category.slug === 'electronics') return SEO_STATIC_PAGES.electronics;
  if (category.slug === 'shopping') return SEO_STATIC_PAGES.localShopping;
  return {
    title: `${category.name} Delivery in Chennai | KIKO`,
    description: `${category.description} Explore ${category.name.toLowerCase()} from participating stores on KIKO.`,
    path: getCategoryRouteSlug(category),
    ogType: 'website',
  };
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  let link = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export function useSeoHead(config: SeoPageConfig) {
  useEffect(() => {
    const canonical = buildCanonicalUrl(config.path);
    const ogImage = config.image
      ? config.image.startsWith('http')
        ? config.image
        : buildCanonicalUrl(config.image)
      : buildCanonicalUrl(KIKO_OG_IMAGE_PATH);

    document.title = config.title;
    upsertMeta('name', 'description', config.description);
    if (config.keywords) {
      upsertMeta('name', 'keywords', config.keywords);
    }
    upsertMeta('name', 'robots', config.noindex ? 'noindex, nofollow' : 'index, follow');

    upsertCanonical(canonical);

    // Open Graph
    upsertMeta('property', 'og:type', config.ogType || 'website');
    upsertMeta('property', 'og:title', config.title);
    upsertMeta('property', 'og:description', config.description);
    upsertMeta('property', 'og:url', canonical);
    upsertMeta('property', 'og:image', ogImage);
    upsertMeta('property', 'og:site_name', KIKO_SITE_NAME);

    // Twitter / X Card
    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', config.title);
    upsertMeta('name', 'twitter:description', config.description);
    upsertMeta('name', 'twitter:image', ogImage);

    // Dynamic JSON-LD structured data (clean replacement per route)
    document.querySelectorAll('script[data-kiko-jsonld="dynamic"]').forEach((n) => n.remove());
    if (config.jsonLd) {
      const list = Array.isArray(config.jsonLd) ? config.jsonLd : [config.jsonLd];
      list.forEach((entry) => {
        const script = document.createElement('script');
        script.type = 'application/ld+json';
        script.setAttribute('data-kiko-jsonld', 'dynamic');
        script.textContent = JSON.stringify(entry);
        document.head.appendChild(script);
      });
    }
  }, [config.title, config.description, config.keywords, config.path, config.ogType, config.image, config.noindex, config.jsonLd]);
}

// Track optional GA4 conversion events only when analytics is configured
export function trackSeoEvent(eventName: string, params?: Record<string, unknown>) {
  const win = window as Window & { gtag?: (...args: unknown[]) => void; dataLayer?: unknown[] };
  if (typeof win.gtag === 'function') {
    win.gtag('event', eventName, params || {});
  } else if (Array.isArray(win.dataLayer)) {
    win.dataLayer.push({ event: eventName, ...(params || {}) });
  }
}
