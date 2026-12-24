import {
  ArrowLeft,
  ArrowUpRight,
  ChevronRight,
  Clock,
  Headphones,
  Mail,
  MapPin,
  Package,
  Phone,
  Search,
  ShieldCheck,
  Smartphone,
  Store,
  Truck,
  Zap,
} from 'lucide-react';
import {
  getWhatsAppHref,
  KIKO_SUPPORT_PHONE_DISPLAY,
  KIKO_SUPPORT_PHONE_TEL,
  WhatsAppIcon,
} from '../../components/WhatsAppWidget.tsx';
import { KikoImage } from '../../lib/images.tsx';
import { formatMoney, type StoreProfile } from '../../shared/types.ts';

export function SeoBreadcrumbs({
  items,
  onNavigate,
}: {
  items: { label: string; onClick?: () => void }[];
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-[#777386]">
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <span key={item.label} className="inline-flex items-center gap-1.5">
            {idx > 0 && <ChevronRight className="h-3 w-3 shrink-0" aria-hidden="true" />}
            {isLast || !item.onClick ? (
              <span className={isLast ? 'font-semibold text-[#191622]' : ''}>{item.label}</span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  item.onClick?.();
                  onNavigate?.();
                }}
                className="hover:text-[#5B21B6] transition-colors"
              >
                {item.label}
              </button>
            )}
          </span>
        );
      })}
    </nav>
  );
}

export function AboutPage({ onHome, onStores }: { onHome: () => void; onStores: () => void }) {
  return (
    <article className="animate-kiko-in space-y-8">
      <SeoBreadcrumbs items={[{ label: 'Home', onClick: onHome }, { label: 'About KIKO' }]} />

      <div className="overflow-hidden rounded-[28px] bg-gradient-to-br from-[#3B0764] via-[#5B21B6] to-[#7C3AED] p-8 text-white sm:p-12">
        <p className="text-xs font-bold uppercase tracking-wider text-[#D9F99D]">About KIKO</p>
        <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
          Everything You Need. Delivered with KIKO.
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/85 sm:text-base">
          KIKO is a local multi-category delivery platform designed for Chennai neighborhoods. We bring restaurants, grocery stores, fresh produce markets, pharmacies, electronics retailers, and express parcel couriers together in one fast, transparent checkout.
        </p>
      </div>

      <section className="space-y-4">
        <h2 className="font-display text-2xl font-extrabold text-[#191622]">Why Choose KIKO?</h2>
        <div className="grid gap-5 sm:grid-cols-3">
          {[
            {
              icon: Store,
              title: 'Local Partner Network',
              body: 'Every food order, grocery basket, and boutique purchase is fulfilled directly by participating local stores near you.',
            },
            {
              icon: ShieldCheck,
              title: 'Verified OTP Handoff',
              body: 'Orders are protected with a private 4-digit delivery verification code and server-verified online payment checks.',
            },
            {
              icon: Zap,
              title: 'One Unified Platform',
              body: 'Order dinner, restock your kitchen, pick up healthcare essentials, or send a parcel across Chennai without juggling apps.',
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.title} className="rounded-2xl border border-[#E8E5F2] bg-white p-6">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#5B21B6]/10 text-[#5B21B6]">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 font-display text-base font-extrabold text-[#191622]">{card.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#777386]">{card.body}</p>
              </div>
            );
          })}
        </div>
      </section>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={onStores}
          className="rounded-full bg-[#5B21B6] px-6 py-3 text-xs font-bold text-white hover:bg-[#7C3AED]"
        >
          Browse all categories
        </button>
        <button
          type="button"
          onClick={onHome}
          className="flex items-center gap-1.5 rounded-full border border-[#E8E5F2] bg-white px-5 py-3 text-xs font-bold text-[#191622] hover:border-[#5B21B6]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
        </button>
      </div>
    </article>
  );
}

