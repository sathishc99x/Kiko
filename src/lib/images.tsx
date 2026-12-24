import { useState } from 'react';
import {
  Apple,
  BookOpen,
  Gift,
  Headphones,
  HeartPulse,
  Home,
  Package,
  PawPrint,
  Shirt,
  ShoppingBag,
  ShoppingBasket,
  Sparkles,
  Utensils,
} from 'lucide-react';

export const KIKO_IMAGE_PATHS = {
  hero: '/src/assets/images/kiko_hero_delivery_1798017896393.jpg',
  food: '/src/assets/images/kiko_cat_food_1798017898986.jpg',
  grocery: '/src/assets/images/kiko_cat_grocery_1798017899417.jpg',
  produce: '/src/assets/images/kiko_cat_produce_1798019989631.jpg',
  pharmacy: '/src/assets/images/kiko_cat_pharmacy_1798017898488.jpg',
  electronics: '/src/assets/images/kiko_cat_electronics_1798017900247.jpg',
  beauty: '/src/assets/images/kiko_cat_beauty_1798019989544.jpg',
  fashion: '/src/assets/images/kiko_cat_fashion_1798019990666.jpg',
  parcel: '/src/assets/images/kiko_cat_parcel_1798017899468.jpg',
  shopping: '/src/assets/images/kiko_cat_shopping_1798022164323.jpg',
  home: '/src/assets/images/kiko_cat_home_1798031890591.jpg',
  pets: '/src/assets/images/kiko_cat_pets_1798031890646.jpg',
  gifts: '/src/assets/images/kiko_cat_gifts_1798031891365.jpg',
  books: '/src/assets/images/kiko_cat_books_1798031891227.jpg',
} as const;

// Individual product photography mapped by product name for realistic catalog cards
const PRODUCT_IMAGE_MAP: Record<string, string> = {
  'truffle margherita pizza': '/src/assets/images/kiko_prod_pizza_1798022162936.jpg',
  'salmon avocado poke bowl': '/src/assets/images/kiko_prod_poke_1798022163388.jpg',
  'roasted garlic rosemary focaccia': '/src/assets/images/kiko_prod_focaccia_1798029018669.jpg',
  'charred broccolini & burrata': '/src/assets/images/kiko_prod_burrata_1798029019033.jpg',
  'country artisan sourdough loaf': '/src/assets/images/kiko_prod_sourdough_1798022163445.jpg',
  'pasture-raised whole milk': '/src/assets/images/kiko_prod_milk_1798022162188.jpg',
  'organic heirloom produce box': '/src/assets/images/kiko_prod_produce_box_1798029019088.jpg',
  'nilgiri fresh strawberries': '/src/assets/images/kiko_prod_strawberries_1798022162154.jpg',
  'sweet california strawberries': '/src/assets/images/kiko_prod_strawberries_1798022162154.jpg',
  'honey alphonso mango duo': '/src/assets/images/kiko_prod_mangoes_1798022187048.jpg',
  'crisp baby spinach & red cabbage': '/src/assets/images/kiko_prod_spinach_cabbage_1798029113533.jpg',
  'heirloom tomato & zesty lime medley': '/src/assets/images/kiko_prod_tomato_lime_1798029113820.jpg',
  'daily immune vitamin d3 + zinc': '/src/assets/images/kiko_prod_vitamins_1798029018967.jpg',
  'calm eucalyptus herbal tea tin': '/src/assets/images/kiko_prod_tea_tin_1798029018188.jpg',
  'compact home first-aid kit': '/src/assets/images/kiko_prod_firstaid_1798029020150.jpg',
  'acoustic over-ear headphones': '/src/assets/images/kiko_prod_headphones_1798022184818.jpg',
  'aluminum anc wireless earbuds': '/src/assets/images/kiko_prod_earbuds_1798022187720.jpg',
  'series mini smartwatch': '/src/assets/images/kiko_prod_smartwatch_1798022186764.jpg',
  'braided 240w usb-c cable': '/src/assets/images/kiko_prod_usbc_cable_1798029019690.jpg',
  'hydrating botanical dropper serum': '/src/assets/images/kiko_prod_serum_1798022186428.jpg',
  'violet peptide glow serum': '/src/assets/images/kiko_prod_violet_serum_1798029119242.jpg',
  'cloud barrier cream moisturizer': '/src/assets/images/kiko_prod_moisturizer_1798029114470.jpg',
  'rosewater hydrating facial mist': '/src/assets/images/kiko_prod_facial_mist_1798029116818.jpg',
  'heavyweight charcoal fleece hoodie': '/src/assets/images/kiko_prod_hoodie_1798029116896.jpg',
  'minimalist court leather sneakers': '/src/assets/images/kiko_prod_sneakers_1798029116925.jpg',
  'natural canvas carry tote + charm': '/src/assets/images/kiko_prod_tote_1798029116376.jpg',
  'matte ceramic pour-over carafe': '/src/assets/images/kiko_prod_carafe_1798029020738.jpg',
  'cedar & fig soy candle': '/src/assets/images/kiko_prod_candle_1798022189412.jpg',
};

