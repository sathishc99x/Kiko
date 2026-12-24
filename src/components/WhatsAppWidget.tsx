import { useState } from 'react';
import {
  ArrowUpRight,
  Headphones,
  Package,
  Phone,
  Smartphone,
  X,
} from 'lucide-react';
import { useKikoLang } from '../lib/i18n.ts';

export const KIKO_SUPPORT_PHONE_DISPLAY = '+91 93630 64319';
export const KIKO_SUPPORT_PHONE_TEL = '+919363064319';
export const KIKO_WHATSAPP_DIGITS = '919363064319';

export function getWhatsAppHref(message: string): string {
  return `https://wa.me/${KIKO_WHATSAPP_DIGITS}?text=${encodeURIComponent(message)}`;
}

export function WhatsAppIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.86 9.86 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm5.8 14.12c-.24.68-1.41 1.3-1.95 1.38-.5.07-1.12.11-1.81-.11-.42-.13-.95-.31-1.64-.61-2.89-1.25-4.78-4.17-4.92-4.36-.14-.19-1.17-1.56-1.17-2.97s.74-2.1 1-2.39c.26-.29.57-.36.76-.36h.55c.18 0 .41-.07.64.49.24.57.82 1.99.89 2.14.07.14.12.31.02.5-.1.19-.14.31-.29.48-.14.17-.3.37-.43.5-.14.14-.29.3-.13.59.17.29.74 1.22 1.59 1.97 1.09.97 2.01 1.27 2.3 1.42.29.14.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.38-.24.64-.14.26.1 1.67.79 1.96.93.29.14.48.21.55.33.07.12.07.68-.17 1.36Z" />
    </svg>
  );
}

