import { AlertCircle, CheckCircle2, Info, ShieldCheck } from 'lucide-react';
import { getCategoryExperience } from '../../lib/categoryMeta.ts';
import { useKikoLang } from '../../lib/i18n.ts';

export function CategoryDetailPanels({ categoryId }: { categoryId?: string | null }) {
  const [lang] = useKikoLang();
  const exp = getCategoryExperience(categoryId);

  return (
    <div className="space-y-4 rounded-2xl border border-[#E8E5F2] bg-[#F8F7FC]/80 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#5B21B6]">
            {lang === 'ta' ? `${exp.titleTa} விவரங்கள்` : `${exp.titleEn} specifications`}
          </p>
          <p className="mt-0.5 text-xs text-[#6B667B]">
            {lang === 'ta' ? exp.taglineTa : exp.taglineEn}
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#D9F99D] px-3 py-1 text-[11px] font-extrabold text-[#191622]">
          <ShieldCheck className="h-3.5 w-3.5" />
          {exp.deliveryEta}
        </span>
      </div>

      {/* Category-specific attribute grid */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {exp.attributes.map((attr) => (
          <div
            key={attr.label}
            className="rounded-xl border border-[#E8E5F2] bg-white px-3 py-2.5"
          >
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#777386]">
              {lang === 'ta' ? attr.labelTa : attr.label}
            </p>
            <p className="mt-0.5 text-xs font-bold text-[#191622]">{attr.value}</p>
          </div>
        ))}
      </div>

      {/* Highlights */}
      <div className="flex flex-wrap gap-2">
        {(lang === 'ta' ? exp.highlightsTa : exp.highlightsEn).map((item) => (
          <span
            key={item}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E8E5F2] bg-white px-3 py-1 text-[11px] font-semibold text-[#3C3749]"
          >
            <CheckCircle2 className="h-3.5 w-3.5 text-[#16A34A]" />
            {item}
          </span>
        ))}
      </div>

      {/* Purchase requirement / notice */}
      {(exp.noticeEn || exp.noticeTa) && (
        <div
          className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs ${
            exp.key === 'pharmacy'
              ? 'border-amber-200 bg-amber-50/90 text-amber-900'
              : 'border-[#5B21B6]/15 bg-white text-[#4B4659]'
          }`}
        >
          {exp.key === 'pharmacy' ? (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          ) : (
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#5B21B6]" />
          )}
          <span className="leading-relaxed">
            {lang === 'ta' ? exp.noticeTa : exp.noticeEn}
          </span>
        </div>
      )}
    </div>
  );
}