// Dedicated storefront photography mapped by store name so store banners stay distinct from category tiles
const STORE_IMAGE_MAP: Record<string, string> = {
  'forno & bowl': '/src/assets/images/kiko_store_forno_1798031465544.jpg',
  'harvest pantry': '/src/assets/images/kiko_store_harvest_1798031466050.jpg',
  'apothecary north': '/src/assets/images/kiko_store_apothecary_1798031463876.jpg',
  'circuit studio': '/src/assets/images/kiko_store_circuit_1798031466373.jpg',
  'kiko express hub': '/src/assets/images/kiko_store_express_1798031469184.jpg',
  'atelier goods': '/src/assets/images/kiko_store_atelier_1798031470235.jpg',
  'orchard & lime': '/src/assets/images/kiko_store_orchard_1798031469901.jpg',
  'violet ritual': '/src/assets/images/kiko_store_violet_1798031471390.jpg',
  'northline edit': '/src/assets/images/kiko_store_northline_1798031468649.jpg',
};

export type ImageKey = keyof typeof KIKO_IMAGE_PATHS;

export function getCategoryIcon(imageKey: ImageKey) {
  switch (imageKey) {
    case 'food':
      return Utensils;
    case 'grocery':
      return ShoppingBasket;
    case 'produce':
      return Apple;
    case 'pharmacy':
      return HeartPulse;
    case 'electronics':
      return Headphones;
    case 'beauty':
      return Sparkles;
    case 'fashion':
      return Shirt;
    case 'parcel':
      return Package;
    case 'home':
      return Home;
    case 'pets':
      return PawPrint;
    case 'gifts':
      return Gift;
    case 'books':
      return BookOpen;
    default:
      return ShoppingBag;
  }
}

export function resolveImageSrc(imageKey: ImageKey, productName?: string): string {
  if (productName) {
    const key = productName.trim().toLowerCase();
    const productOverride = PRODUCT_IMAGE_MAP[key];
    if (productOverride) return productOverride;
    const storeOverride = STORE_IMAGE_MAP[key];
    if (storeOverride) return storeOverride;
  }
  return KIKO_IMAGE_PATHS[imageKey] || KIKO_IMAGE_PATHS.shopping;
}

export function KikoImage({
  imageKey,
  alt,
  className = 'w-full h-full object-cover',
  priority = false,
  productName,
}: {
  imageKey: ImageKey;
  alt: string;
  className?: string;
  priority?: boolean;
  productName?: string;
}) {
  const [failed, setFailed] = useState(false);
  const src = resolveImageSrc(imageKey, productName || alt);
  const fallbackSrc = KIKO_IMAGE_PATHS[imageKey] || KIKO_IMAGE_PATHS.shopping;

  if (failed) {
    return (
      <img
        src={fallbackSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        loading={priority ? 'eager' : 'lazy'}
        decoding={priority ? 'sync' : 'async'}
        className={className}
      />
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading={priority ? 'eager' : 'lazy'}
      decoding={priority ? 'sync' : 'async'}
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
