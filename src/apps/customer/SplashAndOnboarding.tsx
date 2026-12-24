import { useState } from 'react';
import { ArrowRight, MapPin, Package, ShieldCheck, X, Zap } from 'lucide-react';
import { KikoImage } from '../../lib/images.tsx';

const SLIDES = [
  {
    title: 'Nine everyday categories, one quick bag.',
    body: 'Order food, groceries, fresh produce, pharmacy essentials, electronics, beauty, fashion, local shops, or express parcels from a single checkout.',
    image: 'produce' as const,
    icon: Package,
  },
  {
    title: 'Watch your rider turn every corner.',
    body: 'Every dispatched order streams real-time partner coordinates, arrival estimates, and step-by-step pickup updates straight to your screen.',
    image: 'parcel' as const,
    icon: MapPin,
  },
  {
    title: 'Verified handoff with your private OTP.',
    body: 'Your 4-digit delivery code protects every drop-off, while separate payment records keep receipts and refunds transparent.',
    image: 'beauty' as const,
    icon: ShieldCheck,
  },
];

export function SplashAndOnboarding({ onFinish }: { onFinish: () => void }) {
  const [stage, setStage] = useState<'splash' | 'onboarding'>('splash');
  const [index, setIndex] = useState(0);

  const slide = SLIDES[index];
  const Icon = slide.icon;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#5B21B6]/95 p-4 backdrop-blur-sm sm:p-8">
      <button
        type="button"
        onClick={onFinish}
        className="absolute right-6 top-6 flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25"
        aria-label="Close intro"
      >
        <X className="h-4 w-4" />
      </button>

      {stage === 'splash' ? (
        <div className="animate-kiko-in flex w-full max-w-lg flex-col items-center rounded-3xl bg-gradient-to-br from-[#5B21B6] to-[#7C3AED] px-8 py-14 text-center text-white shadow-2xl ring-1 ring-white/15">
          <div className="animate-kiko-bounce flex h-16 w-16 items-center justify-center rounded-2xl bg-[#D9F99D] text-[#5B21B6] shadow-lg">
            <Zap className="h-8 w-8 fill-current" />
          </div>
          <h1 className="mt-6 font-display text-4xl font-extrabold tracking-tight text-white">
            KIKO
          </h1>
          <p className="mt-2 text-base font-medium text-[#D9F99D]">Everything You Need. Delivered.</p>
          <p className="mt-6 max-w-xs text-xs text-white/75">
            Food · Grocery · Fruits & Veg · Pharmacy · Electronics · Beauty · Fashion · Local Shops · Parcels
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setStage('onboarding')}
              className="flex items-center gap-2 rounded-full bg-[#D9F99D] px-6 py-3 text-sm font-extrabold text-[#191622] transition-transform hover:scale-[1.02]"
            >
              Take the tour <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onFinish}
              className="rounded-full border border-white/30 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10"
            >
              Start shopping
            </button>
          </div>
        </div>
      ) : (
        <div className="animate-kiko-in grid w-full max-w-4xl overflow-hidden rounded-3xl border border-[#E8E5F2] bg-white shadow-2xl md:grid-cols-2">
          <div className="relative h-64 md:h-[440px]">
            <KikoImage imageKey={slide.image} alt={slide.title} className="h-full w-full object-cover" />
          </div>
          <div className="flex flex-col justify-between p-8 md:p-10">
            <div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#5B21B6]/10 text-[#5B21B6]">
                <Icon className="h-5 w-5" />
              </div>
              <p className="mt-6 font-mono text-xs font-bold text-[#777386]">
                0{index + 1} / 0{SLIDES.length}
              </p>
              <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-[#191622] text-balance">
                {slide.title}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#777386]">{slide.body}</p>
            </div>
            <div className="mt-8 flex items-center justify-between gap-4">
              <div className="flex gap-1.5">
                {SLIDES.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setIndex(i)}
                    className={`h-2 rounded-full transition-all ${i === index ? 'w-8 bg-[#5B21B6]' : 'w-2 bg-[#E8E5F2]'}`}
                    aria-label={`Slide ${i + 1}`}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => (index < SLIDES.length - 1 ? setIndex(index + 1) : onFinish())}
                className="flex items-center gap-2 rounded-full bg-[#5B21B6] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#7C3AED]"
              >
                {index < SLIDES.length - 1 ? 'Next' : 'Explore KIKO'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
