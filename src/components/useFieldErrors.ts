"use client";

import { useEffect, useState } from "react";
import type { ChangeEvent, FocusEvent, FormEvent } from "react";

type Required = { name: string; label: string };
type ServerState = { error?: string; field?: string } | undefined;

export const invalidClass = "!border-red-500 focus:!border-red-500 focus:!ring-red-500/30";

/**
 * Validasi field wajib di browser (saat keluar field & sebelum kirim) + tandai field yang ditolak server.
 * Syarat: tiap input punya `id` yang sama dengan `name`-nya (untuk MoneyInput, input tampilannya sudah begitu).
 */
export function useFieldErrors(state: ServerState, required: Required[]) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [seen, setSeen] = useState(state);
  if (state !== seen) {
    setSeen(state);
    setErrors(state?.field && state.error ? { [state.field]: state.error } : {});
  }

  // Pindahkan fokus ke field yang ditolak server.
  useEffect(() => {
    if (state?.field) document.getElementById(state.field)?.focus();
  }, [state]);

  const idOf = (e: { target: unknown }) => (e.target as HTMLInputElement).id;

  const formProps = {
    noValidate: true,
    onSubmit(e: FormEvent<HTMLFormElement>) {
      const form = e.currentTarget;
      const found: Record<string, string> = {};
      for (const r of required) {
        const el = form.elements.namedItem(r.name);
        if (!(el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement)) continue;
        if (el.value.trim() === "") found[r.name] = `${r.label} wajib diisi.`;
      }
      const first = required.find((r) => found[r.name]);
      if (first) {
        e.preventDefault();
        setErrors(found);
        document.getElementById(first.name)?.focus();
      }
    },
    onBlur(e: FocusEvent<HTMLFormElement>) {
      const r = required.find((x) => x.name === idOf(e));
      if (r && (e.target as unknown as HTMLInputElement).value.trim() === "") {
        setErrors((prev) => ({ ...prev, [r.name]: `${r.label} wajib diisi.` }));
      }
    },
    onChange(e: ChangeEvent<HTMLFormElement>) {
      const id = idOf(e);
      if (!id) return;
      setErrors((prev) => {
        if (!(id in prev)) return prev;
        const next = { ...prev };
        delete next[id];
        return next;
      });
    },
  };

  return {
    errors,
    formProps,
    /** Error umum (bukan milik satu field) untuk banner di atas form. */
    banner: state?.error && !state.field ? state.error : undefined,
    /** Tambahkan gaya merah ke class input jika field-nya bermasalah. */
    cls: (name: string, base: string) => (errors[name] ? `${base} ${invalidClass}` : base),
  };
}
