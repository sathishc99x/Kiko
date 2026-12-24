import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Info,
  X,
} from 'lucide-react';
import { AuthModal } from './components/AuthModal.tsx';
import {
  getWhatsAppHref,
  KIKO_SUPPORT_PHONE_DISPLAY,
  WhatsAppIcon,
  WhatsAppWidget,
} from './components/WhatsAppWidget.tsx';
import { KikoProvider, useKiko } from './context/KikoContext.tsx';
import { CustomerApp } from './apps/customer/CustomerApp.tsx';
import { useCustomerFeatures } from './lib/customerStore.ts';

function KikoWorkspace() {
  const {
    cartConflict,
    resolveCartConflict,
    cartStoreId,
    cartStoreName,
    cartItems,
    toast,
    toasts,
    dismissToast,
  } = useKiko();
  const { parkStoreCart } = useCustomerFeatures();
  const [cartOpen, setCartOpen] = useState(false);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const navigateCustomer = (path: string) => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    window.dispatchEvent(new CustomEvent('kiko:navigate', { detail: { path } }));
  };

  return (
    <div className="min-h-screen bg-[#F8F7FC] text-[#191622]">
      {mapsQuotaExceeded && (
        <div className="sticky top-0 z-50 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-xs text-amber-900 shadow-sm md:text-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-amber-950 underline hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      {/* Unified flagship two-tier sticky header + storefront inside CustomerApp */}
      <CustomerApp cartOpen={cartOpen} setCartOpen={setCartOpen} />

      {/* Quiet Footer with Customer SEO & WhatsApp Links */}
      <footer className="border-t border-[#E8E5F2] bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 py-8 text-xs text-[#777386] sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display text-sm font-extrabold text-[#5B21B6]">KIKO</span>
            <span aria-hidden="true">·</span>
            <span>Everything You Need. Delivered.</span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <a
              href={getWhatsAppHref('Hi KIKO, I need help.')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-mono font-bold text-[#16A34A] hover:underline"
            >
              <WhatsAppIcon className="h-3.5 w-3.5" />
              {KIKO_SUPPORT_PHONE_DISPLAY}
            </a>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            {[
              { label: 'Food', path: '/food' },
              { label: 'Groceries', path: '/groceries' },
              { label: 'Pharmacy', path: '/pharmacy' },
              { label: 'Electronics', path: '/electronics' },
              { label: 'About', path: '/about' },
              { label: 'Contact', path: '/contact' },
            ].map((link) => (
              <a
                key={link.path}
                href={link.path}
                onClick={(e) => {
                  e.preventDefault();
                  navigateCustomer(link.path);
                }}
                className="hover:text-[#5B21B6] transition-colors whitespace-nowrap"
              >
                {link.label}
              </a>
            ))}
          </div>
        </div>
      </footer>

      {/* Single-store Cart Conflict Modal */}
      {cartConflict && (
        <div className="animate-kiko-backdrop fixed inset-0 z-50 flex items-center justify-center bg-[#191622]/45 p-4 backdrop-blur-[2px]">
          <div className="animate-kiko-modal w-full max-w-sm rounded-2xl border border-[#E8E5F2] bg-white p-6 shadow-xl">
            <h3 className="font-display text-lg font-bold text-[#191622]">Replace items in bag?</h3>
            <p className="mt-2 text-sm text-[#777386]">
              Each KIKO order belongs to one store. Your bag currently has items from <span className="font-semibold text-[#191622]">{cartConflict.existingStoreName}</span>. Start a new basket from <span className="font-semibold text-[#191622]">{cartConflict.newStoreName}</span>?
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  if (cartStoreId && cartItems.length > 0) {
                    const prevStore = cartStoreName || cartConflict.existingStoreName;
                    parkStoreCart(cartStoreId, prevStore, cartItems);
                    toast(`Saved ${prevStore} bag in Cart Drawer`, 'success');
                  }
                  resolveCartConflict(true);
                }}
                className="kiko-btn-glow w-full rounded-xl bg-[#5B21B6] py-2.5 text-xs font-semibold text-white hover:bg-[#7C3AED]"
              >
                Save current &amp; switch
              </button>
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => resolveCartConflict(false)}
                  className="flex-1 rounded-xl border border-[#E8E5F2] py-2.5 text-xs font-semibold text-[#191622] hover:bg-[#F8F7FC]"
                >
                  Keep current
                </button>
                <button
                  type="button"
                  onClick={() => resolveCartConflict(true)}
                  className="flex-1 rounded-xl border border-[#E8E5F2] py-2.5 text-xs font-semibold text-[#DC2626] hover:bg-red-50"
                >
                  Discard &amp; replace
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <AuthModal />
      <WhatsAppWidget />

      {/* Toast stack with animated countdown bar */}
      <div className="pointer-events-none fixed bottom-20 right-4 z-50 flex flex-col gap-2 sm:bottom-6 sm:right-6">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`animate-kiko-toast pointer-events-auto relative overflow-hidden flex items-center gap-3 rounded-xl border px-4 py-3 text-xs font-medium shadow-lg ${
              t.tone === 'error'
                ? 'border-[#DC2626]/25 bg-red-50 text-[#DC2626]'
                : t.tone === 'success'
                  ? 'border-[#16A34A]/25 bg-white text-[#191622]'
                  : 'border-[#E8E5F2] bg-white text-[#191622]'
            }`}
          >
            {t.tone === 'error' ? (
              <AlertCircle className="h-4 w-4 shrink-0 text-[#DC2626]" aria-hidden="true" />
            ) : t.tone === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" aria-hidden="true" />
            ) : (
              <Info className="h-4 w-4 shrink-0 text-[#7C3AED]" aria-hidden="true" />
            )}
            <span>{t.title}</span>
            <button type="button" onClick={() => dismissToast(t.id)} className="text-[#777386] hover:text-[#191622]" aria-label="Dismiss alert">
              <X className="h-3.5 w-3.5" />
            </button>
            <span
              className={`animate-kiko-toast-bar absolute bottom-0 left-0 h-[2px] w-full ${
                t.tone === 'error'
                  ? 'bg-[#DC2626]'
                  : t.tone === 'success'
                    ? 'bg-[#16A34A]'
                    : 'bg-[#7C3AED]'
              }`}
              aria-hidden="true"
            />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <KikoProvider>
      <KikoWorkspace />
    </KikoProvider>
  );
}
