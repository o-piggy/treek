"use client";

import { useEffect, useState } from "react";
import type { ChangeEvent, FocusEvent, FormEvent } from "react";

type Required = { name: string; label: string };
type ServerState = { error?: string; field?: string } | undefined;

export const invalidClass = "!border-red-500 focus:!border-red-500 focus:!ring-red-500/15";

/**
 * Validasi field wajib di browser (saat keluar field, per langkah, & sebelum kirim) + tandai field yang ditolak server.
 * Syarat: tiap input punya `id` yang sama dengan `name`-nya (untuk MoneyInput, input tampilannya sudah begitu).
 * `onInvalid(name)`: dipanggil dengan field bermasalah pertama (mis. untuk pindah ke langkah yang memuatnya).
 */
export function useFieldErrors(state: ServerState, required: Required[], onInvalid?: (name: string) => void) {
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

  /** Cek field wajib (semua, atau hanya `names`). Mengembalikan true jika semuanya terisi. */
  const validate = (form: HTMLFormElement, names?: string[]) => {
    const scope = names ? required.filter((r) => names.includes(r.name)) : required;
    const found: Record<string, string> = {};
    for (const r of scope) {
      const el = form.elements.namedItem(r.name);
      if (!(el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement)) continue;
      if (el.value.trim() === "") found[r.name] = `${r.label} wajib diisi.`;
    }
    setErrors((prev) => {
      const next = { ...prev };
      for (const r of scope) delete next[r.name];
      return { ...next, ...found };
    });
    const first = scope.find((r) => found[r.name]);
    if (!first) return true;
    onInvalid?.(first.name);
    // Tunggu render (langkah yang memuat field itu baru terlihat) baru fokus.
    requestAnimationFrame(() => document.getElementById(first.name)?.focus());
    return false;
  };

  const formProps = {
    noValidate: true,
    onSubmit(e: FormEvent<HTMLFormElement>) {
      if (!validate(e.currentTarget)) e.preventDefault();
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
    validate,
    /** Error umum (bukan milik satu field) untuk banner di atas form. */
    banner: state?.error && !state.field ? state.error : undefined,
    /** Tambahkan gaya merah ke class input jika field-nya bermasalah. */
    cls: (name: string, base: string) => (errors[name] ? `${base} ${invalidClass}` : base),
  };
}
