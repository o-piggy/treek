"use client";

import { useState, useTransition } from "react";
import { hapusFoto, jadikanFotoUtama, uploadFoto } from "@/app/(app)/stok/actions";
import { FOTO_MAKS, FOTO_MAKS_BYTE, FOTO_TIPE, kompresFoto, srcFoto, ukuranMB } from "@/lib/foto";

export type Foto = { id: number; url: string; is_utama: boolean };

/** Kelola foto kendaraan di halaman edit: tambah, jadikan utama, hapus. */
export function FotoManager({
  inventoryId,
  foto,
  initialError,
  disabled,
}: {
  inventoryId: number;
  foto: Foto[];
  initialError?: string;
  disabled?: boolean;
}) {
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [progress, setProgress] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const busy = pending || progress !== null;
  const sisa = FOTO_MAKS - foto.length;

  async function upload(files: File[]) {
    setError(null);
    const pesan: string[] = [];
    if (files.length > sisa) pesan.push(`Hanya ${sisa} foto yang diambil (maks ${FOTO_MAKS}).`);
    const dipilih = files.slice(0, sisa);

    // Satu foto per kiriman supaya tidak melewati batas ukuran Server Action.
    for (const [i, asli] of dipilih.entries()) {
      setProgress(`Mengupload ${i + 1}/${dipilih.length}…`);
      if (!FOTO_TIPE.includes(asli.type)) {
        pesan.push(`${asli.name}: format harus JPG, PNG, atau WebP.`);
        continue;
      }
      const file = await kompresFoto(asli);
      if (file.size > FOTO_MAKS_BYTE) {
        pesan.push(`${asli.name}: terlalu besar (${ukuranMB(file.size)}).`);
        continue;
      }
      const fd = new FormData();
      fd.append("foto", file);
      const res = await uploadFoto(inventoryId, fd);
      if (res.error) pesan.push(`${asli.name}: ${res.error}`);
    }
    setProgress(null);
    if (pesan.length) setError(pesan.join(" "));
  }

  function aksi(fn: () => Promise<{ error?: string }>) {
    setError(null);
    startTransition(async () => {
      const res = await fn();
      if (res.error) setError(res.error);
    });
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-surface p-4 shadow-sm sm:p-8">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">Foto kendaraan</h2>
          <p className="text-sm text-slate-500">Foto utama tampil di halaman Stok Kendaraan.</p>
        </div>
        <span className="text-xs text-slate-500">
          {foto.length}/{FOTO_MAKS} foto
        </span>
      </div>

      {error && (
        <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {foto.map((f, i) => (
          <figure
            key={f.id}
            className="group relative aspect-[4/3] overflow-hidden rounded-lg border border-slate-200 bg-slate-100"
          >
            <a href={srcFoto(f.url)} target="_blank" rel="noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element -- foto dari signed URL Supabase */}
              <img src={srcFoto(f.url)} alt={`Foto ${i + 1}`} loading="lazy" className="h-full w-full object-cover" />
            </a>
            {f.is_utama && (
              <span className="absolute left-2 top-2 rounded bg-blue-600 px-1.5 py-0.5 text-[11px] font-semibold text-white">
                Utama
              </span>
            )}
            {!disabled && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (confirm("Hapus foto ini?")) aksi(() => hapusFoto(inventoryId, f.id));
                  }}
                  aria-label={`Hapus foto ${i + 1}`}
                  className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white transition-colors hover:bg-red-600 disabled:opacity-50"
                >
                  <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden>
                    <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
                  </svg>
                </button>
                {!f.is_utama && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => aksi(() => jadikanFotoUtama(inventoryId, f.id))}
                    className="absolute inset-x-1.5 bottom-1.5 rounded-md bg-black/60 py-1 text-xs font-medium text-white transition-colors hover:bg-blue-600 disabled:opacity-50 sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                  >
                    Jadikan utama
                  </button>
                )}
              </>
            )}
          </figure>
        ))}

        {!disabled && sisa > 0 && (
          <label
            className={`flex aspect-[4/3] flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-slate-300 text-slate-500 transition-colors ${
              busy ? "cursor-wait opacity-70" : "cursor-pointer hover:border-blue-400 hover:text-blue-600"
            }`}
          >
            {progress ? (
              <span className="px-2 text-center text-xs">{progress}</span>
            ) : (
              <>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="h-7 w-7" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                </svg>
                <span className="text-xs font-medium">Tambah foto</span>
              </>
            )}
            <input
              type="file"
              accept={FOTO_TIPE.join(",")}
              multiple
              disabled={busy}
              className="sr-only"
              onChange={(e) => {
                const files = Array.from(e.currentTarget.files ?? []);
                e.currentTarget.value = "";
                if (files.length) void upload(files);
              }}
            />
          </label>
        )}

        {foto.length === 0 && disabled && <p className="col-span-full text-sm text-slate-500">Belum ada foto.</p>}
      </div>
    </section>
  );
}
