import type { ImageKey } from './images.tsx';

export interface CategoryAttribute {
  label: string;
  labelTa: string;
  value: string;
}

export interface CategoryExperience {
  key: string;
  titleEn: string;
  titleTa: string;
  imageKey: ImageKey;
  deliveryEta: string;
  taglineEn: string;
  taglineTa: string;
  filters: { id: string; labelEn: string; labelTa: string }[];
  noticeEn?: string;
  noticeTa?: string;
  attributes: CategoryAttribute[];
  highlightsEn: string[];
  highlightsTa: string[];
  sampleVariantHint?: string;
  isVirtual?: boolean; // showcases curated experience for newly added lifestyle categories
}

export const CATEGORY_EXPERIENCES: Record<string, CategoryExperience> = {
  'cat-food': {
    key: 'food',
    titleEn: 'Food',
    titleTa: 'உணவு',
    imageKey: 'food',
    deliveryEta: '15–22 min',
    taglineEn: 'Hot kitchens, spice level, dietary badges & cutlery options.',
    taglineTa: 'சூடான உணவு, காரம், சைவம்/அசைவம் தேர்வுகள்.',
    filters: [
      { id: 'all', labelEn: 'All dishes', labelTa: 'அனைத்தும்' },
      { id: 'veg', labelEn: 'Pure Veg', labelTa: 'சைவம்' },
      { id: 'offer', labelEn: 'Deals', labelTa: 'சலுகை' },
      { id: 'rated', labelEn: '4.8+ Rated', labelTa: '4.8+ மதிப்பு' },
    ],
    noticeEn: 'Packed hot in insulated thermal bags. Allergens: check kitchen notes before ordering.',
    noticeTa: 'சூடான பையில் பேக் செய்யப்படும். ஒவ்வாமை தகவல்களை சரிபார்க்கவும்.',
    attributes: [
      { label: 'Prep time', labelTa: 'தயார் நேரம்', value: '12–16 min fresh' },
      { label: 'Serving temp', labelTa: 'வெப்பநிலை', value: 'Insulated hot bag' },
      { label: 'Diet info', labelTa: 'உணவு வகை', value: 'Veg / Non-veg labeled' },
      { label: 'Cutlery', labelTa: 'ஸ்பூன்', value: 'Eco wooden opt-in' },
    ],
    highlightsEn: ['Zero trans-fat cooking oil', 'Freshly prepared on order', 'Tamper-evident seal'],
    highlightsTa: ['புதிய சமையல்', 'பாதுகாப்பு சீல்', 'உடனடி டெலிவரி'],
  },
  'cat-grocery': {
    key: 'grocery',
    titleEn: 'Grocery',
    titleTa: 'மளிகை',
    imageKey: 'grocery',
    deliveryEta: '10–18 min',
    taglineEn: 'Freshness dates, pack sizes, storage notes & weekly refill plans.',
    taglineTa: 'தரமான மளிகை, புதிய தேதி & வாராந்திர ரீஃபில்.',
    filters: [
      { id: 'all', labelEn: 'All staples', labelTa: 'அனைத்தும்' },
      { id: 'veg', labelEn: 'Organic / Veg', labelTa: 'இயற்கை' },
      { id: 'offer', labelEn: 'Value Packs', labelTa: 'சிறப்பு விலை' },
      { id: 'under200', labelEn: 'Under ₹200', labelTa: '₹200 கீழ்' },
    ],
    noticeEn: 'Cold-chain dairy & bakery items are picked last before dispatch for peak freshness.',
    noticeTa: 'பால் மற்றும் பேக்கரி பொருட்கள் குளிர்ச்சியாக வழங்கப்படும்.',
    attributes: [
      { label: 'Shelf life', labelTa: 'காலாவதி', value: 'Best before 3–14 days' },
      { label: 'Storage', labelTa: 'சேமிப்பு', value: 'Chilled / Cool dry' },
      { label: 'Sourcing', labelTa: 'மூலம்', value: 'Verified local farms' },
      { label: 'Refill fit', labelTa: 'ரீஃபில்', value: 'Eligible for Auto-Reminder' },
    ],
    highlightsEn: ['Morning batch quality check', 'Easy 1-tap weekly refill', 'Returnable glass options'],
    highlightsTa: ['காலை தர சோதனை', 'எளிதான வாராந்திர ரீஃபில்', 'தூய இயற்கை'],
  },
  'cat-produce': {
    key: 'produce',
    titleEn: 'Fruits & Veg',
    titleTa: 'பழங்கள் & காய்கள்',
    imageKey: 'produce',
    deliveryEta: '10–16 min',
    taglineEn: 'Harvest-day freshness, ripeness level & farm origin.',
    taglineTa: 'பண்ணையிலிருந்து நேரடியாக புதிய பழங்கள்.',
    filters: [
      { id: 'all', labelEn: 'All produce', labelTa: 'அனைத்தும்' },
      { id: 'offer', labelEn: 'Fresh Drops', labelTa: 'சலுகை' },
      { id: 'under120', labelEn: 'Under ₹120', labelTa: '₹120 கீழ்' },
      { id: 'rated', labelEn: 'Top Picked', labelTa: 'சிறந்தது' },
    ],
    noticeEn: 'Hand-graded for ripeness. Not happy with freshness? Instant replacement credit.',
    noticeTa: 'புத்துணர்ச்சி உத்தரவாதம் — உடனடி மாற்று வசதி.',
    attributes: [
      { label: 'Harvested', labelTa: 'அறுவடை', value: 'Today · 5 AM batch' },
      { label: 'Ripeness', labelTa: 'பக்குவம்', value: 'Ready to eat / crisp' },
      { label: 'Origin', labelTa: 'இடம்', value: 'Tamil Nadu & Nilgiris' },
      { label: 'Wash', labelTa: 'சுத்தம்', value: 'Triple-rinsed packs' },
    ],
    highlightsEn: ['Zero wax coating', 'Chilled crate transport', '100% freshness guarantee'],
    highlightsTa: ['மெழுகு பூச்சு இல்லை', 'குளிரூட்டப்பட்ட போக்குவரத்து', '100% புதியது'],
  },
  'cat-pharmacy': {
    key: 'pharmacy',
    titleEn: 'Pharmacy',
    titleTa: 'மருந்து & நலன்',
    imageKey: 'pharmacy',
    deliveryEta: '12–20 min',
    taglineEn: 'Licensed pharmacy, expiry tracking, dosage info & discreet bags.',
    taglineTa: 'அங்கீகரிக்கப்பட்ட மருந்தகம் & பாதுகாப்பான பேக்கிங்.',
    filters: [
      { id: 'all', labelEn: 'All essentials', labelTa: 'அனைத்தும்' },
      { id: 'offer', labelEn: 'Wellness Offers', labelTa: 'சலுகை' },
      { id: 'rated', labelEn: 'Pharmacist Pick', labelTa: 'மருந்தக தேர்வு' },
      { id: 'under350', labelEn: 'Under ₹350', labelTa: '₹350 கீழ்' },
    ],
    noticeEn: 'OTC wellness item. Prescription medicines require valid Rx upload at checkout. Always read dosage labels.',
    noticeTa: 'மருத்துவர் சீட்டு தேவையான மருந்துகளுக்கு Rx பதிவேற்றம் அவசியம்.',
    attributes: [
      { label: 'Verification', labelTa: 'சரிபார்ப்பு', value: 'Licensed Rx Partner' },
      { label: 'Expiry window', labelTa: 'காலாவதி', value: 'Min 12 months left' },
      { label: 'Packaging', labelTa: 'பேக்கிங்', value: 'Discreet sealed bag' },
      { label: 'Guidance', labelTa: 'வழிகாட்டுதல்', value: 'Pharmacist callback ready' },
    ],
    highlightsEn: ['Batch-verified stock', 'Temperature-safe transit', 'Easy refill reminders'],
    highlightsTa: ['பாதுகாப்பான பேக்கிங்', 'காலாவதி சரிபார்ப்பு', 'ரீஃபில் நினைவூட்டல்'],
  },
  'cat-electronics': {
    key: 'electronics',
    titleEn: 'Electronics',
    titleTa: 'எலக்ட்ரானிக்ஸ்',
    imageKey: 'electronics',
    deliveryEta: '18–28 min',
    taglineEn: 'Warranty coverage, fast-charge specs, compatibility & sealed boxes.',
    taglineTa: 'உத்தரவாதம், வேகமான சார்ஜிங் & சீல் செய்யப்பட்ட பெட்டி.',
    filters: [
      { id: 'all', labelEn: 'All tech', labelTa: 'அனைத்தும்' },
      { id: 'offer', labelEn: 'Price Drops', labelTa: 'விலை குறைவு' },
      { id: 'under1000', labelEn: 'Accessories', labelTa: 'துணைப் பொருட்கள்' },
      { id: 'rated', labelEn: 'Best Tech', labelTa: 'சிறந்தது' },
    ],
    noticeEn: 'Brand-sealed unit with manufacturer warranty. GST invoice included automatically in My Orders.',
    noticeTa: 'அதிகாரப்பூர்வ வாரண்டி & GST ரசீதுடன் வழங்கப்படும்.',
    attributes: [
      { label: 'Warranty', labelTa: 'வாரண்டி', value: '12 Months Official' },
      { label: 'Box condition', labelTa: 'பெட்டி', value: 'Factory sealed' },
      { label: 'Support', labelTa: 'உதவி', value: '7-day easy replacement' },
      { label: 'Invoice', labelTa: 'ரசீது', value: 'GST invoice ready' },
    ],
    highlightsEn: ['Serial-verified authenticity', 'Bubble-wrapped courier transit', 'Compare specs side-by-side'],
    highlightsTa: ['அசல் தயாரிப்பு', 'பாதுகாப்பான டெலிவரி', '7 நாள் மாற்று'],
  },
  'cat-beauty': {
    key: 'beauty',
    titleEn: 'Beauty & Care',
    titleTa: 'அழகு & சருமம்',
    imageKey: 'beauty',
    deliveryEta: '14–22 min',
    taglineEn: 'Skin-type tags, key actives, fragrance-free badges & patch-test notes.',
    taglineTa: 'சரும வகை, இயற்கை சேர்க்கைகள் & பாதுகாப்பான பராமரிப்பு.',
    filters: [
      { id: 'all', labelEn: 'All beauty', labelTa: 'அனைத்தும்' },
      { id: 'offer', labelEn: 'Glow Deals', labelTa: 'சலுகை' },
      { id: 'rated', labelEn: 'Top Rated', labelTa: 'சிறந்தது' },
      { id: 'under400', labelEn: 'Under ₹400', labelTa: '₹400 கீழ்' },
    ],
    noticeEn: 'Dermatologist-tested formula. Perform a small patch test before first full application.',
    noticeTa: 'பயன்படுத்தும் முன் சிறிய அளவு பரிசோதனை செய்யவும்.',
    attributes: [
      { label: 'Skin type', labelTa: 'சரும வகை', value: 'All / Sensitive friendly' },
      { label: 'Formulation', labelTa: 'கலவை', value: 'Paraben & sulfate free' },
      { label: 'Testing', labelTa: 'பரிசோதனை', value: 'Cruelty-free & derm tested' },
      { label: 'Safety seal', labelTa: 'பாதுகாப்பு', value: 'Leak-proof cap lock' },
    ],
    highlightsEn: ['100% authentic beauty stock', 'Stored in climate-cool shelf', 'Great for routine refills'],
    highlightsTa: ['அசல் தயாரிப்புகள்', 'குளிரான சேமிப்பு', 'தோல் பராமரிப்பு'],
  },
  'cat-fashion': {
    key: 'fashion',
    titleEn: 'Fashion',
    titleTa: 'ஆடை & காலணி',
    imageKey: 'fashion',
    deliveryEta: '20–30 min',
    taglineEn: 'Size selector, fabric GSM details, fit notes & instant size swaps.',
    taglineTa: 'அளவு தேர்வு, துணி தரம் & எளிதான அளவு மாற்றம்.',
    filters: [
      { id: 'all', labelEn: 'All apparel', labelTa: 'அனைத்தும்' },
      { id: 'offer', labelEn: 'Season Sale', labelTa: 'தள்ளுபடி' },
      { id: 'under900', labelEn: 'Under ₹900', labelTa: '₹900 கீழ்' },
      { id: 'rated', labelEn: 'Trending', labelTa: 'பிரபலம்' },
    ],
    noticeEn: 'Unworn items with tags qualify for easy 7-day size exchange or doorstep pickup.',
    noticeTa: 'டேக்குடன் உள்ள பொருட்களை 7 நாட்களுக்குள் மாற்றலாம்.',
    attributes: [
      { label: 'Fit profile', labelTa: 'அளவு', value: 'Relaxed everyday fit' },
      { label: 'Material', labelTa: 'துணி', value: 'Organic cotton / Leather' },
      { label: 'Exchange', labelTa: 'மாற்றம்', value: '7-day size swap' },
      { label: 'Care', labelTa: 'பராமரிப்பு', value: 'Cold gentle wash' },
    ],
    highlightsEn: ['True-to-size guidance', 'Premium breathable fabrics', 'Reusable garment tote'],
    highlightsTa: ['சரியான அளவு', 'தரமான துணி', 'எளிதான மாற்றம்'],
  },
  'cat-shopping': {
    key: 'shopping',
    titleEn: 'Local Shops',
    titleTa: 'உள்ளூர் கடைகள்',
    imageKey: 'shopping',
    deliveryEta: '20–32 min',
    taglineEn: 'Independent Chennai makers, handmade ceramics & curated homeware.',
    taglineTa: 'சென்னை உள்ளூர் கலைஞர்கள் மற்றும் சிறப்பு கடைகள்.',
    filters: [
      { id: 'all', labelEn: 'All picks', labelTa: 'அனைத்தும்' },
      { id: 'offer', labelEn: 'Maker Offers', labelTa: 'சலுகை' },
      { id: 'rated', labelEn: 'Customer Love', labelTa: 'விருப்பம்' },
    ],
    noticeEn: 'Small-batch artisan products — slight handmade color and texture variations make each piece unique.',
    noticeTa: 'கைவினைப் பொருட்கள் — ஒவ்வொரு பொருளும் தனித்துவமானது.',
    attributes: [
      { label: 'Maker type', labelTa: 'உற்பத்தி', value: 'Independent Local' },
      { label: 'Packaging', labelTa: 'பேக்கிங்', value: 'Plastic-free gift wrap' },
      { label: 'Gifting', labelTa: 'பரிசு', value: 'Note card available' },
      { label: 'Quality', labelTa: 'தரம்', value: 'Small-batch inspected' },
    ],
    highlightsEn: ['Supports neighborhood makers', 'Ready-to-gift kraft boxing', 'Same-hour Chennai dispatch'],
    highlightsTa: ['உள்ளூர் வணிக ஆதரவு', 'பரிசு பேக்கிங்', 'விரைவு டெலிவரி'],
  },
  'cat-home': {
    key: 'home',
    titleEn: 'Home & Living',
    titleTa: 'வீடு & அலங்காரம்',
    imageKey: 'home',
    deliveryEta: '22–34 min',
    taglineEn: 'Ceramics, candles, linen throws & curated room essentials.',
    taglineTa: 'வீட்டு அலங்காரம், மெழுகுவர்த்தி & பீங்கான் பொருட்கள்.',
    filters: [
      { id: 'all', labelEn: 'All home', labelTa: 'அனைத்தும்' },
      { id: 'offer', labelEn: 'Bundle Deals', labelTa: 'சலுகை' },
    ],
    noticeEn: 'Fragile items ship with double honeycomb kraft cushioning.',
    noticeTa: 'உடையக்கூடிய பொருட்கள் கூடுதல் பாதுகாப்புடன் வரும்.',
    attributes: [
      { label: 'Dimensions', labelTa: 'அளவு', value: 'Shown on each item' },
      { label: 'Material', labelTa: 'பொருள்', value: 'Stoneware, soy, cotton' },
      { label: 'Fragile care', labelTa: 'பாதுகாப்பு', value: 'Honeycomb wrapped' },
      { label: 'Style', labelTa: 'வடிவமைப்பு', value: 'Modern minimal' },
    ],
    highlightsEn: ['Double-cushioned fragile transit', 'Handcrafted small batches', 'Neutral palette for any room'],
    highlightsTa: ['பாதுகாப்பான பேக்கிங்', 'தரமான வடிவமைப்பு'],
    isVirtual: true,
  },
  'cat-pets': {
    key: 'pets',
    titleEn: 'Pet Supplies',
    titleTa: 'செல்லப்பிராணி',
    imageKey: 'pets',
    deliveryEta: '18–26 min',
    taglineEn: 'Food, grooming brushes, bowls & treats for dogs and cats.',
    taglineTa: 'நாய், பூனை உணவு மற்றும் பராமரிப்பு பொருட்கள்.',
    filters: [
      { id: 'all', labelEn: 'All pets', labelTa: 'அனைத்தும்' },
      { id: 'offer', labelEn: 'Treats & Care', labelTa: 'சலுகை' },
    ],
    noticeEn: 'Vet-safe ingredients and pet-grade materials curated by Chennai pet partners.',
    noticeTa: 'மருத்துவர் பரிந்துரைக்கும் பாதுகாப்பான பொருட்கள்.',
    attributes: [
      { label: 'Pet type', labelTa: 'வகை', value: 'Dogs & Cats' },
      { label: 'Safety', labelTa: 'பாதுகாப்பு', value: 'Non-toxic pet grade' },
      { label: 'Life stage', labelTa: 'வயது', value: 'Puppy / Adult / Senior' },
      { label: 'Refills', labelTa: 'ரீஃபில்', value: 'Monthly reminder ready' },
    ],
    highlightsEn: ['Vet-friendly natural picks', 'Fast food & litter restocks', 'Gentle grooming essentials'],
    highlightsTa: ['பாதுகாப்பான தேர்வுகள்', 'விரைவான ரீஸ்டாக்'],
    isVirtual: true,
  },
  'cat-gifts': {
    key: 'gifts',
    titleEn: 'Gifts & Flowers',
    titleTa: 'பரிசு & மலர்கள்',
    imageKey: 'gifts',
    deliveryEta: '20–35 min',
    taglineEn: 'Hand-tied bouquets, soy candles, gift wrap & printed note cards.',
    taglineTa: 'பூச்செண்டு, பரிசுப் பெட்டி & வாழ்த்து அட்டை.',
    filters: [
      { id: 'all', labelEn: 'All gifts', labelTa: 'அனைத்தும்' },
      { id: 'offer', labelEn: 'Gift Combos', labelTa: 'சலுகை' },
    ],
    noticeEn: 'Add a personalized recipient name and gift message right at checkout — zero prices printed on slip.',
    noticeTa: 'செக்அவுட்டில் பரிசு செய்தி சேர்க்கலாம் — விலை சீட்டில் அச்சிடப்படாது.',
    attributes: [
      { label: 'Gift wrap', labelTa: 'பேக்கிங்', value: 'Lilac ribbon box' },
      { label: 'Price tag', labelTa: 'விலை', value: 'Hidden on gift slip' },
      { label: 'Message card', labelTa: 'அட்டை', value: 'Complimentary note' },
      { label: 'Freshness', labelTa: 'புத்துணர்வு', value: 'Hydrated stem wrap' },
    ],
    highlightsEn: ['No price on delivery slip', 'Scheduled birthday drop-offs', 'Curated candle & tote gifts'],
    highlightsTa: ['விலை மறைக்கப்பட்ட ஸ்லிப்', 'பிறந்தநாள் டெலிவரி'],
    isVirtual: true,
  },
  'cat-books': {
    key: 'books',
    titleEn: 'Books & Stationery',
    titleTa: 'புத்தகம் & எழுதுபொருள்',
    imageKey: 'books',
    deliveryEta: '20–30 min',
    taglineEn: 'Notebooks, pens, desk organizers & thoughtful reading picks.',
    taglineTa: 'நோட்டுப் புத்தகம், பேனா & மேசைப் பொருட்கள்.',
    filters: [
      { id: 'all', labelEn: 'All stationery', labelTa: 'அனைத்தும்' },
      { id: 'offer', labelEn: 'Desk Sets', labelTa: 'சலுகை' },
    ],
    noticeEn: 'Packed flat in moisture-shielded sleeves to keep corners crisp in Chennai humidity.',
    noticeTa: 'ஈரப்பதத்தில் இருந்து பாதுகாக்கும் கவரில் வழங்கப்படும்.',
    attributes: [
      { label: 'Paper GSM', labelTa: 'காகிதம்', value: '100–120 GSM smooth' },
      { label: 'Binding', labelTa: 'கட்டுமானம்', value: 'Cloth-bound hardcover' },
      { label: 'Protection', labelTa: 'பாதுகாப்பு', value: 'Flat moisture sleeve' },
      { label: 'Use case', labelTa: 'பயன்பாடு', value: 'Study, journal & office' },
    ],
    highlightsEn: ['Flat-packed corner protection', 'Desk accessories delivered fast', 'Thoughtful student & office sets'],
    highlightsTa: ['பாதுகாப்பான பேக்கிங்', 'மாணவர் & அலுவலக தொகுப்புகள்'],
    isVirtual: true,
  },
};

// Map virtual lifestyle categories to relevant live product IDs so clicking them always shows real products
export const VIRTUAL_CATEGORY_PRODUCT_MAP: Record<string, string[]> = {
  'cat-home': ['prod-17', 'prod-18', 'prod-27'],
  'cat-pets': ['prod-12', 'prod-20', 'prod-27'],
  'cat-gifts': ['prod-18', 'prod-22', 'prod-24', 'prod-27', 'prod-17'],
  'cat-books': ['prod-16', 'prod-17', 'prod-18', 'prod-27'],
};

export function getCategoryExperience(categoryId?: string | null): CategoryExperience {
  if (!categoryId) return CATEGORY_EXPERIENCES['cat-shopping'];
  return CATEGORY_EXPERIENCES[categoryId] || CATEGORY_EXPERIENCES['cat-shopping'];
}
