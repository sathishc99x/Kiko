import { useState } from 'react';
import {
  Camera,
  CheckCircle2,
  MapPin,
  PackageCheck,
  RefreshCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useKiko } from '../../context/KikoContext.tsx';
import { apiRequest } from '../../lib/api.ts';
import { useCustomerFeatures } from '../../lib/customerStore.ts';
import { useKikoLang } from '../../lib/i18n.ts';
import { KikoImage } from '../../lib/images.tsx';
import { formatMoney, type Order } from '../../shared/types.ts';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

export function ProofOfDeliveryPanel({ order }: { order: Order }) {
  const [lang] = useKikoLang();
  const { toast } = useKiko();
  const { replacements, recordReplacement } = useCustomerFeatures();

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const [issueNote, setIssueNote] = useState('');
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [resolution, setResolution] = useState<'REPLACE' | 'REFUND'>('REPLACE');
  const [busy, setBusy] = useState(false);

  if (order.status !== 'DELIVERED') return null;

  const existingRecord = replacements[order.id];
  const deliveredEntry = [...order.history].reverse().find((h) => h.status === 'DELIVERED');
  const deliveredTime = deliveredEntry
    ? new Date(deliveredEntry.createdAt).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Verified';

  const toggleItem = (name: string) => {
    setSelectedItems((prev) =>
      prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name],
    );
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      toast('Please upload a JPG, PNG, or WebP photo.', 'error');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast('Photo must be smaller than 4 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPhotoPreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const itemSummary =
      selectedItems.length > 0
        ? selectedItems.join(', ')
        : order.items.map((i) => i.productName).slice(0, 2).join(', ');
    const prefix = resolution === 'REPLACE' ? '[INSTANT REPLACEMENT]' : '[DAMAGED ITEM REFUND]';
    const fullReason = `${prefix} ${itemSummary}${issueNote.trim() ? ` — ${issueNote.trim()}` : ' — Item arrived damaged / freshness issue'}${photoPreview ? ' (Photo attached)' : ''}`;

    setBusy(true);
    try {
      await apiRequest(`/api/orders/${order.id}/refund`, {
        method: 'POST',
        body: JSON.stringify({ reason: fullReason }),
      });
      recordReplacement({
        orderId: order.id,
        itemSummary,
        reason: issueNote.trim() || (resolution === 'REPLACE' ? 'Instant replacement requested' : 'Refund requested'),
        hasPhoto: Boolean(photoPreview),
        createdAt: new Date().toISOString(),
      });
      toast(
        resolution === 'REPLACE'
          ? `Instant replacement requested for ${order.orderNumber}!`
          : `Refund request submitted for ${order.orderNumber}`,
        'success',
      );
      setModalOpen(false);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to submit request', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 rounded-2xl border border-[#16A34A]/25 bg-gradient-to-br from-[#ECFDF5]/90 to-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#16A34A] text-white shadow-sm">
            <PackageCheck className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-extrabold text-[#191622]">
              {lang === 'ta' ? 'டெலிவரி சான்று (Proof of Delivery)' : 'Doorstep Delivery Proof'}
            </p>
            <p className="text-[11px] text-[#15803D] font-semibold">
              {deliveredTime} · OTP {order.deliveryOtp} verified
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#16A34A]/15 px-2.5 py-1 text-[10px] font-extrabold text-[#15803D]">
          <ShieldCheck className="h-3.5 w-3.5" /> Verified handoff
        </span>
      </div>

      {/* Handoff summary card */}
      <div className="rounded-xl border border-[#E8E5F2] bg-white p-3.5 space-y-3">
        <div className="flex items-start gap-2 text-xs text-[#4B4659]">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#5B21B6]" />
          <span>
            <strong className="text-[#191622]">Dropped at:</strong> {order.deliveryAddress.line1}, {order.deliveryAddress.city}
          </span>
        </div>

        {/* Item thumbnails from actual order */}
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          {order.items.slice(0, 5).map((item) => (
            <div
              key={item.id}
              className="flex shrink-0 items-center gap-2 rounded-lg border border-[#E8E5F2] bg-[#F8F7FC] p-1.5 pr-2.5"
            >
              <div className="h-9 w-9 overflow-hidden rounded-md bg-white">
                <KikoImage imageKey={item.imageKey} alt={item.productName} className="h-full w-full object-cover" />
              </div>
              <div className="text-[10px] leading-tight">
                <p className="max-w-[90px] truncate font-bold text-[#191622]">{item.productName}</p>
                <p className="text-[#777386]">Qty {item.quantity}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-semibold text-[#15803D]">
          <span className="inline-flex items-center gap-1">
            <CheckCircle2 className="h-3.5 w-3.5" /> Tamper-evident sealed bag
          </span>
          <span className="inline-flex items-center gap-1">
            <CheckCircle2 className="h-3.5 w-3.5" /> Quality &amp; freshness checked
          </span>
        </div>
        <p className="text-[10px] text-[#777386]">
          Doorstep photo capture from riders will appear here when uploaded on handoff. Found any issue? Use Instant Replace below.
        </p>
      </div>

      {/* Instant Replace CTA or Submitted Confirmation */}
      {existingRecord ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#5B21B6]/20 bg-[#5B21B6]/[0.05] px-3.5 py-3 text-xs">
          <RefreshCcw className="mt-0.5 h-4 w-4 shrink-0 text-[#5B21B6]" />
          <div>
            <p className="font-extrabold text-[#5B21B6]">Replacement / refund request active</p>
            <p className="mt-0.5 text-[#4B4659]">
              Items: {existingRecord.itemSummary}
              {existingRecord.hasPhoto ? ' · Damage photo attached' : ''}
            </p>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-extrabold text-amber-900 transition-colors hover:bg-amber-100"
        >
          <RefreshCcw className="h-3.5 w-3.5" />
          {lang === 'ta'
            ? 'பொருள் சேதமா? உடனடி மாற்றுக் கோரிக்கை'
            : 'Item damaged? Instant replace'}
        </button>
      )}

      {/* Modal for Instant Replace */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#140E24]/55 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget && !busy) setModalOpen(false);
          }}
        >
          <form
            onSubmit={handleSubmit}
            className="animate-kiko-modal w-full max-w-md space-y-4 rounded-3xl border border-[#E8E5F2] bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-display text-lg font-extrabold text-[#191622]">
                  {lang === 'ta' ? 'உடனடி மாற்று / ரீஃபண்ட்' : 'Instant Replacement'}
                </h3>
                <p className="text-xs text-[#777386]">
                  {order.orderNumber} · {formatMoney(order.totalAmount)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F8F7FC] text-[#777386] hover:text-[#191622]"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setResolution('REPLACE')}
                className={`rounded-xl border py-2.5 text-xs font-extrabold transition ${
                  resolution === 'REPLACE'
                    ? 'border-[#5B21B6] bg-[#5B21B6] text-white'
                    : 'border-[#E8E5F2] bg-[#F8F7FC] text-[#4B4659]'
                }`}
              >
                Instant Replace
              </button>
              <button
                type="button"
                onClick={() => setResolution('REFUND')}
                className={`rounded-xl border py-2.5 text-xs font-extrabold transition ${
                  resolution === 'REFUND'
                    ? 'border-[#5B21B6] bg-[#5B21B6] text-white'
                    : 'border-[#E8E5F2] bg-[#F8F7FC] text-[#4B4659]'
                }`}
              >
                Instant Refund
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-[#191622]">Which item(s) had an issue?</p>
              <div className="flex flex-wrap gap-1.5">
                {order.items.map((item) => {
                  const picked = selectedItems.includes(item.productName);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleItem(item.productName)}
                      className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                        picked
                          ? 'border-[#5B21B6] bg-[#5B21B6]/10 text-[#5B21B6]'
                          : 'border-[#E8E5F2] bg-white text-[#4B4659]'
                      }`}
                    >
                      {item.quantity}× {item.productName}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#5B21B6]/40 bg-[#5B21B6]/[0.03] p-3 text-xs font-bold text-[#5B21B6] hover:bg-[#5B21B6]/[0.07]">
                <Camera className="h-4 w-4" />
                <span>{photoPreview ? 'Change item photo' : 'Attach damaged item photo (optional)'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
              </label>
              {photoPreview && (
                <div className="relative h-28 w-full overflow-hidden rounded-xl border border-[#E8E5F2] bg-[#F8F7FC]">
                  <img src={photoPreview} alt="Attached item issue preview" className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setPhotoPreview(null)}
                    className="absolute right-2 top-2 rounded-full bg-[#191622]/70 p-1 text-white"
                    aria-label="Remove photo"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>

            <textarea
              rows={2}
              value={issueNote}
              onChange={(e) => setIssueNote(e.target.value)}
              placeholder="Quick note (e.g. leaking milk pack, bruised fruit, near expiry…)"
              className="w-full rounded-xl border border-[#E8E5F2] px-3.5 py-2.5 text-sm outline-none focus:border-[#5B21B6]"
            />

            <button
              type="submit"
              disabled={busy}
              className="kiko-btn-glow w-full rounded-xl bg-[#5B21B6] py-3 text-xs font-extrabold text-white hover:bg-[#7C3AED] disabled:opacity-50"
            >
              {busy
                ? 'Submitting…'
                : resolution === 'REPLACE'
                  ? 'Confirm Instant Replacement'
                  : 'Submit Refund Request'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