export function WhatsAppWidget() {
  const [open, setOpen] = useState(false);
  const [lang] = useKikoLang();

  const quickActions =
    lang === 'ta'
      ? [
          {
            icon: Headphones,
            title: 'ஆர்டர் & டெலிவரி உதவி',
            sub: 'உடனடி வாடிக்கையாளர் ஆதரவு',
            message: 'வணக்கம் KIKO, எனது ஆர்டர் பற்றி உதவி தேவை.',
          },
          {
            icon: Smartphone,
            title: 'மொபைல் ரீசார்ஜ் / தகவல்',
            sub: 'ரீசார்ஜ் மற்றும் கட்டண உதவி',
            message: 'வணக்கம் KIKO, மொபைல் ரீசார்ஜ் பற்றி தெரிந்துகொள்ள வேண்டும்.',
          },
          {
            icon: Package,
            title: 'பார்சல் அனுப்ப',
            sub: 'சென்னையில் உடனடி பிக்கப்',
            message: 'வணக்கம் KIKO, நான் சென்னையில் பார்சல் அனுப்ப விரும்புகிறேன்.',
          },
        ]
      : [
          {
            icon: Headphones,
            title: 'Order & Delivery Help',
            sub: 'Instant customer support',
            message: 'Hi KIKO, I need help with my order.',
          },
          {
            icon: Smartphone,
            title: 'Mobile Recharge & Enquiry',
            sub: 'Quick recharge or payment help',
            message: 'Hi KIKO, I would like to enquire about mobile recharge.',
          },
          {
            icon: Package,
            title: 'Express Parcel Pickup',
            sub: 'Same-hour Chennai dispatch',
            message: 'Hi KIKO, I want to book an express parcel in Chennai.',
          },
        ];

  return (
    <div className="fixed bottom-20 left-4 z-40 sm:bottom-6 sm:left-6">
      {open && (
        <div
          className="animate-kiko-modal mb-3 w-[310px] overflow-hidden rounded-[24px] border border-[#E8E5F2] bg-white shadow-[0_24px_60px_-16px_rgba(25,22,34,0.32)]"
          role="dialog"
          aria-label="KIKO WhatsApp Support"
        >
          {/* Crisp Branded Header */}
          <div className="relative bg-gradient-to-br from-[#3B0764] via-[#5B21B6] to-[#7C3AED] px-5 py-4 text-white">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#25D366] text-white shadow-md">
                  <WhatsAppIcon className="h-5 w-5" />
                  <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#5B21B6] bg-[#D9F99D]" />
                </span>
                <div className="leading-tight">
                  <p className="font-display text-sm font-extrabold">
                    {lang === 'ta' ? 'KIKO வாட்ஸ்அப் உதவி' : 'KIKO WhatsApp'}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] font-semibold text-[#D9F99D]">
                    {KIKO_SUPPORT_PHONE_DISPLAY}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
                aria-label="Close WhatsApp menu"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="mt-2.5 text-[11px] text-white/85">
              {lang === 'ta'
                ? 'பொதுவாக சில நிமிடங்களில் பதில் கிடைக்கும்.'
                : 'Typically replies in a few minutes · Chennai.'}
            </p>
          </div>

          {/* Quick WhatsApp Actions */}
          <div className="space-y-2 p-3.5">
            {quickActions.map((item) => {
              const Icon = item.icon;
              return (
                <a
                  key={item.title}
                  href={getWhatsAppHref(item.message)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-center gap-3 rounded-2xl border border-[#E8E5F2] bg-[#F8F7FC] p-3 transition-all hover:border-[#25D366]/60 hover:bg-[#25D366]/[0.06]"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#5B21B6] shadow-sm transition-colors group-hover:bg-[#25D366] group-hover:text-white">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1 leading-tight">
                    <p className="truncate text-xs font-bold text-[#191622]">{item.title}</p>
                    <p className="mt-0.5 truncate text-[11px] text-[#777386]">{item.sub}</p>
                  </div>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-[#777386] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#16A34A]" />
                </a>
              );
            })}
          </div>

          {/* Call & Direct Chat Footer */}
          <div className="flex gap-2 border-t border-[#E8E5F2] bg-[#F8F7FC]/70 p-3">
            <a
              href={`tel:${KIKO_SUPPORT_PHONE_TEL}`}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E8E5F2] bg-white py-2.5 text-xs font-bold text-[#191622] transition-colors hover:border-[#5B21B6] hover:text-[#5B21B6]"
            >
              <Phone className="h-3.5 w-3.5" />
              {lang === 'ta' ? 'அழைக்க' : 'Call'}
            </a>
            <a
              href={getWhatsAppHref('Hi KIKO, I would like to connect on WhatsApp.')}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-[1.4] items-center justify-center gap-1.5 rounded-xl bg-[#25D366] py-2.5 text-xs font-bold text-white shadow-sm transition-all hover:bg-[#1FB857] active:scale-[0.98]"
            >
              <WhatsAppIcon className="h-4 w-4" />
              {lang === 'ta' ? 'சாட் தொடங்கு' : 'Start Chat'}
            </a>
          </div>
        </div>
      )}

      {/* Floating WhatsApp Trigger Pill */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="group relative flex h-12 items-center gap-2 rounded-full bg-gradient-to-r from-[#1FA855] to-[#25D366] px-3.5 text-white shadow-[0_14px_30px_-8px_rgba(37,211,102,0.6)] transition-all duration-200 hover:scale-[1.04] active:scale-95 sm:px-4"
        aria-label="Open WhatsApp support"
      >
        {!open && (
          <span
            className="animate-kiko-pulse-ring pointer-events-none absolute inset-0 rounded-full bg-[#25D366]"
            aria-hidden="true"
          />
        )}
        <span className="relative flex items-center justify-center">
          {open ? <X className="h-5 w-5" /> : <WhatsAppIcon className="h-5 w-5" />}
        </span>
        <span className="relative hidden text-xs font-extrabold tracking-tight sm:inline">
          WhatsApp
        </span>
      </button>
    </div>
  );
}
