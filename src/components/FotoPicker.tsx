"use client";

import { useEffect, useRef, useState } from "react";
import { FOTO_MAKS, FOTO_MAKS_BYTE, FOTO_TIPE, FOTO_TOTAL_MAKS_BYTE, kompresFoto, ukuranMB } from "@/lib/foto";

type Item = { key: string; file: File; url: string };

/**
 * Pilih beberapa foto untuk form tambah stok. Foto dikecilkan di browser, bisa dihapus,
 * dan bisa dijadikan utama (dipindah ke depan). File yang dikirim ada di input tersembunyi `name`.
 */
export function FotoPicker({ name, id }: { name: string; id: string }) {
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hiddenRef = useRef<HTMLInputElement>(null);
  const itemsRef = useRef(items);

  // Salin daftar foto ke input yang ikut terkirim bersama form.
  useEffect(() => {
    itemsRef.current = items;
    const input = hiddenRef.current;
    if (!input) return;
    const sync = () => {
      const dt = new DataTransfer();
      itemsRef.current.forEach((i) => dt.items.add(i.file));
      input.files = dt.files;
    };
    sync();
    // Setelah gagal simpan, React me-reset form (input file ikut kosong); isi lagi supaya foto tidak hilang.
    const form = input.form;
    const onReset = () => setTimeout(sync, 0);
    form?.addEventListener("reset", onReset);
    return () => form?.removeEventListener("reset", onReset);
  }, [items]);

  // Bebaskan memori pratinjau saat komponen dilepas.
  useEffect(() => () => itemsRef.current.forEach((i) => URL.revokeObjectURL(i.url)), []);

  const total = items.reduce((n, i) => n + i.file.size, 0);

  async function tambah(files: File[]) {
    setError(null);
    const sisa = FOTO_MAKS - items.length;
    if (sisa <= 0) return setError(`Maksimal ${FOTO_MAKS} foto.`);
    const dipilih = files.slice(0, sisa);
    const pesan: string[] = [];
    if (files.length > sisa) pesan.push(`Hanya ${sisa} foto pertama yang diambil (maks ${FOTO_MAKS}).`);

    setBusy(true);
    const baru: Item[] = [];
    let jumlah = total;
    for (const asli of dipilih) {
      if (!FOTO_TIPE.includes(asli.type)) {
        pesan.push(`${asli.name}: format harus JPG, PNG, atau WebP.`);
        continue;
      }
      const file = await kompresFoto(asli);
      if (file.size > FOTO_MAKS_BYTE) {
        pesan.push(`${asli.name}: terlalu besar (${ukuranMB(file.size)}).`);
        continue;
      }
      if (jumlah + file.size > FOTO_TOTAL_MAKS_BYTE) {
        pesan.push(`Total foto melebihi ${ukuranMB(FOTO_TOTAL_MAKS_BYTE)}; tambahkan sisanya nanti di halaman edit.`);
        break;
      }
      jumlah += file.size;
      baru.push({ key: crypto.randomUUID(), file, url: URL.createObjectURL(file) });
    }
    setBusy(false);
    setItems((prev) => [...prev, ...baru]);
    if (pesan.length) setError(pesan.join(" "));
  }

  function hapus(key: string) {
    setItems((prev) => {
      const item = prev.find((i) => i.key === key);
      if (item) URL.revokeObjectURL(item.url);
      return prev.filter((i) => i.key !== key);
    });
  }

  function jadikanUtama(key: string) {
    setItems((prev) => {
      const item = prev.find((i) => i.key === key);
      return item ? [item, ...prev.filter((i) => i.key !== key)] : prev;
    });
  }

  return (
    <div className="space-y-3">
      <input ref={hiddenRef} type="file" name={name} multiple hidden tabIndex={-1} aria-hidden />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {items.map((item, i) => (
          <figure
            key={item.key}
            className="group relative aspect-[4/3] overflow-hidden rounded-lg border border-slate-200 bg-slate-100"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- pratinjau blob lokal */}
            <img src={item.url} alt={`Foto ${i + 1}`} className="h-full w-full object-cover" />
            {i === 0 && (
              <span className="absolute left-2 top-2 rounded bg-blue-600 px-1.5 py-0.5 text-[11px] font-semibold text-white">
                Utama
              </span>
            )}
            <button
              type="button"
              onClick={() => hapus(item.key)}
              aria-label={`Hapus foto ${i + 1}`}
              className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white transition-colors hover:bg-red-600"
            >
              <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden>
                <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
              </svg>
            </button>
            {i > 0 && (
              <button
                type="button"
                onClick={() => jadikanUtama(item.key)}
                className="absolute inset-x-1.5 bottom-1.5 rounded-md bg-black/60 py-1 text-xs font-medium text-white transition-colors hover:bg-blue-600 sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
              >
                Jadikan utama
              </button>
            )}
          </figure>
        ))}

        {items.length < FOTO_MAKS && (
          <label
            htmlFor={id}
            className="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-slate-300 text-slate-500 transition-colors hover:border-blue-400 hover:text-blue-600"
          >
            {busy ? (
              <span className="text-xs">Memproses…</span>
            ) : (
              <>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="h-7 w-7" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                </svg>
                <span className="text-xs font-medium">Tambah foto</span>
              </>
            )}
          </label>
        )}
      </div>

      <input
        id={id}
        type="file"
        accept={FOTO_TIPE.join(",")}
        multiple
        disabled={busy}
        className="sr-only"
        onChange={(e) => {
          const files = Array.from(e.currentTarget.files ?? []);
          e.currentTarget.value = "";
          if (files.length) void tambah(files);
        }}
      />

      {items.length > 0 && (
        <p className="text-xs text-slate-500">
          {items.length}/{FOTO_MAKS} foto · {ukuranMB(total)}
        </p>
      )}
      {error && (
        <p role="alert" className="text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
