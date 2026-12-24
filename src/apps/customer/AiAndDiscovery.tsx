import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Loader2,
  Plus,
  Scale,
  Send,
  Sparkles,
  Star,
  Store,
  Upload,
  X,
} from 'lucide-react';
import { useKiko } from '../../context/KikoContext.tsx';
import { apiRequest } from '../../lib/api.ts';
import { useKikoLang } from '../../lib/i18n.ts';
import { KikoImage } from '../../lib/images.tsx';
import { formatMoney, type Product } from '../../shared/types.ts';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  suggestedProductIds?: string[];
  suggestedBundleName?: string;
  isError?: boolean;
}

const QUICK_PROMPTS = {
  en: [
    'High-protein dinner under ₹350',
    'Morning breakfast & fruit basket',
    'Gift ideas under ₹600',
    'Healthy skincare routine',
  ],
  ta: [
    '₹350க்குள் இரவு உணவு',
    'காலை பழங்கள் & பால் தொகுப்பு',
    '₹600க்குள் பரிசு பொருட்கள்',
    'சரும பராமரிப்பு பொருட்கள்',
  ],
};

export function AiAssistantModal({
  open,
  onClose,
  onSelectProduct,
}: {
  open: boolean;
  onClose: () => void;
  onSelectProduct: (p: Product) => void;
}) {
  const [lang] = useKikoLang();
  const { products, addToCart, toast } = useKiko();
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text:
        lang === 'ta'
          ? 'வணக்கம்! நான் உங்கள் KIKO AI உதவியாளர். உணவு, மளிகை, பரிசு அல்லது அழகுப் பொருட்கள் குறித்து கேளுங்கள் — உடனே பரிந்துரைக்கிறேன்!'
          : 'Hi! I am your KIKO AI Shopping Assistant. Ask me for meal ideas, budget bundles, gifts, or daily essentials in English or Tamil.',
    },
  ]);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [open, messages, loading]);

  if (!open) return null;

  const sendMessage = async (textOverride?: string) => {
    const query = (textOverride ?? input).trim();
    if (!query || loading) return;

    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', text: query };
    setMessages((prev) => [...prev, userMsg]);
    if (!textOverride) setInput('');
    setLoading(true);

    try {
      const historyPayload = messages
        .filter((m) => m.id !== 'welcome' && !m.isError)
        .slice(-6)
        .map((m) => ({ role: m.role, text: m.text }));

      const res = await apiRequest<{
        reply: string;
        suggestedProductIds: string[];
        suggestedBundleName?: string;
      }>('/api/ai/assistant', {
        method: 'POST',
        body: JSON.stringify({ message: query, lang, history: historyPayload }),
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.reply,
          suggestedProductIds: res.suggestedProductIds,
          suggestedBundleName: res.suggestedBundleName,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: err instanceof Error ? err.message : 'Unable to reach KIKO AI right now. Please try again.',
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const addAll = (items: Product[]) => {
    items.forEach((p) => {
      if (p.inStock) addToCart(p);
    });
    toast(`Added ${items.length} suggested items`, 'success');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#140E24]/60 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="flex h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-t-[28px] border border-[#E8E5F2] bg-white shadow-2xl sm:h-[640px] sm:rounded-[28px]">
        {/* Header */}
        <div className="flex items-center justify-between bg-gradient-to-r from-[#5B21B6] via-[#6D28D9] to-[#7C3AED] px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#D9F99D] text-[#191622] shadow-sm">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-base font-extrabold tracking-tight">
                {lang === 'ta' ? 'KIKO AI உதவியாளர்' : 'KIKO AI Assistant'}
              </h2>
              <p className="text-[11px] text-white/80">
                {lang === 'ta' ? 'தமிழ் & ஆங்கிலத்தில் ஸ்மார்ட் ஷாப்பிங்' : 'Smart shopping in English & Tamil'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI assistant"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 space-y-4 overflow-y-auto bg-[#F8F7FC] p-4 sm:p-5">
          {messages.map((msg) => {
            const suggested = (msg.suggestedProductIds || [])
              .map((id) => products.find((p) => p.id === id))
              .filter((p): p is Product => Boolean(p));

            return (
              <div key={msg.id} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm ${
                    msg.role === 'user'
                      ? 'rounded-br-md bg-[#5B21B6] text-white'
                      : msg.isError
                      ? 'rounded-bl-md border border-red-200 bg-red-50 text-red-700'
                      : 'rounded-bl-md border border-[#E8E5F2] bg-white text-[#191622]'
                  }`}
                >
                  {msg.text}
                </div>

                {suggested.length > 0 && (
                  <div className="mt-2.5 w-full space-y-2">
                    {msg.suggestedBundleName && (
                      <div className="flex items-center justify-between px-1">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#5B21B6]">
                          {msg.suggestedBundleName}
                        </span>
                        {suggested.length > 1 && (
                          <button
                            type="button"
                            onClick={() => addAll(suggested)}
                            className="rounded-full bg-[#D9F99D] px-3 py-1 text-[11px] font-extrabold text-[#191622] hover:bg-[#c8f377]"
                          >
                            + Add all ({suggested.length})
                          </button>
                        )}
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-2.5">
                      {suggested.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center gap-2.5 rounded-2xl border border-[#E8E5F2] bg-white p-2 shadow-sm transition hover:border-[#5B21B6]/35"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onSelectProduct(p);
                              onClose();
                            }}
                            className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[#F4F3F8]"
                          >
                            <KikoImage imageKey={p.imageKey} productName={p.name} alt={p.name} />
                          </button>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-bold text-[#191622]">{p.name}</p>
                            <div className="mt-0.5 flex items-center justify-between gap-1">
                              <span className="text-xs font-extrabold text-[#5B21B6]">{formatMoney(p.price)}</span>
                              <button
                                type="button"
                                onClick={() => addToCart(p)}
                                className="flex h-6 w-6 items-center justify-center rounded-full bg-[#5B21B6] text-white hover:bg-[#7C3AED]"
                                aria-label={`Add ${p.name}`}
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {loading && (
            <div className="flex items-center gap-2 rounded-2xl border border-[#E8E5F2] bg-white px-4 py-3 text-xs font-semibold text-[#5B21B6] w-fit">
              <Loader2 className="h-4 w-4 animate-spin" />
              {lang === 'ta' ? 'சிறந்த பொருட்களைத் தேடுகிறேன்…' : 'Finding the best picks for you…'}
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Quick prompts */}
        <div className="flex gap-2 overflow-x-auto border-t border-[#E8E5F2] bg-white px-4 py-2.5">
          {QUICK_PROMPTS[lang].map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => sendMessage(prompt)}
              className="shrink-0 rounded-full border border-[#E8E5F2] bg-[#F8F7FC] px-3 py-1.5 text-[11px] font-semibold text-[#4B4659] transition hover:border-[#5B21B6] hover:text-[#5B21B6]"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="flex items-center gap-2 border-t border-[#E8E5F2] bg-white px-4 py-3"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={lang === 'ta' ? 'என்ன வேண்டும் என்று கேளுங்கள்…' : 'Ask for snacks, dinner, gifts, or a budget basket…'}
            className="flex-1 rounded-xl border border-[#E8E5F2] bg-[#F8F7FC] px-3.5 py-2.5 text-sm text-[#191622] outline-none focus:border-[#5B21B6]"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#5B21B6] text-white transition hover:bg-[#7C3AED] disabled:opacity-40"
            aria-label="Send message"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}

async function compressImageToBase64(file: File): Promise<{ base64: string; mimeType: 'image/jpeg' | 'image/png' | 'image/webp'; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxDim = 900;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const scale = maxDim / Math.max(width, height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas unavailable'));
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.82);
        const base64 = compressed.split(',')[1] || '';
        resolve({ base64, mimeType: 'image/jpeg', previewUrl: compressed });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function VisualSearchModal({
  open,
  onClose,
  onSelectProduct,
  onApplyQuery,
}: {
  open: boolean;
  onClose: () => void;
  onSelectProduct: (p: Product) => void;
  onApplyQuery: (q: string) => void;
}) {
  const [lang] = useKikoLang();
  const { products, addToCart } = useKiko();
  const fileRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{
    detectedItem: string;
    query: string;
    confidence: string;
    matchedProductIds: string[];
  } | null>(null);

  if (!open) return null;

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please upload a JPG, PNG, or WebP photo.');
      return;
    }
    setError('');
    setResult(null);
    setLoading(true);
    try {
      const { base64, mimeType, previewUrl } = await compressImageToBase64(file);
      setPreview(previewUrl);
      const res = await apiRequest<{
        detectedItem: string;
        query: string;
        confidence: string;
        matchedProductIds: string[];
      }>('/api/ai/visual-search', {
        method: 'POST',
        body: JSON.stringify({ imageBase64: base64, mimeType }),
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze this image right now.');
    } finally {
      setLoading(false);
    }
  };

  const matched = (result?.matchedProductIds || [])
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140E24]/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg overflow-hidden rounded-[28px] border border-[#E8E5F2] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E8E5F2] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#5B21B6]/10 text-[#5B21B6]">
              <Camera className="h-4.5 w-4.5" />
            </span>
            <div>
              <h2 className="font-display text-base font-extrabold text-[#191622]">
                {lang === 'ta' ? 'படம் மூலம் தேடு' : 'Visual Product Search'}
              </h2>
              <p className="text-[11px] text-[#777386]">
                {lang === 'ta' ? 'பொருளின் புகைப்படத்தைப் பதிவேற்றுங்கள்' : 'Snap or upload any product photo to find matches'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close visual search"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E8E5F2] text-[#6B667B] hover:text-[#191622]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />

          <div
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleFile(e.dataTransfer.files?.[0]);
            }}
            className="flex cursor-pointer flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed border-[#5B21B6]/25 bg-[#F8F7FC] p-6 text-center transition hover:border-[#5B21B6]/60"
          >
            {preview ? (
              <img src={preview} alt="Uploaded preview" className="h-36 w-36 rounded-2xl object-cover shadow-sm" />
            ) : (
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#5B21B6]/10 text-[#5B21B6]">
                <Upload className="h-5 w-5" />
              </span>
            )}
            <p className="text-sm font-bold text-[#191622]">
              {preview ? 'Tap to try another photo' : 'Upload or snap a product photo'}
            </p>
            <p className="text-xs text-[#777386]">JPG, PNG, or WebP · Matched securely against KIKO catalog</p>
          </div>

          {loading && (
            <div className="flex items-center justify-center gap-2 rounded-xl bg-[#5B21B6]/5 py-3 text-xs font-bold text-[#5B21B6]">
              <Loader2 className="h-4 w-4 animate-spin" />
              Scanning photo & matching KIKO products…
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          {result && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F8F7FC] px-3.5 py-2.5">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#777386]">Detected item</p>
                  <p className="text-sm font-extrabold text-[#191622]">{result.detectedItem}</p>
                </div>
                {result.query && (
                  <button
                    type="button"
                    onClick={() => {
                      onApplyQuery(result.query);
                      onClose();
                    }}
                    className="rounded-full bg-[#5B21B6] px-3 py-1 text-[11px] font-bold text-white hover:bg-[#7C3AED]"
                  >
                    Search “{result.query}”
                  </button>
                )}
              </div>

              {matched.length === 0 ? (
                <p className="text-center text-xs text-[#777386]">No close in-stock matches found yet. Try another angle or search by name.</p>
              ) : (
                <div className="grid max-h-52 grid-cols-2 gap-2.5 overflow-y-auto pr-1">
                  {matched.map((p) => (
                    <div key={p.id} className="flex items-center gap-2 rounded-xl border border-[#E8E5F2] bg-white p-2">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectProduct(p);
                          onClose();
                        }}
                        className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-[#F4F3F8]"
                      >
                        <KikoImage imageKey={p.imageKey} productName={p.name} alt={p.name} />
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-[#191622]">{p.name}</p>
                        <div className="mt-0.5 flex items-center justify-between">
                          <span className="text-xs font-extrabold text-[#5B21B6]">{formatMoney(p.price)}</span>
                          <button
                            type="button"
                            onClick={() => addToCart(p)}
                            className="rounded-md bg-[#D9F99D] px-2 py-0.5 text-[10px] font-extrabold text-[#191622]"
                          >
                            + Add
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function PriceCompareModal({
  product,
  onClose,
  onSelectProduct,
}: {
  product: Product | null;
  onClose: () => void;
  onSelectProduct: (p: Product) => void;
}) {
  const { products, stores, addToCart } = useKiko();

  const peers = useMemo(() => {
    if (!product) return [];
    const sameCat = products
      .filter((p) => p.categoryId === product.categoryId)
      .sort((a, b) => a.price - b.price);
    return sameCat.slice(0, 4);
  }, [product, products]);

  if (!product) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140E24]/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl overflow-hidden rounded-[28px] border border-[#E8E5F2] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E8E5F2] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#5B21B6]/10 text-[#5B21B6]">
              <Scale className="h-4.5 w-4.5" />
            </span>
            <div>
              <h2 className="font-display text-base font-extrabold text-[#191622]">Price Comparison</h2>
              <p className="text-[11px] text-[#777386]">Side-by-side comparison across this category</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comparison"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E8E5F2] text-[#6B667B] hover:text-[#191622]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-x-auto p-5">
          <table className="w-full min-w-[480px] border-separate border-spacing-x-2 border-spacing-y-0 text-left text-xs">
            <thead>
              <tr>
                <th className="pb-3 text-[11px] font-bold uppercase tracking-wider text-[#777386]">Metric</th>
                {peers.map((p, idx) => (
                  <th key={p.id} className="pb-3 align-top">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectProduct(p);
                        onClose();
                      }}
                      className={`flex w-full flex-col items-start gap-1.5 rounded-2xl border p-2.5 text-left transition hover:border-[#5B21B6] ${
                        p.id === product.id ? 'border-[#5B21B6] bg-[#5B21B6]/5' : 'border-[#E8E5F2] bg-[#F8F7FC]'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-1">
                        <div className="h-10 w-10 overflow-hidden rounded-lg bg-white">
                          <KikoImage imageKey={p.imageKey} productName={p.name} alt={p.name} />
                        </div>
                        {idx === 0 && (
                          <span className="rounded-full bg-[#D9F99D] px-2 py-0.5 text-[9px] font-extrabold text-[#191622]">
                            Lowest
                          </span>
                        )}
                      </div>
                      <span className="line-clamp-2 text-[11px] font-bold text-[#191622]">{p.name}</span>
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EDF8]">
              <tr>
                <td className="py-2.5 font-semibold text-[#6B667B]">Price</td>
                {peers.map((p) => (
                  <td key={p.id} className="py-2.5 font-display text-sm font-extrabold text-[#5B21B6]">
                    {formatMoney(p.price)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 font-semibold text-[#6B667B]">Savings</td>
                {peers.map((p) => {
                  const pct = p.mrp > p.price ? Math.round(((p.mrp - p.price) / p.mrp) * 100) : 0;
                  return (
                    <td key={p.id} className="py-2.5 font-bold text-[#16A34A]">
                      {pct > 0 ? `${pct}% off (${formatMoney(p.mrp - p.price)})` : 'Best net price'}
                    </td>
                  );
                })}
              </tr>
              <tr>
                <td className="py-2.5 font-semibold text-[#6B667B]">Pack size</td>
                {peers.map((p) => (
                  <td key={p.id} className="py-2.5 text-[#3C3749]">{p.unitLabel}</td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 font-semibold text-[#6B667B]">Rating</td>
                {peers.map((p) => (
                  <td key={p.id} className="py-2.5">
                    <span className="inline-flex items-center gap-1 font-bold text-[#191622]">
                      <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                      {p.rating.toFixed(1)}
                    </span>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 font-semibold text-[#6B667B]">Store & ETA</td>
                {peers.map((p) => {
                  const st = stores.find((s) => s.id === p.storeId);
                  return (
                    <td key={p.id} className="py-2.5 text-[#4B4659]">
                      <span className="inline-flex items-center gap-1 font-semibold">
                        <Store className="h-3 w-3 text-[#5B21B6]" />
                        {st?.deliveryTimeMin || 18} min
                      </span>
                    </td>
                  );
                })}
              </tr>
              <tr>
                <td className="pt-3" />
                {peers.map((p) => (
                  <td key={p.id} className="pt-3">
                    <button
                      type="button"
                      onClick={() => addToCart(p)}
                      className="inline-flex w-full items-center justify-center gap-1 rounded-xl bg-[#5B21B6] px-2 py-2 text-[11px] font-bold text-white hover:bg-[#7C3AED]"
                    >
                      <Check className="h-3 w-3" /> Add
                    </button>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
