import { useMemo, useState } from 'react';
import { Copy, Minus, Plus, Users } from 'lucide-react';
import { WhatsAppIcon } from '../../components/WhatsAppWidget.tsx';
import { useKikoLang } from '../../lib/i18n.ts';
import { formatMoney } from '../../shared/types.ts';

export function SplitBillCard({
  defaultTotal,
  title = 'KIKO Order',
  onCopied,
  compact = false,
}: {
  defaultTotal: number;
  title?: string;
  onCopied?: (msg: string) => void;
  compact?: boolean;
}) {
  const [lang] = useKikoLang();
  const [customTotal, setCustomTotal] = useState<string>('');
  const [count, setCount] = useState(4);
  const [names, setNames] = useState<string[]>([]);
  const [roundUp, setRoundUp] = useState(false);

  const effectiveTotal = customTotal.trim() !== '' ? Math.max(0, Number(customTotal) || 0) : Math.max(0, defaultTotal);

  const shares = useMemo(() => {
    const safeCount = Math.max(2, Math.min(12, count));
    const exactBase = Math.floor(effectiveTotal / safeCount);
    const remainder = Math.round(effectiveTotal - exactBase * safeCount);
    return Array.from({ length: safeCount }, (_, i) => {
      const label = names[i]?.trim() || (i === 0 ? (lang === 'ta' ? 'நீங்கள்' : 'You') : `${lang === 'ta' ? 'நண்பர்' : 'Friend'} ${i}`);
      const rawAmount = exactBase + (i < remainder ? 1 : 0);
      const amount = roundUp ? Math.ceil(rawAmount / 5) * 5 : rawAmount;
      return { idx: i, label, amount };
    });
  }, [effectiveTotal, count, names, roundUp, lang]);

  const summaryText = useMemo(() => {
    const lines = [
      `🧾 *${title} — Split Bill*`,
      `Total: *${formatMoney(effectiveTotal)}* (${count} people)`,
      '',
      ...shares.map((s) => `• ${s.label}: ${formatMoney(s.amount)}`),
      '',
      'Please send your share via UPI. Ordered on KIKO ⚡',
    ];
    return lines.join('\n');
  }, [title, effectiveTotal, count, shares]);

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(summaryText)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      onCopied?.(lang === 'ta' ? 'பில் சுருக்கம் நகலெடுக்கப்பட்டது!' : 'Split bill summary copied!');
    } catch {
      onCopied?.('Ready to share on WhatsApp');
    }
  };

  const perHeadDisplay = shares[0]?.amount ?? 0;

  return (
    <div className={`rounded-2xl border border-[#E8E5F2] bg-white ${compact ? 'p-3.5' : 'p-4'} space-y-3.5`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#5B21B6]/10 text-[#5B21B6]">
            <Users className="h-4 w-4" />
          </span>
          <div>
            <p className="text-xs font-extrabold text-[#191622]">
              {lang === 'ta' ? 'பில் பகிர்வு (Split Bill)' : 'Split Bill Calculator'}
            </p>
            <p className="text-[11px] text-[#777386]">
              {lang === 'ta' ? 'ஹாஸ்டல் · அலுவலகம் · குடும்பம்' : 'Hostel · Office · Family WhatsApp share'}
            </p>
          </div>
        </div>
        <span className="rounded-full bg-[#D9F99D] px-2.5 py-1 font-mono text-[11px] font-extrabold text-[#191622]">
          {formatMoney(perHeadDisplay)}/ea
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#777386]">
            {lang === 'ta' ? 'மொத்தத் தொகை' : 'Bill total (₹)'}
          </label>
          <input
            type="number"
            min={0}
            step={1}
            value={customTotal}
            onChange={(e) => setCustomTotal(e.target.value)}
            placeholder={String(Math.round(defaultTotal || 640))}
            className="w-full rounded-xl border border-[#E8E5F2] bg-[#F8F7FC] px-3 py-2 font-mono text-sm font-bold text-[#191622] outline-none focus:border-[#5B21B6]"
          />
        </div>
        <div>
          <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#777386]">
            {lang === 'ta' ? 'எத்தனை பேர்?' : 'People'}
          </label>
          <div className="flex items-center justify-between rounded-xl border border-[#E8E5F2] bg-[#F8F7FC] px-1.5 py-1">
            <button
              type="button"
              onClick={() => setCount((c) => Math.max(2, c - 1))}
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-[#191622] shadow-xs hover:text-[#5B21B6]"
              aria-label="Decrease people"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="font-mono text-sm font-extrabold text-[#191622]">{count}</span>
            <button
              type="button"
              onClick={() => setCount((c) => Math.min(12, c + 1))}
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-[#191622] shadow-xs hover:text-[#5B21B6]"
              aria-label="Increase people"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {!compact && (
        <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
          {shares.map((s) => (
            <div key={s.idx} className="flex items-center justify-between gap-2 rounded-xl border border-[#E8E5F2] bg-[#F8F7FC] px-2.5 py-1.5">
              <input
                type="text"
                value={names[s.idx] ?? ''}
                onChange={(e) => {
                  const next = [...names];
                  next[s.idx] = e.target.value;
                  setNames(next);
                }}
                placeholder={s.label}
                className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-[#191622] outline-none placeholder:text-[#777386]"
              />
              <span className="font-mono text-xs font-extrabold text-[#5B21B6]">{formatMoney(s.amount)}</span>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between text-[11px]">
        <label className="flex cursor-pointer items-center gap-1.5 font-semibold text-[#4B4659]">
          <input
            type="checkbox"
            checked={roundUp}
            onChange={(e) => setRoundUp(e.target.checked)}
            className="h-3.5 w-3.5 accent-[#5B21B6]"
          />
          {lang === 'ta' ? '₹5 க்கு முழுமையாக்கு' : 'Round up to nearest ₹5'}
        </label>
        <span className="text-[#777386]">
          {formatMoney(effectiveTotal)} ÷ {count}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E8E5F2] bg-[#F8F7FC] py-2.5 text-xs font-bold text-[#191622] hover:border-[#5B21B6] hover:text-[#5B21B6]"
        >
          <Copy className="h-3.5 w-3.5" />
          {lang === 'ta' ? 'நகலெடு' : 'Copy'}
        </button>
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#25D366] py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-[#1FB857]"
        >
          <WhatsAppIcon className="h-3.5 w-3.5" />
          WhatsApp
        </a>
      </div>
    </div>
  );
}
