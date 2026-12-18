"use client";

import Link from "next/link";

/** Gaya input bersama: bersih, sudut membulat, bayangan tipis. */
export const inputClass =
  "w-full rounded-lg border border-slate-300 bg-surface px-3 py-2.5 text-sm shadow-sm transition-colors placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/15 disabled:bg-slate-100";
export const labelClass = "mb-1.5 block text-sm font-medium text-slate-700";

const btnBase =
  "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium shadow-sm transition active:scale-95 disabled:opacity-50 disabled:active:scale-100 sm:px-5";
export const btnPrimary = `${btnBase} bg-blue-600 text-white hover:bg-blue-700`;
export const btnOutline = `${btnBase} border border-slate-300 bg-surface hover:bg-slate-50`;

/** Progress bar bertahap: lingkaran bernomor yang dihubungkan garis, label di bawahnya. */
export function Stepper({
  steps,
  current,
  reached,
  onSelect,
}: {
  steps: string[];
  current: number;
  /** Langkah terjauh yang sudah pernah dicapai; langkah sampai sini boleh diklik. */
  reached: number;
  onSelect: (index: number) => void;
}) {
  if (steps.length < 2) return null;

  return (
    <ol className="mb-6 flex" aria-label="Langkah pengisian">
      {steps.map((title, i) => {
        const active = i === current;
        const done = i < current;
        return (
          <li key={title} className="relative flex flex-1 flex-col items-center">
            {i > 0 && (
              <span
                aria-hidden
                className={`absolute left-[-50%] top-5 h-0.5 w-full -translate-y-1/2 transition-colors duration-300 ${
                  i <= current ? "bg-blue-600" : "bg-slate-200"
                }`}
              />
            )}
            <button
              type="button"
              onClick={() => onSelect(i)}
              disabled={i > reached}
              aria-current={active ? "step" : undefined}
              aria-label={`Langkah ${i + 1}: ${title}`}
              className={`relative z-10 flex h-10 w-10 items-center justify-center rounded-full border-2 text-sm font-bold transition-all duration-300 disabled:cursor-default ${
                active
                  ? "border-blue-600 bg-blue-600 text-white ring-4 ring-blue-600/15"
                  : done
                    ? "border-blue-600 bg-surface text-link"
                    : "border-slate-300 bg-surface text-slate-900"
              }`}
            >
              {done ? (
                <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5" aria-hidden>
                  <path
                    fillRule="evenodd"
                    d="M16.7 5.3a1 1 0 0 1 0 1.4l-7.5 7.5a1 1 0 0 1-1.4 0L3.3 9.7a1 1 0 1 1 1.4-1.4l3.8 3.8 6.8-6.8a1 1 0 0 1 1.4 0Z"
                    clipRule="evenodd"
                  />
                </svg>
              ) : (
                i + 1
              )}
            </button>
            <span
              className={`mt-2 px-1 text-center text-xs transition-colors sm:text-sm ${active ? "font-semibold text-link" : "text-slate-500"}`}
            >
              {title}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Satu langkah form. Langkah yang tidak aktif hanya disembunyikan (tetap ada di DOM),
 * supaya semua isian tetap ikut terkirim saat disimpan.
 */
export function StepPanel({
  title,
  desc,
  active,
  children,
}: {
  title?: string;
  desc?: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <section hidden={!active} aria-label={title}>
      {title && (
        <header className="mb-6">
          <h2 className="text-lg font-semibold">{title}</h2>
          {desc && <p className="mt-1 text-sm text-slate-500">{desc}</p>}
        </header>
      )}
      <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2">{children}</div>
    </section>
  );
}

/** Tombol navigasi: Kembali (kiri) — Batal & Lanjut/Simpan (kanan). */
export function WizardNav({
  step,
  last,
  pending,
  disabled,
  cancelHref,
  submitLabel = "Simpan",
  onBack,
  onNext,
}: {
  step: number;
  last: boolean;
  pending: boolean;
  disabled?: boolean;
  cancelHref?: string;
  submitLabel?: string;
  onBack: () => void;
  onNext: () => void;
}) {
  return (
    <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
      <div>
        {step > 0 && (
          <button type="button" onClick={onBack} disabled={pending} className={btnOutline}>
            Kembali
          </button>
        )}
      </div>
      <div className="flex items-center gap-2 sm:gap-3">
        {cancelHref && (
          <Link href={cancelHref} className={btnOutline}>
            Batal
          </Link>
        )}
        {last ? (
          <button key="submit" type="submit" disabled={disabled || pending} className={btnPrimary}>
            {pending && (
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden />
            )}
            {pending ? "Menyimpan…" : submitLabel}
          </button>
        ) : (
          <button key="next" type="button" onClick={onNext} className={btnPrimary}>
            Lanjut
          </button>
        )}
      </div>
    </div>
  );
}

/** Pindah ke langkah berikutnya dengan Enter (bukan menyimpan) selama belum di langkah terakhir. */
export function enterGoesNext(e: React.KeyboardEvent<HTMLFormElement>, last: boolean, onNext: () => void) {
  if (e.key !== "Enter" || last) return;
  const el = e.target as HTMLElement;
  if (el.tagName === "TEXTAREA" || el.tagName === "BUTTON") return;
  e.preventDefault();
  onNext();
}
