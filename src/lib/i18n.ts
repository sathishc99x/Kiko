import { useEffect, useState } from 'react';

export type KikoLang = 'en' | 'ta';

const STORAGE_KEY = 'kiko_lang';

export function getStoredLang(): KikoLang {
  if (typeof window === 'undefined') return 'en';
  try {
    const val = window.localStorage.getItem(STORAGE_KEY);
    return val === 'ta' ? 'ta' : 'en';
  } catch {
    return 'en';
  }
}

export function setStoredLang(lang: KikoLang) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new CustomEvent('kiko:lang', { detail: { lang } }));
}

export function useKikoLang(): [KikoLang, (next: KikoLang) => void] {
  const [lang, setLang] = useState<KikoLang>(() => getStoredLang());

  useEffect(() => {
    const onChange = (e: Event) => {
      const custom = e as CustomEvent<{ lang?: KikoLang }>;
      setLang(custom.detail?.lang === 'ta' ? 'ta' : 'en');
    };
    window.addEventListener('kiko:lang', onChange);
    return () => window.removeEventListener('kiko:lang', onChange);
  }, []);

  return [lang, setStoredLang];
}

export const KIKO_COPY = {
  en: {
    navHome: 'Home',
    navCategories: 'Categories',
    navStores: 'Stores',
    navParcels: 'Parcels',
    bag: 'Bag',
    orders: 'Orders',
    saved: 'Saved',
    profile: 'Profile',
    searchBtn: 'Search',
    flashTitle: 'Flash Deals · Limited Time',
    flashSub: 'Fast-moving Chennai price drops — ends at midnight.',
    endsIn: 'Ends in',
    quickView: 'Quick view',
    addToBag: 'Add to bag',
    forgotThese: 'Forgot these?',
    forgotSub: 'Quick add-ons from this store',
    freeDeliveryUnlocked: 'Free delivery unlocked!',
    categoriesHeading: 'Shop Everything You Need in One Place',
    categoriesSub: 'Explore food, groceries, pharmacy, electronics, and local shopping in Chennai.',
    allCategories: 'All categories',
    popularNearYou: 'Discover Popular Products Near You',
    popularNearYouSub: 'Most-ordered favorites moving fast across Chennai neighborhoods.',
    todaysOffers: "Today's Offers",
    todaysOffersSub: 'Limited-time price drops and bundle savings applied directly.',
    bestSellers: 'Best Sellers',
    bestSellersSub: 'Highest-rated picks customers reorder week after week.',
    recommended: 'Recommended for You',
    recommendedSub: 'Balanced everyday essentials curated across KIKO.',
    recentlyViewed: 'Recently Viewed',
    recentlyViewedSub: 'Pick up right where you left off.',
    morningTitle: 'Good Morning, Chennai',
    morningSub: 'Fresh milk, fruits & warm breakfast picks ready now',
    afternoonTitle: 'Good Afternoon',
    afternoonSub: 'Quick lunches, cold drinks & midday essentials',
    eveningTitle: 'Good Evening',
    eveningSub: 'Chai snacks, fresh produce & dinner prep delivered fast',
    nightTitle: 'Late Night Cravings',
    nightSub: 'Midnight bites, ice cream & essentials still delivering',
    voiceListening: 'Listening… speak item name',
    voiceUnsupported: 'Voice search is not supported in this browser.',
  },
  ta: {
    navHome: 'முகப்பு',
    navCategories: 'பிரிவுகள்',
    navStores: 'கடைகள்',
    navParcels: 'பார்சல்',
    bag: 'பை',
    orders: 'ஆர்டர்கள்',
    saved: 'விருப்பம்',
    profile: 'சுயவிவரம்',
    searchBtn: 'தேடு',
    flashTitle: 'ஃபிளாஷ் சலுகைகள் · சிறப்பு விலை',
    flashSub: 'சென்னையில் அதிவேக விலை குறைப்பு — நள்ளிரவு வரை மட்டும்.',
    endsIn: 'முடியும் நேரம்',
    quickView: 'விரைவு பார்வை',
    addToBag: 'பையில் சேர்',
    forgotThese: 'இவற்றை மறந்தீர்களா?',
    forgotSub: 'இந்தக் கடையில் இருந்து கூடுதல் பொருட்கள்',
    freeDeliveryUnlocked: 'இலவச டெலிவரி கிடைத்துவிட்டது!',
    categoriesHeading: 'உங்களுக்குத் தேவையான அனைத்தும் ஒரே இடத்தில்',
    categoriesSub: 'உணவு, மளிகை, மருந்து, எலக்ட்ரானிக்ஸ் மற்றும் உள்ளூர் கடைகள்.',
    allCategories: 'அனைத்து பிரிவுகள்',
    popularNearYou: 'உங்கள் அருகில் பிரபலமான பொருட்கள்',
    popularNearYouSub: 'சென்னை வாடிக்கையாளர்கள் அதிகம் ஆர்டர் செய்தவை.',
    todaysOffers: 'இன்றைய சலுகைகள்',
    todaysOffersSub: 'சிறப்பு தள்ளுபடிகள் நேரடியாக வழங்கப்படும்.',
    bestSellers: 'சிறந்த விற்பனை',
    bestSellersSub: 'வாடிக்கையாளர்கள் மீண்டும் மீண்டும் ஆர்டர் செய்யும் பொருட்கள்.',
    recommended: 'உங்களுக்காக பரிந்துரைக்கப்பட்டது',
    recommendedSub: 'அன்றாடத் தேவைகளுக்கான சிறந்த தேர்வுகள்.',
    recentlyViewed: 'சமீபத்தில் பார்த்தவை',
    recentlyViewedSub: 'நீங்கள் விட்ட இடத்திலிருந்து தொடரவும்.',
    morningTitle: 'காலை வணக்கம், சென்னை',
    morningSub: 'புதிய பால், பழங்கள் & காலை உணவு உடனடியாக',
    afternoonTitle: 'மதிய வணக்கம்',
    afternoonSub: 'விரைவு மதிய உணவு & குளிர்பானங்கள்',
    eveningTitle: 'மாலை வணக்கம்',
    eveningSub: 'டீ ஸ்நாக்ஸ் & இரவு சமையல் பொருட்கள்',
    nightTitle: 'இரவு நேரப் பசிக்கு',
    nightSub: 'தாமத இரவு உணவு & அத்தியாவசிய பொருட்கள்',
    voiceListening: 'கேட்கிறது… பொருளின் பெயரை சொல்லுங்கள்',
    voiceUnsupported: 'இந்த உலாவியில் குரல் தேடல் ஆதரிக்கப்படவில்லை.',
  },
} as const;
