/** Seragamkan plat nomor (TNKB): hapus semua spasi dan jadikan huruf besar. "b 1234 xyz" -> "B1234XYZ". */
export function normalizePlat(value: string): string {
  return value.replace(/\s+/g, "").toUpperCase();
}

/**
 * Handler `onInput` untuk kolom plat: merapikan teks saat diketik (tanpa spasi, huruf besar)
 * dan menjaga posisi kursor supaya tidak melompat ke akhir.
 */
export function rapikanPlatSaatKetik(e: React.FormEvent<HTMLInputElement>) {
  const el = e.currentTarget;
  const next = normalizePlat(el.value);
  if (next === el.value) return;
  const pos = el.selectionStart ?? el.value.length;
  const caret = normalizePlat(el.value.slice(0, pos)).length;
  el.value = next;
  el.setSelectionRange(caret, caret);
}
