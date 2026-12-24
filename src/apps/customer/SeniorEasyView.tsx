import {
  Apple,
  Globe,
  Mic,
  Milk,
  Package,
  Phone,
  Pill,
  ShoppingBasket,
  Sunrise,
  Utensils,
  X,
} from 'lucide-react';
import { getWhatsAppHref, KIKO_SUPPORT_PHONE_TEL, WhatsAppIcon } from '../../components/WhatsAppWidget.tsx';
import { useKikoLang } from '../../lib/i18n.ts';

export function SeniorEasyView({
  isListening,
  onVoiceSearch,
  onOpenCategory,
  onOpenOrders,
  onOpenMorningSub,
  onExitSeniorMode,
}: {
  isListening: boolean;
  onVoiceSearch: () => void;
  onOpenCategory: (categoryId: string) => void;
  onOpenOrders: () => void;
  onOpenMorningSub: () => void;
  onExitSeniorMode: () => void;
}) {
  const [lang, setLang] = useKikoLang();

  const tiles = [
    {
      labelTa: 'பால் & மளிகை',
      labelEn: 'Milk & Grocery',
      subTa: 'அன்றாட தேவைகள்',
      subEn: 'Daily kitchen items',
      icon: Milk,
      bg: 'bg-sky-50 border-sky-200 text-sky-900',
      iconBg: 'bg-sky-600 text-white',
      onClick: () => onOpenCategory('cat-grocery'),
    },
    {
      labelTa: 'பழங்கள் & காய்கறி',
      labelEn: 'Fruits & Veg',
      subTa: 'புதிய பண்ணை விளைபொருட்கள்',
      subEn: 'Fresh farm produce',
      icon: Apple,
      bg: 'bg-emerald-50 border-emerald-200 text-emerald-950',
      iconBg: 'bg-emerald-600 text-white',
      onClick: () => onOpenCategory('cat-produce'),
    },
    {
      labelTa: 'மருந்துகள்',
      labelEn: 'Medicines',
      subTa: 'விரைவான மருந்தக டெலிவரி',
      subEn: 'Pharmacy essentials',
      icon: Pill,
      bg: 'bg-rose-50 border-rose-200 text-rose-950',
      iconBg: 'bg-rose-600 text-white',
      onClick: () => onOpenCategory('cat-pharmacy'),
    },
    {
      labelTa: 'உணவு',
      labelEn: 'Hot Food',
      subTa: 'சூடான டிபன் & சாப்பாடு',
      subEn: 'Tiffin & meals',
      icon: Utensils,
      bg: 'bg-amber-50 border-amber-200 text-amber-950',
      iconBg: 'bg-amber-600 text-white',
      onClick: () => onOpenCategory('cat-food'),
    },
    {
      labelTa: 'காலை சந்தா',
      labelEn: 'Morning Milk',
      subTa: 'காலை 6–7 மணி ஆட்டோ டெலிவரி',
      subEn: '6–7 AM daily delivery',
      icon: Sunrise,
      bg: 'bg-violet-50 border-violet-200 text-violet-950',
      iconBg: 'bg-[#5B21B6] text-white',
      onClick: onOpenMorningSub,
    },
    {
      labelTa: 'என் ஆர்டர்கள்',
      labelEn: 'My Orders',
      subTa: 'நிலை & ரசீது பாருங்கள்',
      subEn: 'Track or reorder easily',
      icon: Package,
      bg: 'bg-[#F8F7FC] border-[#5B21B6]/25 text-[#191622]',
      iconBg: 'bg-[#191622] text-white',
      onClick: onOpenOrders,
    },
  ];

  return (
    <div className="animate-kiko-in space-y-6 rounded-3xl border-2 border-[#5B21B6]/20 bg-white p-5 shadow-lg sm:p-7">
      {/* Header strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D9F99D] px-3 py-1 text-xs font-extrabold text-[#191622]">
            <ShoppingBasket className="h-4 w-4" />
            {lang === 'ta' ? 'எளிய முறை (பெரியவர்களுக்கானது)' : 'Easy Mode · Large Buttons'}
          </span>
          <h1 className="mt-2 font-display text-2xl font-extrabold text-[#191622] sm:text-3xl">
            {lang === 'ta' ? 'என்ன வேண்டும்?' : 'What do you need today?'}
          </h1>
          <p className="mt-1 text-sm text-[#4B4659]">
            {lang === 'ta'
              ? 'பேசிக் கேட்கலாம் அல்லது பெரிய பட்டனை அழுத்தலாம்.'
              : 'Tap the mic to speak in Tamil or English, or pick a big tile below.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLang(lang === 'ta' ? 'en' : 'ta')}
            className="inline-flex items-center gap-2 rounded-2xl border-2 border-[#5B21B6]/30 bg-[#F8F7FC] px-4 py-3 text-sm font-extrabold text-[#5B21B6]"
          >
            <Globe className="h-4 w-4" />
            {lang === 'ta' ? 'English' : 'தமிழ்'}
          </button>
          <button
            type="button"
            onClick={onExitSeniorMode}
            className="inline-flex items-center gap-1.5 rounded-2xl border-2 border-[#E8E5F2] bg-white px-4 py-3 text-sm font-bold text-[#191622] hover:border-[#5B21B6]"
          >
            <X className="h-4 w-4" />
            {lang === 'ta' ? 'சாதாரண முறை' : 'Normal View'}
          </button>
        </div>
      </div>

      {/* Big Tamil/English Voice Search CTA */}
      <button
        type="button"
        onClick={onVoiceSearch}
        className={`relative flex w-full items-center justify-center gap-4 overflow-hidden rounded-3xl p-6 text-left shadow-xl transition-transform active:scale-[0.99] sm:p-7 ${
          isListening
            ? 'bg-[#16A34A] text-white'
            : 'bg-gradient-to-r from-[#5B21B6] to-[#7C3AED] text-white hover:brightness-105'
        }`}
      >
        <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#D9F99D] text-[#191622] shadow-lg">
          <Mic className={`h-8 w-8 ${isListening ? 'animate-pulse' : ''}`} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-xl font-extrabold sm:text-2xl">
            {isListening
              ? lang === 'ta'
                ? 'கேட்கிறேன்… பேசுங்கள்'
                : 'Listening… Speak now'
              : lang === 'ta'
                ? 'பொருளின் பெயரைப் பேசுங்கள்'
                : 'Tap & Speak to Search'}
          </p>
          <p className="mt-1 text-sm text-white/90">
            {lang === 'ta'
              ? 'உதாரணம்: "பால்", "தக்காளி", "பிரெட்", "மாத்திரை"'
              : 'Say: "Milk", "Tomatoes", "Bread", or "Paracetamol"'}
          </p>
        </div>
      </button>

      {/* Large easy-to-tap category tiles */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map((tile) => {
          const Icon = tile.icon;
          return (
            <button
              key={tile.labelEn}
              type="button"
              onClick={tile.onClick}
              className={`flex items-center gap-4 rounded-2xl border-2 p-5 text-left transition-transform active:scale-[0.98] hover:shadow-md ${tile.bg}`}
            >
              <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl shadow-sm ${tile.iconBg}`}>
                <Icon className="h-7 w-7" />
              </span>
              <div className="min-w-0">
                <p className="font-display text-lg font-extrabold leading-snug">
                  {lang === 'ta' ? tile.labelTa : tile.labelEn}
                </p>
                <p className="mt-0.5 text-sm opacity-80">
                  {lang === 'ta' ? tile.subTa : tile.subEn}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Simple Phone & WhatsApp Help Bar */}
      <div className="grid gap-3 sm:grid-cols-2">
        <a
          href={`tel:${KIKO_SUPPORT_PHONE_TEL}`}
          className="flex items-center justify-center gap-3 rounded-2xl border-2 border-[#5B21B6]/30 bg-[#5B21B6]/5 p-4 text-base font-extrabold text-[#5B21B6] hover:bg-[#5B21B6]/10"
        >
          <Phone className="h-5 w-5" />
          {lang === 'ta' ? 'உதவிக்கு அழைக்கவும்' : 'Call KIKO Help'}
        </a>
        <a
          href={getWhatsAppHref('Vanakkam KIKO, enakku order poda help venum.')}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-3 rounded-2xl bg-[#25D366] p-4 text-base font-extrabold text-white shadow-sm hover:bg-[#1FB857]"
        >
          <WhatsAppIcon className="h-5 w-5" />
          {lang === 'ta' ? 'WhatsApp உதவி' : 'WhatsApp Help'}
        </a>
      </div>
    </div>
  );
}
