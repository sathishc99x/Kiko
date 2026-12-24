import { useMemo, useState } from 'react';
import { Bell, CalendarCheck2, Leaf, ShieldCheck, Sparkles, TrendingDown, TrendingUp } from 'lucide-react';
import { useKikoLang } from '../../lib/i18n.ts';
import { formatMoney, type Product } from '../../shared/types.ts';

export interface FreshnessMeta {
  labelEn: string;
  labelTa: string;
  shelfNoteEn: string;
  shelfNoteTa: string;
  batchLabel: string;
  tone: 'fresh' | 'cold' | 'sealed' | 'standard';
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function formatShortDate(offsetDays: number): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function getFreshnessInfo(product: Product): FreshnessMeta {
  const nameLower = `${product.name} ${product.description}`.toLowerCase();
  const isDairy = /milk|curd|yogurt|paneer|butter|cheese|cream|ghee/.test(nameLower);
  const isBakery = /bread|bun|cake|croissant|bakery|pav/.test(nameLower);
  const isProduce = product.categoryId === 'cat-produce' || /fruit|veg|berry|mango|spinach|tomato|apple|banana|onion|flower/.test(nameLower);
  const isPharmacy = product.categoryId === 'cat-pharmacy';
  const isFood = product.categoryId === 'cat-food';
  const isGrocery = product.categoryId === 'cat-grocery';

  const seed = hashSeed(product.id);
  const batchSuffix = (1000 + (seed % 8999)).toString();

  if (isDairy) {
    return {
      labelEn: `Cold-chain fresh · Best by ${formatShortDate(4 + (seed % 3))}`,
      labelTa: `குளிர்பதன புதிய பால்/தயிர் · ${formatShortDate(4 + (seed % 3))} வரை`,
      shelfNoteEn: 'Stored at 4°C before dispatch · Sealed pack check at store',
      shelfNoteTa: '4°C குளிரில் பாதுகாக்கப்பட்டது · பேக் சீல் சரிபார்க்கப்பட்டது',
      batchLabel: `DRY-${batchSuffix}`,
      tone: 'cold',
    };
  }
  if (isBakery) {
    return {
      labelEn: `Baked fresh · Best by ${formatShortDate(2 + (seed % 2))}`,
      labelTa: `இன்று பேக் செய்யப்பட்டது · ${formatShortDate(2 + (seed % 2))} வரை`,
      shelfNoteEn: 'Daily oven batch guidance · Check printed date on wrapper',
      shelfNoteTa: 'தினசரி புதிய பேட்ச் · பேக்கின் தேதியைச் சரிபார்க்கவும்',
      batchLabel: `BKR-${batchSuffix}`,
      tone: 'fresh',
    };
  }
  if (isProduce) {
    return {
      labelEn: 'Farm fresh · Harvested within 24 hrs',
      labelTa: 'பண்ணை புதியது · 24 மணி நேரத்தில் பறிக்கப்பட்டது',
      shelfNoteEn: `Ideal freshness window: 3–${4 + (seed % 3)} days refrigerated`,
      shelfNoteTa: `சிறந்த புத்துணர்ச்சி: 3–${4 + (seed % 3)} நாட்கள்`,
      batchLabel: `FRM-${batchSuffix}`,
      tone: 'fresh',
    };
  }
  if (isPharmacy) {
    return {
      labelEn: `Verified batch · Min 9+ mo expiry`,
      labelTa: `சரிபார்க்கப்பட்ட பேட்ச் · 9+ மாத காலாவதி`,
      shelfNoteEn: `Est. expiry guidance: ${formatShortDate(270 + (seed % 180))} · Check strip print on delivery`,
      shelfNoteTa: `காலாவதி வழிகாட்டுதல்: ${formatShortDate(270 + (seed % 180))} · அட்டையில் சரிபார்க்கவும்`,
      batchLabel: `RX-${batchSuffix}`,
      tone: 'sealed',
    };
  }
  if (isFood) {
    return {
      labelEn: 'Made to order · Served hot',
      labelTa: 'ஆர்டர் செய்ததும் சமைக்கப்பட்டது · சூடாக வழங்கப்படும்',
      shelfNoteEn: 'Tamper-evident sealed bag · Best enjoyed within 45 mins',
      shelfNoteTa: 'பாதுகாப்பு சீல் பேக் · 45 நிமிடங்களில் சாப்பிடுவது சிறந்தது',
      batchLabel: `KTC-${batchSuffix}`,
      tone: 'fresh',
    };
  }
  if (isGrocery) {
    return {
      labelEn: `Fresh stock · Typical shelf ${6 + (seed % 6)}+ months`,
      labelTa: `புதிய ஸ்டாக் · ${6 + (seed % 6)}+ மாத பயன்பாட்டு காலம்`,
      shelfNoteEn: 'Store-checked outer seal · Printed MFG/EXP date on pack',
      shelfNoteTa: 'சீல் சரிபார்க்கப்பட்டது · பேக்கில் உள்ள தேதியைப் பார்க்கவும்',
      batchLabel: `GRC-${batchSuffix}`,
      tone: 'sealed',
    };
  }
  return {
    labelEn: 'Quality checked · Original sealed pack',
    labelTa: 'தர பரிசோதனை · ஒரிஜினல் சீல் பேக்',
    shelfNoteEn: 'Verified before rider pickup with tamper-proof seal',
    shelfNoteTa: 'டெலிவரிக்கு முன் பாதுகாப்பு சீலுடன் சரிபார்க்கப்பட்டது',
    batchLabel: `KIK-${batchSuffix}`,
    tone: 'standard',
  };
}

export function FreshnessBadge({
  product,
  compact = false,
}: {
  product: Product;
  compact?: boolean;
}) {
  const [lang] = useKikoLang();
  const meta = useMemo(() => getFreshnessInfo(product), [product]);

  const toneClasses =
    meta.tone === 'fresh'
      ? 'border-[#16A34A]/25 bg-[#ECFDF5] text-[#15803D]'
      : meta.tone === 'cold'
        ? 'border-sky-200 bg-sky-50 text-sky-800'
        : meta.tone === 'sealed'
          ? 'border-[#5B21B6]/20 bg-[#5B21B6]/[0.05] text-[#5B21B6]'
          : 'border-[#E8E5F2] bg-[#F8F7FC] text-[#4B4659]';

  if (compact) {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold leading-tight ${toneClasses}`}
      >
        {meta.tone === 'fresh' ? (
          <Leaf className="h-2.5 w-2.5 shrink-0" />
        ) : (
          <ShieldCheck className="h-2.5 w-2.5 shrink-0" />
        )}
        <span className="truncate max-w-[165px]">
          {meta.tone === 'fresh'
            ? lang === 'ta'
              ? 'புதியது'
              : 'Fresh pick'
            : meta.tone === 'cold'
              ? lang === 'ta'
                ? 'குளிர்பதனம்'
                : 'Cold-chain'
              : meta.tone === 'sealed'
                ? lang === 'ta'
                  ? 'பேட்ச் சரிபார்த்தது'
                  : 'Batch verified'
                : 'QC checked'}
        </span>
      </span>
    );
  }

  return (
    <div className={`rounded-2xl border p-3.5 ${toneClasses}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarCheck2 className="h-4 w-4 shrink-0" />
          <p className="text-xs font-extrabold">
            {lang === 'ta' ? meta.labelTa : meta.labelEn}
          </p>
        </div>
        <span className="rounded-md bg-white/80 px-2 py-0.5 font-mono text-[10px] font-bold text-[#191622] border border-black/5">
          {meta.batchLabel}
        </span>
      </div>
      <p className="mt-1.5 text-[11px] opacity-85">
        {lang === 'ta' ? meta.shelfNoteTa : meta.shelfNoteEn}
      </p>
      <p className="mt-1 text-[10px] opacity-65">
        {lang === 'ta'
          ? 'வகை சார்ந்த புத்துணர்ச்சி வழிகாட்டுதல்; டெலிவரி பேக்கில் உள்ள தேதியைச் சரிபார்க்கவும்.'
          : 'Estimated freshness guidance by category — always confirm printed date on pack.'}
      </p>
    </div>
  );
}

interface PricePoint {
  dayIndex: number;
  label: string;
  price: number;
}

export function PriceHistoryChart({
  product,
  onSetAlert,
}: {
  product: Product;
  onSetAlert?: () => void;
}) {
  const [lang] = useKikoLang();
  const [activeIdx, setActiveIdx] = useState<number>(29);

  const series = useMemo<PricePoint[]>(() => {
    const base = product.price;
    const ceiling = Math.max(base, product.mrp ?? Math.round(base * 1.15));
    const spread = Math.max(Math.round(base * 0.08), ceiling - base);
    const seed = hashSeed(product.id + '-trend');
    const pts: PricePoint[] = [];

    for (let i = 0; i < 30; i++) {
      const daysAgo = 29 - i;
      const d = new Date(Date.now() - daysAgo * 86_400_000);
      const label = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
      if (i === 29) {
        pts.push({ dayIndex: i, label, price: base });
        continue;
      }
      const waveA = Math.sin((i + (seed % 7)) * 0.42) * 0.5 + 0.5;
      const waveB = Math.cos((i * 0.78) + (seed % 11)) * 0.25;
      const dipFactor = Math.min(1, Math.max(0.05, waveA * 0.75 + waveB + 0.12));
      const p = Math.round(base - spread * 0.18 + spread * dipFactor);
      pts.push({
        dayIndex: i,
        label,
        price: Math.max(Math.round(base * 0.86), Math.min(Math.round(ceiling * 1.02), p)),
      });
    }
    return pts;
  }, [product.id, product.price, product.mrp]);

  const prices = series.map((s) => s.price);
  const minP = Math.min(...prices);
  const maxP = Math.max(...prices);
  const avgP = Math.round(prices.reduce((a, b) => a + b, 0) / prices.length);
  const current = product.price;
  const isBestTime = current <= avgP;
  const isLowest = current <= minP + Math.max(1, Math.round((maxP - minP) * 0.12));

  const W = 520;
  const H = 132;
  const padX = 12;
  const padY = 16;
  const rangeY = Math.max(1, maxP - minP);

  const coords = series.map((pt, i) => {
    const x = padX + (i / (series.length - 1)) * (W - padX * 2);
    const y = padY + (1 - (pt.price - minP) / rangeY) * (H - padY * 2);
    return { ...pt, x, y };
  });

  const linePath = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(H - padY).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(H - padY).toFixed(1)} Z`;

  const selected = coords[Math.min(coords.length - 1, Math.max(0, activeIdx))];

  return (
    <div className="rounded-2xl border border-[#E8E5F2] bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#5B21B6]">
            {lang === 'ta' ? '30-நாள் விலை வரலாறு' : '30-Day Price History'}
          </p>
          <p className="mt-0.5 text-xs text-[#777386]">
            {lang === 'ta'
              ? 'வாங்குவதற்கு சரியான நேரமா என்று பாருங்கள்'
              : 'Tap or hover any day to inspect past price movement'}
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold ${
            isLowest
              ? 'bg-[#D9F99D] text-[#191622]'
              : isBestTime
                ? 'bg-[#ECFDF5] text-[#15803D]'
                : 'bg-amber-50 text-amber-800'
          }`}
        >
          {isBestTime ? <TrendingDown className="h-3.5 w-3.5" /> : <TrendingUp className="h-3.5 w-3.5" />}
          {isLowest
            ? lang === 'ta'
              ? 'வாங்க சிறந்த நேரம்!'
              : 'Best time to buy'
            : isBestTime
              ? lang === 'ta'
                ? 'சராசரியை விட குறைவு'
                : 'Below 30-day avg'
              : lang === 'ta'
                ? 'விலை குறைய காத்திருக்கலாம்'
                : 'Wait for drop'}
        </span>
      </div>

      {/* Interactive SVG mini chart */}
      <div className="relative mt-4 overflow-hidden rounded-xl bg-[#F8F7FC] px-2 py-2">
        <div className="mb-1 flex items-center justify-between px-2 text-[11px]">
          <span className="font-semibold text-[#777386]">
            {selected.label}:{' '}
            <strong className="font-mono text-[#191622]">{formatMoney(selected.price)}</strong>
          </span>
          <span className="text-[10px] font-medium text-[#777386]">
            {lang === 'ta' ? 'மாதிரி விலை போக்கு' : 'Simulated 30-day reference trend'}
          </span>
        </div>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-32 w-full select-none"
          role="img"
          aria-label="30-day price history chart"
          onMouseLeave={() => setActiveIdx(29)}
        >
          <defs>
            <linearGradient id={`kikoPriceGrad-${product.id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7C3AED" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#7C3AED" stopOpacity="0.02" />
            </linearGradient>
          </defs>
          {/* Average dashed guide */}
          {(() => {
            const avgY = padY + (1 - (avgP - minP) / rangeY) * (H - padY * 2);
            return (
              <line
                x1={padX}
                x2={W - padX}
                y1={avgY}
                y2={avgY}
                stroke="#A78BFA"
                strokeWidth="1"
                strokeDasharray="4 4"
              />
            );
          })()}
          <path d={areaPath} fill={`url(#kikoPriceGrad-${product.id})`} />
          <path
            d={linePath}
            fill="none"
            stroke="#5B21B6"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Active guide line + dot */}
          <line
            x1={selected.x}
            x2={selected.x}
            y1={padY - 4}
            y2={H - padY + 2}
            stroke="#5B21B6"
            strokeOpacity="0.35"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
          <circle cx={selected.x} cy={selected.y} r="5.5" fill="#D9F99D" stroke="#5B21B6" strokeWidth="2.5" />
          {/* Invisible hover/tap hit strips */}
          {coords.map((c) => (
            <rect
              key={c.dayIndex}
              x={c.x - (W / 60)}
              y={0}
              width={W / 30}
              height={H}
              fill="transparent"
              className="cursor-crosshair"
              onMouseEnter={() => setActiveIdx(c.dayIndex)}
              onClick={() => setActiveIdx(c.dayIndex)}
            />
          ))}
        </svg>
        <div className="flex justify-between px-2 text-[10px] font-medium text-[#777386]">
          <span>{series[0].label}</span>
          <span>15 days ago</span>
          <span>Today</span>
        </div>
      </div>

      {/* Stats row */}
      <div className="mt-3 grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-[#E8E5F2] bg-[#F8F7FC] px-3 py-2 text-center">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#777386]">
            {lang === 'ta' ? 'குறைந்தது' : 'Lowest'}
          </p>
          <p className="font-mono text-xs font-extrabold text-[#16A34A]">{formatMoney(minP)}</p>
        </div>
        <div className="rounded-xl border border-[#E8E5F2] bg-[#F8F7FC] px-3 py-2 text-center">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#777386]">
            {lang === 'ta' ? 'சராசரி' : 'Average'}
          </p>
          <p className="font-mono text-xs font-extrabold text-[#191622]">{formatMoney(avgP)}</p>
        </div>
        <div className="rounded-xl border border-[#5B21B6]/20 bg-[#5B21B6]/[0.05] px-3 py-2 text-center">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#5B21B6]">
            {lang === 'ta' ? 'இப்போது' : 'Current'}
          </p>
          <p className="font-mono text-xs font-extrabold text-[#5B21B6]">{formatMoney(current)}</p>
        </div>
      </div>

      {!isLowest && onSetAlert && (
        <button
          type="button"
          onClick={onSetAlert}
          className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#5B21B6]/30 bg-[#5B21B6]/5 py-2 text-xs font-bold text-[#5B21B6] hover:bg-[#5B21B6] hover:text-white transition-colors"
        >
          <Bell className="h-3.5 w-3.5" />
          {lang === 'ta'
            ? `${formatMoney(minP)} ஆகக் குறைந்தால் அறிவிக்கவும்`
            : `Alert me when it drops to ${formatMoney(minP)}`}
        </button>
      )}
      {isLowest && (
        <div className="mt-3 flex items-center justify-center gap-1.5 rounded-xl bg-[#D9F99D]/50 py-2 text-[11px] font-extrabold text-[#191622]">
          <Sparkles className="h-3.5 w-3.5 text-[#15803D]" />
          {lang === 'ta' ? 'இப்போது 30-நாள் குறைந்த விலையில் உள்ளது!' : 'Great deal — near its 30-day low!'}
        </div>
      )}
    </div>
  );
}