export function ContactPage({
  supportEmail,
  supportPhone,
  onHome,
  onProfileSupport,
}: {
  supportEmail: string;
  supportPhone: string;
  onHome: () => void;
  onProfileSupport: () => void;
}) {
  const displayPhone = supportPhone || KIKO_SUPPORT_PHONE_DISPLAY;
  return (
    <article className="animate-kiko-in space-y-8">
      <SeoBreadcrumbs items={[{ label: 'Home', onClick: onHome }, { label: 'Contact KIKO' }]} />

      <div>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#191622]">
          Contact KIKO Support &amp; WhatsApp Desk
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#777386]">
          Instant help with orders, delivery updates, mobile recharge enquiries, and local store partnerships in Chennai, Tamil Nadu.
        </p>
      </div>

      {/* Flagship WhatsApp + Phone Action Card */}
      <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#2E0650] via-[#5B21B6] to-[#7C3AED] p-7 text-white shadow-[0_24px_54px_-22px_rgba(91,33,182,0.55)] sm:p-9">
        <div className="animate-kiko-float pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#25D366]/25 blur-3xl" aria-hidden="true" />
        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-bold text-[#D9F99D] backdrop-blur-md">
              <span className="h-2 w-2 rounded-full bg-[#25D366]" />
              WhatsApp &amp; Direct Call Available
            </span>
            <h2 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
              {KIKO_SUPPORT_PHONE_DISPLAY}
            </h2>
            <p className="max-w-lg text-sm text-white/85">
              Message us directly on WhatsApp for order assistance, mobile recharge enquiries, parcel pickup, or quick support.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <a
              href={getWhatsAppHref('Hi KIKO, I need assistance.')}
              target="_blank"
              rel="noopener noreferrer"
              className="kiko-btn-glow inline-flex items-center gap-2 rounded-full bg-[#25D366] px-6 py-3.5 text-xs font-extrabold text-white shadow-lg hover:bg-[#1FB857]"
            >
              <WhatsAppIcon className="h-4 w-4" />
              Chat on WhatsApp
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
            <a
              href={`tel:${KIKO_SUPPORT_PHONE_TEL}`}
              className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-6 py-3.5 text-xs font-bold text-white backdrop-blur-md transition-colors hover:bg-white/20"
            >
              <Phone className="h-3.5 w-3.5 text-[#D9F99D]" />
              Call Now
            </a>
          </div>
        </div>
      </section>

      <div className="grid gap-5 md:grid-cols-3">
        <a
          href={`mailto:${supportEmail}`}
          className="kiko-card-lift rounded-2xl border border-[#E8E5F2] bg-white p-6"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#5B21B6]/10 text-[#5B21B6]">
            <Mail className="h-5 w-5" />
          </span>
          <h2 className="mt-3 font-display text-base font-extrabold text-[#191622]">Email Support</h2>
          <p className="mt-1 text-sm text-[#777386]">{supportEmail}</p>
        </a>
        <a
          href={`tel:${KIKO_SUPPORT_PHONE_TEL}`}
          className="kiko-card-lift rounded-2xl border border-[#E8E5F2] bg-white p-6"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#25D366]/15 text-[#16A34A]">
            <Phone className="h-5 w-5" />
          </span>
          <h2 className="mt-3 font-display text-base font-extrabold text-[#191622]">Phone &amp; WhatsApp</h2>
          <p className="mt-1 font-mono text-sm font-bold text-[#191622]">{displayPhone}</p>
        </a>
        <div className="kiko-card-lift rounded-2xl border border-[#E8E5F2] bg-white p-6">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D9F99D]/55 text-[#191622]">
            <MapPin className="h-5 w-5" />
          </span>
          <h2 className="mt-3 font-display text-base font-extrabold text-[#191622]">Primary Service Market</h2>
          <p className="mt-1 text-sm text-[#777386]">Chennai, Tamil Nadu, India</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <a
          href={getWhatsAppHref('Hi KIKO, I would like to enquire about mobile recharge.')}
          target="_blank"
          rel="noopener noreferrer"
          className="kiko-card-lift flex items-center justify-between gap-4 rounded-2xl border border-[#E8E5F2] bg-white p-6"
        >
          <div className="flex items-center gap-3.5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#25D366]/12 text-[#16A34A]">
              <Smartphone className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-base font-extrabold text-[#191622]">Mobile Recharge &amp; Enquiry</h2>
              <p className="text-xs text-[#777386]">Message {KIKO_SUPPORT_PHONE_DISPLAY} on WhatsApp for quick help.</p>
            </div>
          </div>
          <ArrowUpRight className="h-4 w-4 shrink-0 text-[#16A34A]" />
        </a>

        <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#E8E5F2] bg-white p-6">
          <div className="flex items-center gap-3.5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#5B21B6]/10 text-[#5B21B6]">
              <Headphones className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-base font-extrabold text-[#191622]">Support Ticket Desk</h2>
              <p className="text-xs text-[#777386]">Raise a tracked request from your KIKO account.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onProfileSupport}
            className="kiko-btn-glow shrink-0 rounded-full bg-[#5B21B6] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#7C3AED]"
          >
            Open desk
          </button>
        </div>
      </div>
    </article>
  );
}

export function AllStoresPage({
  stores,
  onHome,
  onSelectStore,
}: {
  stores: StoreProfile[];
  onHome: () => void;
  onSelectStore: (storeId: string) => void;
}) {
  const publicStores = stores.filter((s) => s.slug !== 'kiko-express-hub');
  return (
    <section className="animate-kiko-in space-y-6">
      <SeoBreadcrumbs items={[{ label: 'Home', onClick: onHome }, { label: 'Stores' }]} />
      <div>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#191622]">
          Participating Local Stores
        </h1>
        <p className="mt-1 text-sm text-[#777386]">
          Explore verified restaurants, grocers, pharmacies, and specialty shops on KIKO.
        </p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {publicStores.map((store) => (
          <button
            key={store.id}
            type="button"
            onClick={() => onSelectStore(store.id)}
            className="group overflow-hidden rounded-2xl border border-[#E8E5F2] bg-white text-left transition-all hover:-translate-y-0.5 hover:border-[#7C3AED]/40 hover:shadow-lg"
          >
            <div className="aspect-[16/10] w-full overflow-hidden bg-[#F8F7FC]">
              <KikoImage
                imageKey={store.imageKey}
                productName={store.name}
                alt={`${store.name} on KIKO`}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
              />
            </div>
            <div className="p-5">
              <p className="flex items-center gap-2 text-xs text-[#777386]">
                <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3 text-[#5B21B6]" /> {store.deliveryTimeMin} min</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1"><Truck className="h-3 w-3" /> {formatMoney(store.deliveryFee)}</span>
              </p>
              <h2 className="mt-1.5 font-display text-lg font-extrabold text-[#191622]">{store.name}</h2>
              <p className="mt-0.5 text-xs text-[#777386]">{store.tagline}</p>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}

export function NotFoundPage({
  onHome,
  onSearch,
}: {
  onHome: () => void;
  onSearch: () => void;
}) {
  return (
    <section className="animate-kiko-in mx-auto max-w-lg py-16 text-center">
      <div className="rounded-3xl border border-[#E8E5F2] bg-white p-10">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#5B21B6]/10 text-[#5B21B6]">
          <Package className="h-8 w-8" />
        </div>
        <p className="mt-4 font-mono text-xs font-bold uppercase tracking-wider text-[#5B21B6]">Error 404</p>
        <h1 className="mt-2 font-display text-2xl font-extrabold text-[#191622]">Page not found</h1>
        <p className="mt-2 text-sm text-[#777386]">
          We couldn’t find that page. Explore food, groceries, pharmacy essentials, and local stores on KIKO.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={onHome}
            className="rounded-full bg-[#5B21B6] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#7C3AED]"
          >
            Back to Home
          </button>
          <button
            type="button"
            onClick={onSearch}
            className="flex items-center gap-1.5 rounded-full border border-[#E8E5F2] px-5 py-2.5 text-xs font-bold text-[#191622] hover:border-[#5B21B6]"
          >
            <Search className="h-3.5 w-3.5" /> Browse catalog
          </button>
        </div>
      </div>
    </section>
  );
}
