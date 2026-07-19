import { useEffect, useMemo, useRef, useState } from "react";

export interface RegistrationField {
  id: string;
  field_title: string;
  field_type: 'text' | 'email' | 'phone' | 'number' | 'textarea' | 'select';
  is_required: boolean;
  field_options?: string[];
  display_order: number;
}

interface StepRegistrationProps {
  fields: RegistrationField[];
  responses: Record<string, string>;
  setResponses: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  /** Advance the outer flow (→ payment for paid events, or register). */
  onComplete: () => void;
  onCancel: () => void;
  /** Final-step CTA label, e.g. "Continue to payment" or "Register free". */
  submitLabel: string;
}

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

/**
 * Typeform-style, one-question-per-step registration (PRD/UX: step-by-step).
 * Renders the event's custom fields as sequential steps with a progress bar,
 * keyboard advance (Enter; A–D pick choices), and a final review step. It only
 * owns the field-collection UX — completion hands back to the existing inline
 * registration flow (which continues to payment as the final step), so the
 * tested RSVP/payment path is untouched.
 *
 * Styled with the Liquid Glass tokens layer (`.glass*` / `--glass-*`); reads
 * well over the event image / ambient background behind it.
 */
export const StepRegistration = ({
  fields,
  responses,
  setResponses,
  onComplete,
  onCancel,
  submitLabel,
}: StepRegistrationProps) => {
  const ordered = useMemo(
    () => [...fields].sort((a, b) => a.display_order - b.display_order),
    [fields],
  );
  const total = ordered.length + 1; // +1 review step
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);

  const onReview = step === ordered.length;
  const field = onReview ? null : ordered[step];

  useEffect(() => {
    setError(null);
    const t = setTimeout(() => inputRef.current?.focus(), 260);
    return () => clearTimeout(t);
  }, [step]);

  const setValue = (id: string, v: string) =>
    setResponses((p) => ({ ...p, [id]: v }));

  const validCurrent = (): boolean => {
    if (!field) return true;
    if (field.is_required && !(responses[field.id] || '').trim()) {
      setError(`${field.field_title} is required`);
      return false;
    }
    return true;
  };

  const advance = () => {
    if (!validCurrent()) return;
    if (onReview) { onComplete(); return; }
    setStep((s) => s + 1);
  };

  const back = () => {
    setError(null);
    if (step === 0) { onCancel(); return; }
    setStep((s) => s - 1);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && field?.field_type !== 'textarea') {
      e.preventDefault();
      advance();
    }
  };

  // Letter keys pick select choices Typeform-style.
  useEffect(() => {
    if (!field || field.field_type !== 'select') return;
    const opts = field.field_options || [];
    const handler = (e: KeyboardEvent) => {
      const i = LETTERS.indexOf(e.key.toUpperCase());
      if (i >= 0 && i < opts.length) {
        setValue(field.id, opts[i]);
        setTimeout(advance, 180);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, field]);

  const inputBase =
    'w-full glass-input px-4 py-3 text-[17px] text-[#ffffff] placeholder:text-[#a1a4a5] outline-none';

  return (
    <div className="mt-4 glass rounded-2xl overflow-hidden">
      {/* progress */}
      <div className="flex items-center gap-3 px-5 pt-4">
        <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#a1a4a5]">Register</span>
        <span className="ml-auto text-xs text-[#a1a4a5] tabular-nums">{step + 1} → {total}</span>
      </div>
      <div className="mx-5 mt-3 h-1 rounded-full bg-white/5 overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#3b9eff] to-[#9281f7] transition-[width] duration-300"
          style={{ width: `${((step + 1) / total) * 100}%` }}
        />
      </div>

      <div className="px-5 py-6 min-h-[220px]">
        {field ? (
          <div key={field.id} className="animate-in fade-in slide-in-from-bottom-2 duration-300">
            <div className="text-xs font-bold text-[#3b9eff] mb-1.5">{step + 1} →</div>
            <label className="block text-lg font-semibold text-[#ffffff] mb-1">
              {field.field_title}{field.is_required && <span className="text-[#3b9eff]"> *</span>}
            </label>
            <p className="text-[13px] text-[#a1a4a5] mb-4">
              {field.field_type === 'select' ? 'Pick one — press a letter or tap.' : 'Press Enter ↵ to continue.'}
            </p>

            {field.field_type === 'select' ? (
              <div className="grid gap-2.5">
                {(field.field_options || []).map((opt, i) => {
                  const sel = responses[field.id] === opt;
                  return (
                    <button
                      key={opt}
                      onClick={() => { setValue(field.id, opt); setTimeout(advance, 180); }}
                      className={`flex items-center gap-3 text-left text-[15px] px-4 py-3.5 rounded-2xl border glass-interactive ${
                        sel
                          ? 'border-[#3b9eff] bg-[#3b9eff]/15 text-[#ffffff]'
                          : 'border-white/25 text-[#f0f0f0]'
                      }`}
                    >
                      <span className={`grid place-items-center w-6 h-6 rounded-md text-xs font-bold flex-none ${
                        sel ? 'bg-[#3b9eff] text-black' : 'border border-white/25 text-[#a1a4a5]'
                      }`}>{LETTERS[i]}</span>
                      {opt}
                    </button>
                  );
                })}
              </div>
            ) : field.field_type === 'textarea' ? (
              <textarea
                ref={(el) => (inputRef.current = el)}
                value={responses[field.id] || ''}
                onChange={(e) => setValue(field.id, e.target.value)}
                onKeyDown={onKeyDown}
                rows={3}
                placeholder={`Enter ${field.field_title.toLowerCase()}`}
                className={inputBase}
              />
            ) : (
              <input
                ref={(el) => (inputRef.current = el)}
                type={field.field_type === 'email' ? 'email' : field.field_type === 'phone' ? 'tel' : field.field_type === 'number' ? 'number' : 'text'}
                value={responses[field.id] || ''}
                onChange={(e) => setValue(field.id, e.target.value)}
                onKeyDown={onKeyDown}
                placeholder={`Enter ${field.field_title.toLowerCase()}`}
                className={inputBase}
              />
            )}
          </div>
        ) : (
          <div className="animate-in fade-in duration-300">
            <div className="text-xs font-bold text-[#3b9eff] mb-1.5">Review</div>
            <h3 className="text-lg font-semibold text-[#ffffff] mb-4">Check your answers</h3>
            <div className="grid gap-0">
              {ordered.map((f) => (
                <div key={f.id} className="flex justify-between gap-3 py-2.5 border-b border-white/10 text-[13px]">
                  <span className="text-[#a1a4a5]">{f.field_title}</span>
                  <span className="text-[#ffffff] font-medium text-right">{responses[f.id] || '—'}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {error && <p className="mt-3 text-xs text-red-400">{error}</p>}
      </div>

      <div className="flex items-center gap-3 px-5 pb-5">
        <button onClick={back} className="text-sm text-[#a1a4a5] hover:text-[#ffffff] px-2 py-2 rounded-lg">
          ← Back
        </button>
        <span className="flex-1" />
        {field?.field_type !== 'select' && (
          <button
            onClick={advance}
            className="glass-accent-btn px-5 py-2.5 rounded-xl text-sm font-semibold"
          >
            {onReview ? submitLabel : 'OK'}
          </button>
        )}
      </div>
    </div>
  );
};

export default StepRegistration;
